import { fillsCanvas, isMultiStage, STUDIO_DEVICES, isStage } from './wallpapers.ts'
import { studioSlots } from './mockups/slots.ts'
import { isMockup } from './mockups/geometry.ts'
import { cameraAngles, projectedSize, type Camera } from './mockups/projection.ts'
import { renderAnnotations } from './layers.ts'
import { renderBackground } from './background.ts'
import { SKEW, renderFrame, windowTransform } from './frame.ts'
import { TITLE_BAR, titleBarOf, windowAspect } from './screen.ts'
import { renderWatermark } from './watermark.ts'
import { flatten } from './tree.ts'
import {
  DEFAULT_COMPOSITION,
  DEFAULT_PLACEMENT,
  type Annotation,
  type Composition,
  type Placement,
  type Ratio,
  type Scene,
  type Settings,
  type Shot,
  type Stage,
} from '../types.ts'

/** Les calques d'un shot qui se dessinent. Un calque masqué disparaît du rendu,
 *  donc du fichier exporté : c'est la même fonction pour la preview et l'export. */
function visible(shot: Shot): Annotation[] {
  return flatten(shot.layers, { skipHidden: true })
}

/** Largeur de référence à l'échelle 1. Les exports 2× et 3× la multiplient. */
export const BASE_WIDTH = 1600

export { TITLE_BAR }

const RATIOS: Record<Exclude<Ratio, 'auto'>, number> = {
  '4:3': 4 / 3,
  '1:1': 1,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
}

export type WindowBox = {
  x: number
  y: number
  width: number
  height: number
  /** Rotation autour de l'axe Y, en degrés. 0 pour une fenêtre de face. */
  rotateY: number
  stage?: Stage
  pose?: Omit<Camera, 'rotateY'>
  /** Échelle propre à cette fenêtre, 1 par défaut. Barre de titre et rayon de
   *  `geometry` sont donnés pour l'échelle 1 : c'est ce facteur qui les ramène
   *  à cette fenêtre-ci. */
  scale: number
  /** Appareil physique du studio quand la liste des captures a des trous. */
  slot?: number
  /** Index du shot dessiné dans cette fenêtre, -1 si la vitre est libre. */
  shot: number
}

export type Geometry = {
  width: number
  height: number
  /** Fenêtre principale — barre de titre incluse. Toujours `windows[0]`
   *  logiquement, mais `windows` est trié pour le dessin (arrière → avant). */
  window: WindowBox
  /** Toutes les fenêtres, dans l'ordre de dessin. */
  windows: WindowBox[]
  /** Hauteur de la barre de titre en px pour une fenêtre à l'échelle 1, 0 si
   *  masquée. Une fenêtre retouchée la multiplie par son `box.scale`. */
  titleBar: number
  /** Rayon des coins en px pour une fenêtre à l'échelle 1. Même règle. */
  radius: number
}

/** Position d'une fenêtre en unités de largeur de fenêtre, centre à l'origine.
 *  C'est la disposition seule : les retouches manuelles s'y ajoutent plus tard,
 *  et n'entrent ni dans le cadrage ni dans le centrage. */
type Offset = { dx: number; dy: number; rotateY: number; shot: number }

/**
 * Colonnes qui rendent les fenêtres les plus grandes dans un canvas de ce
 * ratio. On essaie chaque nombre et on garde le meilleur : c'est la même
 * sémantique « contain » que `computeGeometry`, appliquée en amont. C'est ce
 * qui empile deux shots d'eux-mêmes dans un canvas portrait.
 */
function autoColumns(count: number, gapX: number, gapY: number, targetRatio: number): number {
  let best = count
  let bestFit = -Infinity

  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns)
    // Canvas de référence : largeur `targetRatio`, hauteur 1.
    const fit = Math.min(targetRatio / (columns * gapX), 1 / (rows * gapY))
    if (fit > bestFit + 1e-9) {
      bestFit = fit
      best = columns
    }
  }

  return best
}

/** Grille de `side` : une rangée tant que ça tient, plusieurs ensuite. */
function gridOffsets(
  count: number,
  composition: Composition,
  size: { width: number; height: number },
  targetRatio: number,
): Offset[] {
  const gap = 0.04 + 0.2 * composition.spread
  const gapX = size.width + gap
  const gapY = size.height + gap
  const columns = Math.min(
    count,
    composition.columns > 0 ? composition.columns : autoColumns(count, gapX, gapY, targetRatio),
  )
  const rows = Math.ceil(count / columns)

  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns)
    // La dernière rangée se centre sur son propre effectif, pas sur `columns` :
    // cinq shots en deux colonnes donnent 3 + 2, la paire centrée sous le trio.
    const inRow = Math.min(columns, count - row * columns)
    return {
      dx: ((index % columns) - (inRow - 1) / 2) * gapX,
      dy: (row - (rows - 1) / 2) * gapY,
      rotateY: 0,
      shot: index,
    }
  })
}

/**
 * Dispose `count` fenêtres selon la composition, en unités de largeur de
 * fenêtre. Résultat trié de l'arrière vers l'avant : c'est l'ordre de dessin.
 */
function layoutOffsets(
  count: number,
  composition: Composition,
  size: { width: number; height: number },
  targetRatio: number,
): Offset[] {
  const { layout, spread, converge, elevation } = composition
  const n = Math.max(1, count)

  if (layout === 'single' || n === 1) {
    return [{ dx: 0, dy: 0, rotateY: 0, shot: 0 }]
  }

  if (layout === 'stack') {
    // Un jeu de cartes : la fenêtre active devant, les autres décalées derrière.
    const step = 0.04 + 0.1 * spread
    const offsets: Offset[] = []
    for (let index = n - 1; index >= 0; index -= 1) {
      offsets.push({ dx: -index * step, dy: -index * elevation, rotateY: 0, shot: index })
    }
    return offsets
  }

  if (layout === 'side') {
    return gridOffsets(n, composition, size, targetRatio)
  }

  // tilt3d : les fenêtres convergent vers le centre et se chevauchent.
  const gap = 0.5 + 0.55 * spread
  return Array.from({ length: n }, (_, index) => {
    const position = index - (n - 1) / 2
    return {
      dx: position * gap,
      dy: (index % 2 === 0 ? -1 : 1) * (elevation / 2),
      // La fenêtre de gauche tourne vers la droite, et réciproquement.
      rotateY: -Math.sign(position) * converge,
      shot: index,
    }
  })
}

/** Encombrement de la disposition et centre de sa boîte, en unités de largeur
 *  de fenêtre. Le centre compte autant que la taille : sans lui, une
 *  disposition asymétrique — `stack`, `tilt3d` — se dessine décalée de la
 *  moitié de son décalage.
 *
 *  Les retouches manuelles n'entrent pas ici, et c'est ce qui rend le geste
 *  prévisible : glisser une fenêtre la déplace elle, sans redimensionner ni
 *  recentrer ses voisines sous le curseur. */
function extent(
  offsets: Offset[],
  aspect: number,
  settings: Settings,
): { width: number; height: number; cx: number; cy: number } {
  let left = Infinity
  let right = -Infinity
  let top = Infinity
  let bottom = -Infinity

  for (const { dx, dy, rotateY } of offsets) {
    const radians = isStage(settings.frame) ? 0 : (rotateY * Math.PI) / 180
    const size = isMockup(settings.frame) ? projectedSize(settings, aspect, rotateY) : null
    const halfWidth = (size?.width ?? Math.abs(Math.cos(radians))) / 2
    // Le cisaillement pousse les coins hors de la boîte droite.
    const halfHeight = size ? size.height / 2 : aspect / 2 + Math.abs(Math.sin(radians)) * SKEW * halfWidth
    const x = dx + (size?.cx ?? 0)
    const y = dy + (size?.cy ?? 0)
    left = Math.min(left, x - halfWidth)
    right = Math.max(right, x + halfWidth)
    top = Math.min(top, y - halfHeight)
    bottom = Math.max(bottom, y + halfHeight)
  }

  return {
    width: right - left,
    height: bottom - top,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  }
}

/**
 * Toute la géométrie du rendu, en pixels, pour une échelle donnée. Fonction
 * pure : c'est elle qui garantit que l'export est l'homothétique exact de la
 * preview, et c'est elle qui est testée.
 */
export function computeGeometry(
  imageWidth: number,
  imageHeight: number,
  input: Settings,
  scale = 1,
  composition: Composition = DEFAULT_COMPOSITION,
  placements: readonly Placement[] = [DEFAULT_PLACEMENT],
): Geometry {
  const stage = isStage(input.frame) ? input.frame : undefined
  // En image seule le studio remplit le format disponible. Les autres
  // cadres retrouvent leurs marges et leur placement en quittant le studio.
  const devices = isMultiStage(input.frame) ? STUDIO_DEVICES[input.frame] : null
  const fixed = stage && (devices || composition.layout === 'single')
  const settings = stage ? { ...input, rotateY: 0, padding: fixed ? 0 : input.padding } : input
  const width = Math.max(1, Math.round(BASE_WIDTH * scale))
  const bar = titleBarOf(settings)

  // Rapport hauteur/largeur d'une fenêtre : son écran — au ratio du screenshot,
  // ou à celui que le cadre verrouille —, plus la barre de titre ou le bezel.
  const aspect = windowAspect(imageWidth, imageHeight, settings)
  // Ratio visé pour choisir les colonnes d'une grille. En `auto`, le canvas
  // épouse son contenu : on prend 4:3 comme forme de référence.
  const targetRatio = settings.ratio === 'auto' ? 4 / 3 : RATIOS[settings.ratio]
  const size = projectedSize(settings, aspect)
  const offsets = devices
    ? devices.map((_, shot) => ({ dx: 0, dy: 0, rotateY: 0, shot }))
    : layoutOffsets(placements.length, composition, size, targetRatio)
  const spanned = extent(offsets, aspect, settings)
  const { rotateX, rotateZ, opening } = cameraAngles(settings)
  const pose = isMockup(settings.frame) ? { rotateX, rotateZ, opening } : undefined
  const pad = settings.padding * width

  const place = (canvasWidth: number, canvasHeight: number, windowWidth: number): Geometry => {
    const boxes = offsets.map<WindowBox>((offset) => {
      // La retouche manuelle s'applique ici, après le cadrage : elle déplace et
      // redimensionne cette fenêtre-là, rien d'autre.
      const placement = fixed ? DEFAULT_PLACEMENT : placements[offset.shot] ?? DEFAULT_PLACEMENT
      const boxWidth = windowWidth * placement.scale
      const boxHeight = boxWidth * aspect
      return {
        // Le centre de la boîte englobante tombe au centre du canvas : c'est
        // ce qui tient une pile ou une grille incomplète centrée.
        x: canvasWidth / 2 + (offset.dx - spanned.cx + placement.dx) * windowWidth - boxWidth / 2,
        y:
          canvasHeight / 2 +
          (offset.dy - spanned.cy + placement.dy + (fixed ? 0 : composition.offsetY)) * windowWidth -
          boxHeight / 2,
        width: boxWidth,
        height: boxHeight,
        rotateY: stage ? 0 : cameraAngles(settings, offset.rotateY).rotateY,
        stage,
        pose,
        scale: placement.scale,
        shot: offset.shot,
      }
    })
    const primary = boxes.find((box) => box.shot === 0) ?? boxes[0]

    return {
      width: canvasWidth,
      height: canvasHeight,
      window: primary,
      windows: boxes,
      titleBar: bar * windowWidth,
      radius: settings.radius * windowWidth,
    }
  }

  if (settings.ratio === 'auto') {
    const windowWidth = Math.max(1, (width - 2 * pad) / spanned.width)
    const height = Math.round(windowWidth * spanned.height + 2 * pad)
    return place(width, Math.max(1, height), windowWidth)
  }

  const height = Math.max(1, Math.round(width / RATIOS[settings.ratio]))
  const boxWidth = Math.max(1, width - 2 * pad)
  const boxHeight = Math.max(1, height - 2 * pad)

  // Contain : la composition entière tient dans la boîte, centrée.
  const windowWidth = Math.max(
    1,
    Math.min(boxWidth / spanned.width, boxHeight / spanned.height),
  )

  return place(width, height, windowWidth)
}

/** Les fenêtres du studio restent dans l'ordre des appareils. Les captures
 *  sont compactes, même lorsque le premier appareil est encore vide. */
export function sceneGeometry({ shots, settings, composition }: Scene, scale = 1): Geometry {
  const first = shots[0]
  if (!first) throw new Error('Scene has no screenshot')

  const geometry = computeGeometry(
    first.image.naturalWidth,
    first.image.naturalHeight,
    settings,
    scale,
    composition,
    shots.map((shot) => shot.placement ?? DEFAULT_PLACEMENT),
  )

  const frame = settings.frame
  if (!isMultiStage(frame) || shots.length >= STUDIO_DEVICES[frame].length) return geometry
  const slots = studioSlots(shots, frame, composition.screens)
  const windows = geometry.windows.map((box, slot) => {
    const source = slots[slot]
    return { ...box, slot, shot: source ? shots.indexOf(source) : -1 }
  })
  return { ...geometry, windows, window: windows.find(box => box.shot === 0) ?? windows[0] }
}

/**
 * LE seul chemin de rendu. La preview l'appelle avec l'échelle de l'écran,
 * l'export avec 1, 2 ou 3. Redimensionne le canvas qu'on lui passe.
 */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  scale: number,
): Geometry {
  const { shots, palette, settings, composition } = scene
  const geometry = sceneGeometry(scene, scale)
  ctx.canvas.width = geometry.width
  ctx.canvas.height = geometry.height
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, geometry.width, geometry.height)

  // Les couleurs figées à la main passent avant celles de la capture — ici, à
  // un seul endroit : app, lot, CLI et MCP en héritent sans rien savoir.
  if (!fillsCanvas(settings, composition.layout)) {
    renderBackground(ctx, geometry, settings.palette ?? palette, settings, scale, scene.backgroundImage)
  }

  // Aplati une fois par fenêtre : le rendu destructif et le rendu des
  // annotations lisent la même liste, en deux passes séparées.
  const painted = geometry.windows.flatMap((box) => {
    const shot = shots[box.shot]
    // Un écran en attente de sa capture conserve la vitre vierge du décor.
    return shot ? [{ box, shot, layers: visible(shot) }] : []
  })

  for (const { box, shot, layers } of painted) {
    ctx.save()
    windowTransform(ctx, box)
    renderFrame(ctx, box, geometry, shot, settings, layers, scene.stageImage)
    ctx.restore()
  }

  // Les calques non destructifs passent après toutes les fenêtres : en
  // multi-shot, une annotation n'est jamais recouverte par la fenêtre voisine.
  for (const { box, layers } of painted) {
    renderAnnotations(ctx, box, layers, scene.editing)
  }

  if (scene.watermark) {
    renderWatermark(ctx, geometry, scene.watermark.image, scene.watermark.mark)
  }

  return geometry
}
