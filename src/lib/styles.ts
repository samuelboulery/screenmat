import { nextId } from './annotate.ts'
import { triggerDownload } from './export.ts'
import { m } from './i18n/index.ts'
import { HEX, bool, clamp, isRecord, num, oneOf } from './parse.ts'
import { SCREEN_RATIOS } from './screen.ts'
import { WATERMARK_POSITIONS } from './watermark.ts'
import { BACKGROUND_KINDS } from './series.ts'
import {
  DEFAULT_SETTINGS,
  FINISHES,
  FRAME_STYLES,
  LIGHTS,
  MOCKUP_FITS,
  ORIENTATIONS,
  type Palette,
  type Settings,
  type Style,
  type Watermark,
} from '../types.ts'

/** Clé de préférence : le dernier style appliqué, retrouvé au démarrage. */
const LAST_STYLE_KEY = 'screenmat:last-style'

export function createStyle(name: string, settings: Settings): Style {
  return { id: nextId('style'), name, settings }
}

export function styleFilename(style: Style): string {
  const slug = style.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${slug || 'style'}.screenmat.json`
}

/** Le seul mécanisme de partage : un fichier, pas un compte. */
export function exportStyle(style: Style): void {
  const json = JSON.stringify({ kind: 'screenmat-style', version: 1, style }, null, 2)
  triggerDownload(new Blob([json], { type: 'application/json' }), styleFilename(style))
}

/**
 * Un style relu d'IndexedDB a pu être écrit par une version antérieure de
 * l'app : les champs ajoutés depuis (`saturation`, `contrast`…) y manquent. Un
 * `undefined` qui traverse le rendu ressort en `rgba(NaN, NaN, NaN, …)`,
 * `addColorStop` jette, et le canvas reste noir — appliquer un vieux style
 * cassait l'écran. Le stockage local est une frontière comme une autre : ce qui
 * en sort repasse par les mêmes bornes qu'un `.json` importé.
 */
export function normalizeStyle(style: Style): Style {
  const { palette, ...rest } = style as Style & { palette?: unknown }
  return { ...rest, settings: withLegacyPalette(parseSettings(style.settings), palette) }
}

/** Avant les couleurs du document, un style figeait sa palette à côté de ses
 *  réglages. Elle y entre désormais : un seul endroit décide des couleurs. */
function withLegacyPalette(settings: Settings, legacy: unknown): Settings {
  if (settings.palette) return settings
  const palette = parsePalette(legacy)
  return palette ? { ...settings, palette } : settings
}

/* --- Édition d'une palette figée ---------------------------------------- */

/** Le rendu prend les couleurs en rotation ; huit suffisent largement, et
 *  `parsePalette` coupe déjà là — au-delà, un `.json` réimporté perdrait ce
 *  qu'on vient d'ajouter. */
export const MAX_PALETTE_ACCENTS = 8

/** Plafond du dataURL d'un filigrane, en caractères — ~2 Mio de base64, soit
 *  ~1,5 Mio de fichier. Un logo tient très en dessous ; au-delà, c'est un
 *  `.json` qui essaie de remplir IndexedDB. */
export const MAX_WATERMARK_CHARS = 2 * 1024 * 1024

export function withAccent(palette: Palette, color: string): Palette {
  if (palette.accents.length >= MAX_PALETTE_ACCENTS) return palette
  return { ...palette, accents: [...palette.accents, color] }
}

export function withoutAccent(palette: Palette, index: number): Palette {
  return { ...palette, accents: palette.accents.filter((_, position) => position !== index) }
}

/** `index === -1` désigne la couleur de base, qui se change mais ne se retire
 *  pas : le fond a besoin d'un aplat, toujours. */
export function withColor(palette: Palette, index: number, color: string): Palette {
  if (index < 0) return { ...palette, base: color }
  return {
    ...palette,
    accents: palette.accents.map((current, position) => (position === index ? color : current)),
  }
}

/* --- Import ------------------------------------------------------------- */

/**
 * Valide un fichier importé. Un `.json` venant d'ailleurs est une donnée
 * externe : chaque champ est vérifié et retombe sur la valeur par défaut plutôt
 * que d'être copié tel quel dans l'état.
 */
export function parseStyle(raw: string): Style {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(m.messages.style.notJson)
  }

  if (!isRecord(parsed) || parsed.kind !== 'screenmat-style' || !isRecord(parsed.style)) {
    throw new Error(m.messages.style.notStyle)
  }

  const style = parsed.style
  const name = typeof style.name === 'string' && style.name.trim() ? style.name.trim() : m.messages.style.imported

  return {
    id: nextId('style'),
    name: name.slice(0, 64),
    settings: withLegacyPalette(parseSettings(style.settings), style.palette),
    watermark: parseWatermark(style.watermark),
  }
}

/** Exporté pour `spec.ts` : une scène produite par une machine porte les mêmes
 *  réglages qu'un style importé, et doit passer par les mêmes bornes. */
export function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return DEFAULT_SETTINGS
  const d = DEFAULT_SETTINGS

  return {
    padding: clamp(num(value.padding, d.padding), 0, 0.3),
    ratio: oneOf(value.ratio, ['4:3', '1:1', '16:9', '9:16', 'auto'] as const, d.ratio),
    radius: clamp(num(value.radius, d.radius), 0, 0.08),
    titleBar: typeof value.titleBar === 'boolean' ? value.titleBar : d.titleBar,
    theme: oneOf(value.theme, ['auto', 'light', 'dark'] as const, d.theme),
    url: typeof value.url === 'string' ? value.url.slice(0, 200) : d.url,
    blur: clamp(num(value.blur, d.blur), 1, 32),
    shapes: clamp(Math.round(num(value.shapes, d.shapes)), 0, 12),
    shapeOpacity: clamp(num(value.shapeOpacity, d.shapeOpacity), 0, 1),
    saturation: clamp(num(value.saturation, d.saturation), 0, 2),
    contrast: clamp(num(value.contrast, d.contrast), 0, 2),
    grain: clamp(num(value.grain, d.grain), 0, 1),
    seed: Math.round(num(value.seed, d.seed)),
    ditherCell: clamp(num(value.ditherCell, d.ditherCell), 0.002, 0.03),
    ditherAngle: clamp(num(value.ditherAngle, d.ditherAngle), 0, 90),
    format: oneOf(value.format, ['png', 'webp'] as const, d.format),
    frame: oneOf(value.frame, FRAME_STYLES, d.frame),
    orientation: oneOf(value.orientation, ORIENTATIONS, d.orientation),
    mockupFit: oneOf(value.mockupFit, MOCKUP_FITS, d.mockupFit),
    finish: oneOf(value.finish, FINISHES, d.finish),
    deviceRatio: bool(value.deviceRatio, d.deviceRatio),
    screenRatio: oneOf(value.screenRatio, SCREEN_RATIOS, d.screenRatio),
    islandSide: oneOf(value.islandSide, ['left', 'right'] as const, d.islandSide),
    background: oneOf(value.background, BACKGROUND_KINDS, d.background),
    rotateX: clamp(num(value.rotateX, d.rotateX), -55, 55),
    rotateZ: clamp(num(value.rotateZ, d.rotateZ), -180, 180),
    lighting: oneOf(value.lighting, LIGHTS, d.lighting),
    rotateY: clamp(num(value.rotateY, d.rotateY), -24, 24),
    shadow: clamp(num(value.shadow, d.shadow), 0, 2),
    ...optionalPalette(value.palette),
  }
}

/** Absente plutôt que `undefined` : un style sans couleurs figées se relit à
 *  l'identique, champ compris. */
function optionalPalette(value: unknown): { palette?: Palette } {
  const palette = parsePalette(value)
  return palette ? { palette } : {}
}

export function parsePalette(value: unknown): Palette | undefined {
  if (!isRecord(value) || typeof value.base !== 'string' || !HEX.test(value.base)) return undefined
  const accents = Array.isArray(value.accents)
    ? value.accents.filter((color): color is string => typeof color === 'string' && HEX.test(color))
    : []
  return { base: value.base, accents: accents.slice(0, MAX_PALETTE_ACCENTS) }
}

function parseWatermark(value: unknown): Watermark | undefined {
  if (!isRecord(value) || typeof value.dataUrl !== 'string') return undefined
  // Un dataURL d'image, et rien d'autre : pas de `javascript:` ni d'URL distante.
  if (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(value.dataUrl)) return undefined
  // Un logo est un petit fichier. Un `.json` est une donnée externe : sans
  // plafond, il pousse autant de base64 qu'il veut dans IndexedDB.
  if (value.dataUrl.length > MAX_WATERMARK_CHARS) return undefined

  return {
    dataUrl: value.dataUrl,
    position: oneOf(value.position, WATERMARK_POSITIONS, 'bottom-right'),
    opacity: clamp(num(value.opacity, 0.6), 0, 1),
    size: clamp(num(value.size, 0.09), 0.01, 0.5),
  }
}

/* --- Préférences (localStorage) ----------------------------------------- */

export function rememberStyle(id: string | null): void {
  try {
    if (id) localStorage.setItem(LAST_STYLE_KEY, id)
    else localStorage.removeItem(LAST_STYLE_KEY)
  } catch {
    // Mode privé ou stockage plein : le style courant reste en mémoire, c'est tout.
  }
}

export function lastStyleId(): string | null {
  try {
    return localStorage.getItem(LAST_STYLE_KEY)
  } catch {
    return null
  }
}
