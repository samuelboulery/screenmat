import { createAnnotation } from '../lib/annotate.ts'
import { m } from '../lib/i18n/index.ts'
import { DEFAULT_COMPOSITION, DEFAULT_SETTINGS, type Annotation, type Palette, type Scene } from '../types.ts'

/** Les quatre touches de la vitrine — celles de l'éditeur. */
export type HeroKey = 't' | 'a' | 'r' | 'b'

export const HERO_KEYS: readonly HeroKey[] = ['t', 'a', 'r', 'b']

/** Positions en fractions de la largeur et de la hauteur d’une capture. */
const SPOTS: Record<HeroKey, readonly { x: number; y: number; w: number; h: number }[]> = {
  r: [
    { x: 0.215, y: 0.155, w: 0.24, h: 0.18 },
    { x: 0.215, y: 0.36, w: 0.76, h: 0.36 },
    { x: 0.02, y: 0.1, w: 0.15, h: 0.42 },
  ],
  t: [
    { x: 0.3, y: 0.04, w: 0, h: 0 },
    { x: 0.04, y: 0.9, w: 0, h: 0 },
    { x: 0.56, y: 0.5, w: 0, h: 0 },
  ],
  a: [
    { x: 0.14, y: 0.06, w: 0.085, h: 0.12 },
    { x: 0.42, y: 0.95, w: 0.08, h: -0.15 },
    { x: 0.92, y: 0.92, w: -0.09, h: -0.16 },
  ],
  b: [
    { x: 0.47, y: 0.735, w: 0.3, h: 0.25 },
    { x: 0.215, y: 0.155, w: 0.76, h: 0.18 },
    { x: 0.02, y: 0.1, w: 0.15, h: 0.42 },
  ],
}

// La première légende et la première flèche désignent le cœur de l’iris.
// Les suivantes se placent dans les espaces libres de la même fiche.
const IRIS: typeof SPOTS = {
  t: [
    { x: .49, y: .29, w: 0, h: 0 },
    { x: .29, y: .11, w: 0, h: 0 },
    { x: .46, y: .8, w: 0, h: 0 },
  ],
  a: [
    { x: .645, y: .39, w: .094, h: .112 },
    { x: .3, y: .21, w: -.135, h: .13 },
    { x: .57, y: .785, w: .057, h: -.133 },
  ],
  r: [
    { x: .02, y: .648, w: .145, h: .084 },
    { x: .69, y: .44, w: .13, h: .16 },
    { x: .015, y: .315, w: .216, h: .269 },
  ],
  b: [
    { x: .023, y: .55, w: .17, h: .059 },
    { x: .764, y: .039, w: .22, h: .068 },
    { x: .019, y: .028, w: .088, h: .094 },
  ],
}

export function heroLayer(key: HeroKey, layers: Annotation[], aspect: number, demo: boolean): Annotation {
  const kind = { t: 'text', a: 'arrow', r: 'box', b: 'redaction' } as const
  const spots = (demo ? IRIS : SPOTS)[key]
  const n = layers.filter(layer => layer.kind === kind[key]).length % spots.length
  const spot = spots[n]
  const rect = { x: spot.x, y: spot.y * aspect, w: spot.w, h: spot.h * aspect }
  const layer = createAnnotation(kind[key], rect)
  const name = m.landing.keys[key]
  const text = key === 't' ? m.landing.texts[demo ? 'demo' : 'user'][n] : ''
  if (!demo) return { ...layer, name, text }
  const ink = '#251E1A'
  const paper = '#FFFAE5'
  const color = key === 'a' && n !== 1 ? paper : ink
  const background = { ...layer.background, color: paper, opacity: 1, radius: .15 }
  return { ...layer, name, color, background, text, weight: 500 }
}

/** La scène de la vitrine : les réglages par défaut de l'éditeur, rien d'autre. */
export function heroScene(image: HTMLImageElement, palette: Palette, layers: readonly Annotation[]): Scene {
  return {
    shots: [{ id: 'hero', name: 'hero', image, palette, layers: [...layers] }],
    palette,
    settings: DEFAULT_SETTINGS,
    composition: DEFAULT_COMPOSITION,
  }
}
