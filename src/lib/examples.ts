import { m } from './i18n/index.ts'
import { loadImage } from './image.ts'
import { extractPalette } from './palette.ts'
import { parseScene } from './spec.ts'
import { supportedDefaults } from './export.ts'
import { nextId } from './annotate.ts'
import type { Annotation, Palette } from '../types.ts'

export const captionKey = 'sm-flora-caption'
export type Example = 'scene' | 'gallery' | 'notes'

// Seuls les tirages de l’herbier embarqué peuvent être ouverts par un lien.
// Aucun chemin d’image, texte saisi ou document arbitraire ne vient de l’URL.
const sources = new Set(['source.webp', 'iris.webp', 'cosmos.webp', 'field.webp'])

function dominant(colors: Palette, index: number) {
  const { base, accents } = colors
  const first = accents[index]
  return first ? { base, accents: [first, ...accents.filter((_, i) => i !== index)] } : colors
}

export function annotate(layers: Annotation[], hidden: string, text: string) {
  return layers.map((layer, index) => ({
    ...layer,
    hidden: hidden.includes(String(index)),
    text: layer.kind === 'text' ? text.trim().slice(0, 18) || layer.text : layer.text,
  }))
}

function caption(params: URLSearchParams) {
  try {
    if (params.get('caption') === '1') return sessionStorage.getItem(captionKey) ?? ''
  } catch (error) { console.warn('Légende indisponible', error) }
  return ''
}

async function source(input: unknown) {
  if (typeof input !== 'string' || !sources.has(input)) throw new Error(m.messages.input.openFailed)
  const response = await fetch('/landing/' + input)
  if (!response.ok) throw new Error(m.messages.input.openFailed)
  return loadImage(await response.blob())
}

export async function example(variant: Example, params = new URLSearchParams()) {
  const response = await fetch('/landing/' + variant + '.json')
  if (!response.ok) throw new Error(m.messages.input.openFailed)
  const spec = parseScene(await response.text())
  const shots = await Promise.all(spec.shots.map(async ({input, ...shot}, index) => {
    const image = await source(input)
    const name = variant === 'gallery' ? m.landing.flowers[index] : shot.name
    const base = variant === 'notes' ? shot.layers.map((layer, i) => ({
      ...layer, name: m.landing.layers[i], text: layer.kind === 'text' ? m.landing.stamens : layer.text,
    })) : shot.layers
    const layers = variant === 'notes' ? annotate(base, params.get('hide') ?? '', caption(params)) : base
    return { ...shot, name, layers, id: nextId('shot'), image, palette: extractPalette(image) }
  }))
  const pigment = Number(params.get('pigment'))
  const palette = variant === 'scene' && pigment > 0 && pigment < 4 && Number.isInteger(pigment)
    ? dominant(shots[0].palette, pigment)
    : spec.palette ?? spec.settings.palette
  const settings = supportedDefaults(palette ? {...spec.settings, palette} : spec.settings)
  return { shots, settings, composition: spec.composition }
}
