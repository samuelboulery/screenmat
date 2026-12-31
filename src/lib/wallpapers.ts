import { STAGES, type MultiStage, type LayoutKind, type Stage, type Settings } from '../types.ts'

/* Les séries « macOS » et « Windows » : les vrais fonds d'écran d'Apple, de Big
   Sur à Golden Gate, et ceux de Microsoft, de XP à Windows 11 — pour qu'une
   capture ait l'air prise sur le bureau où elle l'a été. Ce sont des images —
   `public/wallpapers/`, produites par `docs/assets/wallpapers.ts` — que le
   moteur peint par le chemin de l'image perso (`drawCover`). Elles sont © Apple
   Inc. et © Microsoft Corporation, hors licence MIT : voir
   `public/wallpapers/NOTICE.md`. */

/** Source unique des identifiants : le type, la série, les fichiers et la doc
 *  en découlent. L'ordre est celui de la grille, du plus récent au plus ancien. */
export const MACOS_WALLPAPERS = [
  'golden-gate-light',
  'golden-gate-dark',
  'golden-gate-bridge',
  'tahoe-light',
  'tahoe-dark',
  'sequoia-light',
  'sequoia-dark',
  'sonoma-light',
  'sonoma-dark',
  'ventura-light',
  'ventura-dark',
  'monterey-light',
  'monterey-dark',
  'big-sur-day',
  'big-sur-night',
] as const

/** Bloom (11), Hero (10), les marguerites de 8, Harmony (7), Bliss (XP). Seul
 *  Bloom existe en 3840 px : les autres sont embarqués à leur taille d'origine
 *  et s'agrandissent au dessin. */
export const WINDOWS_WALLPAPERS = [
  'windows-11-light',
  'windows-11-dark',
  'windows-10',
  'windows-8',
  'windows-7',
  'windows-xp',
] as const

export const WALLPAPERS = [...MACOS_WALLPAPERS, ...WINDOWS_WALLPAPERS] as const

// Les décors originaux vivent et se distribuent séparément des fonds système.
export const PHOTOS = ['desk', 'loft', 'slate', 'stone', 'museum', 'subway'] as const
export type Photo = (typeof PHOTOS)[number]
export type Wallpaper = (typeof WALLPAPERS)[number] | Photo

export function isStage(kind: string): kind is Stage {
  return STAGES.some((item) => item === kind)
}

const TRIO = ['macbook-pro', 'ipad', 'iphone-pro'] as const
export const STUDIO_DEVICES = {
  duet: ['macbook-pro', 'iphone-pro'], tandem: ['ipad', 'iphone-pro'],
  patio: TRIO, canopy: TRIO, signal: TRIO,
} as const satisfies Record<MultiStage, readonly string[]>

export function isMultiStage(frame: string): frame is MultiStage {
  return Object.hasOwn(STUDIO_DEVICES, frame)
}

export function studioGroup(frame: MultiStage) {
  return STUDIO_DEVICES[frame].length === 3 ? 'trio' : 'duo'
}

export function fillsCanvas({ frame, ratio }: Settings, layout: LayoutKind) {
  return isStage(frame) && (isMultiStage(frame) || layout === 'single') && (ratio === 'auto' || ratio === '4:3')
}

export function isPhoto(kind: string): kind is Photo {
  return PHOTOS.some((item) => item === kind)
}

export function isWallpaper(kind: string): kind is Wallpaper {
  return isPhoto(kind) || (WALLPAPERS as readonly string[]).includes(kind)
}

/** Chemin du fichier sous `public/`, sans barre initiale : le web le préfixe de
 *  sa base, Node le résout depuis le dépôt. La vignette sert les tuiles du
 *  sélecteur, qui n'ont pas à charger vingt images de 3840 px. */
export function wallpaperPath(kind: Wallpaper | Stage, size: 'full' | 'thumb'): string {
  if (isPhoto(kind) || isStage(kind)) return `scenes/${size === 'thumb' ? 'thumbs/' : ''}${kind}.webp`
  return size === 'full' ? `wallpapers/${kind}.webp` : `wallpapers/thumbs/${kind}.webp`
}
