/// <reference lib="dom" preserve="true" />
/**
 * Le cœur headless : `render()` et `inspect()`. Le CLI, le serveur MCP et un
 * script de dev appellent tous les trois ces deux fonctions — aucune des trois
 * façades ne contient de logique.
 *
 * `dom-shim.ts` s'importe en premier : il installe les globales Canvas dont
 * `src/lib/` dépend, et doit être en place avant que quoi que ce soit de
 * `src/lib/` ne soit chargé.
 */
import { supportsWebp } from './dom-shim.ts'
import { createCanvas, type Image } from '@napi-rs/canvas'
import { access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { decode, decodeShots, imageBudget } from './images.ts'
import { checkGeometry } from './bounds.ts'
import { ImageCache } from '../src/lib/image-cache.ts'
import { resolveStyle } from './styles-dir.ts'
import { BASE_WIDTH, computeGeometry, renderScene, type Geometry } from '../src/lib/render.ts'
import { screenRect, sourceRect } from '../src/lib/screen.ts'
import { extractPalette } from '../src/lib/palette.ts'
import { isImageSource, parsePan, parseScene, type ImageSource, type SceneSpec } from '../src/lib/spec.ts'
import type { Stage } from '../src/types.ts'
import { fillsCanvas, isMultiStage, STUDIO_DEVICES, isPhoto, isStage, isWallpaper, wallpaperPath, type Wallpaper } from '../src/lib/wallpapers.ts'
import {
  DEFAULT_PLACEMENT,
  type FractionRect,
  type Format,
  type Palette,
  type Pan,
  type Scene,
  type Settings,
  type Shot,
} from '../src/types.ts'

/** Forme courte : une image, des réglages, rien d'autre. C'est l'usage « outil
 *  de dev, sans annotations » — du sucre au-dessus du même chemin. */
export type SimpleSpec = {
  input: ImageSource
  settings?: Partial<Settings>
  /** Part du screenshot visible quand un ratio verrouillé le rogne. */
  pan?: Partial<Pan>
  style?: string
  scale?: number
}

export type RenderResult = {
  buffer: Buffer
  width: number
  height: number
  format: Format
  settings: Settings
}

export type InspectResult = {
  imageWidth: number
  imageHeight: number
  /** Où le screenshot atterrit dans sa fenêtre, en fractions de la largeur de
   *  celle-ci — le repère dans lequel les calques se placent. Sans ça, une
   *  annotation calculée depuis les pixels de l'image se retrouve décalée de la
   *  hauteur de la barre de titre. */
  screen: FractionRect
  /** La part du screenshot visible dans `screen`, en pixels de l'image. L'image
   *  entière, sauf quand un ratio verrouillé la rogne. Un pixel `(px, py)` se
   *  place à `screen.x + (px − source.x) × screen.w / source.w`, et de même en
   *  `y` : l'échelle est la même sur les deux axes. */
  source: { x: number; y: number; w: number; h: number }
  /** Hauteur de la barre de titre, même unité. 0 si elle est masquée. */
  titleBar: number
  /** Placement de cette même source sur les autres écrans du studio. */
  tablet?: Pick<InspectResult, 'screen' | 'source'>
  phone?: Pick<InspectResult, 'screen' | 'source'>
  canvas: { width: number; height: number }
}

/**
 * L'`Image` de napi n'est pas un `HTMLImageElement` au sens de TypeScript, mais
 * l'est structurellement pour Canvas 2D : elle expose `naturalWidth`,
 * `naturalHeight`, et `drawImage` l'accepte. C'est la seule frontière du
 * projet où ce cast est nécessaire — il ne doit pas se propager.
 */
function asElement(image: Image): HTMLImageElement {
  return image as unknown as HTMLImageElement
}

const wallpapers = new ImageCache<Wallpaper | Stage, Image>()

function wallpaper(kind: Wallpaper | Stage): Promise<Image> {
  return wallpapers.load(kind, () => {
    const file = fileURLToPath(new URL(`../public/${wallpaperPath(kind, 'full')}`, import.meta.url))
    return isPhoto(kind) || isStage(kind) ? decode(file) : decodeWallpaper(file)
  })
}

/** Les fonds macOS et Windows ne sont pas dans le paquet npm : ils ne sont pas
 *  sous licence MIT (`public/wallpapers/NOTICE.md`). */
const WALLPAPERS_MISSING =
  'Les fonds macOS et Windows ne sont pas inclus dans le paquet npm (© Apple, © Microsoft) : les utiliser depuis un clone du dépôt screenmat.'

async function decodeWallpaper(file: string): Promise<Image> {
  try {
    await access(file)
  } catch {
    throw new Error(WALLPAPERS_MISSING)
  }
  return decode(file)
}

const isSimple = (spec: SceneSpec | SimpleSpec | unknown): spec is SimpleSpec =>
  typeof spec === 'object' && spec !== null && isImageSource((spec as SimpleSpec).input)

/** Normalise les deux formes d'entrée en une scène validée. La forme courte
 *  passe par `parseScene` elle aussi : un seul validateur, pas deux. */
async function toSpec(spec: SceneSpec | SimpleSpec | unknown): Promise<SceneSpec> {
  if (typeof spec === 'string') {
    try {
      spec = JSON.parse(spec)
    } catch {
      throw new Error('Unreadable scene: not JSON')
    }
  }
  if (isRecordLike(spec) && ('layers' in spec || ('input' in spec && 'shots' in spec))) {
    throw new Error('Use shots[].input and shots[].layers together')
  }
  const raw = isSimple(spec)
    ? { style: spec.style, settings: spec.settings, scale: spec.scale, shots: [{ input: spec.input, pan: spec.pan }] }
    : spec

  const parsed = parseScene(raw)
  if (!parsed.style) return parsed

  // Un style nommé fournit le socle ; les `settings` explicites le recouvrent.
  const style = await resolveStyle(parsed.style)
  const explicit = isRecordLike(raw) && isRecordLike(raw.settings) ? raw.settings : {}
  const picked = pickSettings(parsed.settings, explicit)
  return {
    ...parsed,
    settings: {
      ...style.settings,
      ...picked,
      // Même ordre qu'au rendu sans style : `settings.palette` valide, puis la
      // `palette` de scène, puis celle du style.
      ...(parsed.palette && !picked.palette ? { palette: parsed.palette } : {}),
    },
  }
}

const isRecordLike = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Ne retient de `settings` que les clés réellement fournies par l'appelant :
 *  `parseScene` a rempli tout le reste avec les défauts, qui écraseraient
 *  sinon le style. */
function pickSettings(parsed: Settings, explicit: Record<string, unknown>): Partial<Settings> {
  const kept: Partial<Settings> = {}
  for (const key of Object.keys(explicit) as (keyof Settings)[]) {
    if (key in parsed) Object.assign(kept, { [key]: parsed[key] })
  }
  return kept
}

async function buildScene(spec: SceneSpec): Promise<Scene> {
  const { frame } = spec.settings
  if (isMultiStage(frame) && spec.shots.length !== STUDIO_DEVICES[frame].length) {
    const required = STUDIO_DEVICES[frame].length === 3 ? 'three shots (Mac, iPad, iPhone)' : 'two shots (main display, iPhone)'
    throw new Error(`${frame} requires exactly ${required}`)
  }
  const budget = imageBudget()
  const images = await decodeShots(spec.shots.map(shot => shot.input), budget)

  const shots: Shot[] = spec.shots.map((shot, index) => {
    const image = asElement(images[index]!)
    return {
      id: `shot-${index + 1}`,
      name: shot.name,
      image,
      palette: spec.palette ?? extractPalette(image),
      layers: shot.layers,
      placement: shot.placement,
      pan: shot.pan,
    }
  })

  const palette: Palette = spec.palette ?? shots[0]!.palette

  const scene: Scene = { shots, palette, settings: spec.settings, composition: spec.composition }

  if (isStage(spec.settings.frame)) {
    scene.stageImage = asElement(await wallpaper(spec.settings.frame))
  }
  const needsBackground = !fillsCanvas(spec.settings, spec.composition.layout)
  if (needsBackground && spec.settings.background === 'image') {
    if (!spec.background) {
      throw new Error('`background: "image"` demande un champ `background` pointant une image')
    }
    scene.backgroundImage = asElement(await decode(spec.background, budget))
  } else if (needsBackground && isWallpaper(spec.settings.background)) {
    scene.backgroundImage = asElement(await wallpaper(spec.settings.background))
  }

  if (spec.watermark) {
    const { path, ...mark } = spec.watermark
    const image = await decode(path, budget)
    scene.watermark = {
      image: asElement(image),
      // `dataUrl` n'est lu que par l'app web pour repersister le filigrane ;
      // le rendu ne se sert que de l'image déjà décodée.
      mark: { ...mark, dataUrl: '' },
    }
  }

  return scene
}

export async function render(input: SceneSpec | SimpleSpec | unknown): Promise<RenderResult> {
  const spec = await toSpec(input)
  // Le format par défaut est WebP. Là où l'encodeur manque, on retombe sur le
  // PNG et on le dit — `format` et `settings` renvoyés portent le vrai format,
  // et le nom de fichier en découle. Jeter ferait échouer le chemin nominal
  // pour une capacité de build, et livrer un PNG nommé `.webp` mentirait.
  const format: Format = spec.settings.format === 'webp' && !supportsWebp ? 'png' : spec.settings.format
  const settings: Settings = { ...spec.settings, format }

  const scene = await buildScene({ ...spec, settings })
  checkGeometry(scene, spec.scale)
  const canvas = createCanvas(1, 1)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D indisponible')

  // renderScene dimensionne lui-même le canvas : c'est le même appel qu'en
  // preview et à l'export web, à l'échelle près.
  const geometry = renderScene(context as unknown as CanvasRenderingContext2D, scene, spec.scale)

  // WebP : même qualité que l'export web (`export.ts`), pour que les deux
  // chemins produisent le même poids de fichier.
  const buffer = format === 'webp' ? await canvas.encode('webp', 92) : await canvas.encode('png')

  return {
    buffer,
    width: geometry.width,
    height: geometry.height,
    format,
    settings,
  }
}

/**
 * Dit où le screenshot atterrit dans sa fenêtre. C'est ce qui rend les
 * annotations plaçables : un appelant qui a lu l'image en pixels convertit une
 * position en fraction de la largeur de fenêtre, barre de titre comprise.
 */
export async function inspect(
  input: ImageSource,
  settings?: Partial<Settings>,
  pan?: Partial<Pan>,
  style?: string,
): Promise<InspectResult> {
  const spec = await toSpec({ input, settings, style })
  const image = await decode(spec.shots[0]!.input)
  const geometry: Geometry = computeGeometry(
    image.naturalWidth,
    image.naturalHeight,
    spec.settings,
    1,
    spec.composition,
    [spec.shots[0]?.placement ?? DEFAULT_PLACEMENT],
  )

  const { window } = geometry
  const position = parsePan(pan)
  function placement(box: Geometry['window']) {
    const area = screenRect(box, geometry, spec.settings, image, position)
    return {
      screen: {
        x: (area.x - box.x) / box.width,
        y: (area.y - box.y) / box.width,
        w: area.width / box.width,
        h: area.height / box.width,
      },
      source: sourceRect(area, image, position),
    }
  }

  return {
    imageWidth: image.naturalWidth,
    imageHeight: image.naturalHeight,
    // Origine au coin haut-gauche de la fenêtre, unité = sa largeur.
    ...placement(window),
    ...(geometry.windows.length === 3 && { tablet: placement(geometry.windows[1]!) }),
    ...(isMultiStage(spec.settings.frame) && { phone: placement(geometry.windows.at(-1)!) }),
    // `geometry.titleBar` vaut pour une fenêtre à l'échelle 1 : c'est celle-ci
    // qu'on décrit, donc son propre facteur s'applique avant le rapport.
    titleBar: (geometry.titleBar * window.scale) / window.width,
    canvas: { width: geometry.width, height: geometry.height },
  }
}

export { BASE_WIDTH, supportsWebp }
// La capture d'URL vit à part : elle ne dépend ni du shim ni du moteur, et
// `render` reçoit son PNG comme n'importe quel buffer.
export { capture, type CaptureOptions } from './capture.ts'
