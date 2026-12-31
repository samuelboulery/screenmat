import { hexToRgb } from '../color.ts'
import { STUDIO } from './studio.ts'
import { DEPTH } from './projection.ts'
import { METALS, type Context, type Metal } from './materials.ts'
import type { Phone } from '../../types.ts'

type Handheld = Phone | 'ipad'
type Vertex = { x: number; y: number; value: number }
type Profile = { z: number; inset: number; pitch: number; light: number }
type Surface = { image: ImageData; tint: readonly number[] }
const TAU = Math.PI * 2

/** La bille de référence est éclairée en espace caméra. Interpolation entre
 *  quatre mesures pour que les boîtes à lumière glissent pendant la rotation. */
function reflection(x: number, y: number, z: number) {
  const u = (Math.atan2(y, x) / TAU + 1) * 128
  const v = Math.acos(Math.min(1, Math.max(0, z))) / TAU * 160
  const i = Math.floor(u), j = Math.floor(v)
  const row = (n: number) => STUDIO.charCodeAt(n * 128 + i % 128) * (1 - u + i)
    + STUDIO.charCodeAt(n * 128 + (i + 1) % 128) * (u - i)
  return row(j) * (1 - v + j) + row(Math.min(40, j + 1)) * (v - j)
}

/** Corps bombé sur le SE, flanc rectiligne et raccords usinés sur les autres.
 *  Le dernier chanfrein s'efface sous le joint d'étanchéité du verre. */
function profile(model: Handheld): Profile[] {
  const d = DEPTH[model]
  const bevel = model === 'iphone-se' ? 39 : model === 'ipad' ? 4 : model === 'pixel' ? 13 : 10
  const levels: Profile[] = []
  for (const front of [false, true]) {
    for (let i = 0; i <= 8; i++) {
      const pitch = (front ? i : i - 8) * TAU / 32
      const inset = bevel * (1 - Math.cos(pitch))
      const z = (front ? 2 + bevel : d - bevel) - Math.sin(pitch) * bevel
      levels.push({ z, inset, pitch, light: front ? 1 : 0.83 })
    }
  }
  return levels
}

/** Balayer les triangles au centre du pixel évite les coutures transparentes
 *  que laisserait l'anticrénelage Canvas entre deux facettes adjacentes. */
function triangle(surface: Surface, a: Vertex, b: Vertex, c: Vertex) {
  if ((b.x - a.x) * (c.y - a.y) <= (c.x - a.x) * (b.y - a.y)) return
  if (b.y < a.y) [a, b] = [b, a]
  if (c.y < a.y) [a, c] = [c, a]
  if (c.y < b.y) [b, c] = [c, b]
  const { image, tint } = surface
  const { data, width } = image
  for (let y = Math.ceil(a.y - 0.5); y < c.y - 0.5; y++) {
    const start = y + 0.5 < b.y ? a : b
    const end = start === a ? b : c
    const u = (y + 0.5 - start.y) / (end.y - start.y)
    const v = (y + 0.5 - a.y) / (c.y - a.y)
    let x1 = start.x + (end.x - start.x) * u
    let x2 = a.x + (c.x - a.x) * v
    let t1 = start.value + (end.value - start.value) * u
    let t2 = a.value + (c.value - a.value) * v
    if (x2 < x1) {
      ;[x1, x2] = [x2, x1]
      ;[t1, t2] = [t2, t1]
    }
    const slope = (t2 - t1) / (x2 - x1)
    // Une boîte à lumière finie éclaire davantage le haut du flanc.
    const level = y / image.height
    const light = 1.13 - 0.47 * level + 0.31 * level * level
    for (let x = Math.ceil(x1 - 0.5); x < x2 - 0.5; x++) {
      const p = (y * width + x) * 4
      const t = (t1 + slope * (x + 0.5 - x1)) * light
      const glint = Math.max(0, t - 193) * 0.87
      data[p] = t * tint[0] + glint
      data[p + 1] = t * tint[1] + glint
      data[p + 2] = t * tint[2] + glint
      data[p + 3] = 255
    }
  }
}

/** Normales de la coque dans le même repère que le verre, y compris si
 *  l'appareil est couché. Le profil de chaque coin est tangent aux côtés. */
function sweep(surface: Surface, model: Handheld, h: number, r: number, matrix: DOMMatrix,
  dx: number, dy: number, scale: number) {
  const { a, b, c, d } = matrix
  const depth = DEPTH[model]
  const vx = dx / depth, vy = dy / depth
  const length = Math.hypot(vx, vy, 1)
  let previous: Vertex[] = []
  for (const { z, inset, pitch, light } of profile(model)) {
    const ring: Vertex[] = []
    const sin = Math.sin(pitch), cos = Math.cos(pitch)
    for (let corner = 0; corner < 4; corner++) {
      const cx = corner === 0 || corner === 3 ? 993 - r : r + 7
      const cy = corner < 2 ? h - r : r
      for (let i = 0; i <= 48; i++) {
        const angle = (corner + i / 48) * TAU / 4
        const nx = Math.cos(angle), ny = Math.sin(angle)
        const x = nx * cos - vx * sin, y = ny * cos - vy * sin
        const nz = (sin + cos * (nx * vx + ny * vy)) / length
        const value = reflection(a * x + c * y, b * x + d * y, nz)
        ring.push({
          x: (cx + nx * (r - inset) + vx * z - Math.min(0, dx) + 2) * scale,
          y: (cy + ny * (r - inset) + vy * z - Math.min(0, dy) + 2) * scale,
          value: Math.max(32, value * 1.07 - 14) * light,
        })
      }
    }
    for (let i = 0; i < previous.length; i++) {
      const j = (i + 1) % previous.length
      triangle(surface, previous[i], previous[j], ring[i])
      triangle(surface, ring[i], previous[j], ring[j])
    }
    previous = ring
  }
}

// Une seule texture de métal en mémoire. Aucun pixel de la capture n'y entre.
let cache: { key: string; canvas: HTMLCanvasElement } | undefined

export function titanium(ctx: Context, model: Handheld, h: number, r: number, metal: Metal,
  k: number, dx: number, dy: number) {
  // Le suréchantillonnage ne concerne que le métal, jamais la dalle.
  // Deux échantillons par millième bornent la mémoire aux grandes échelles.
  const scale = Math.min(2, Math.max(0.3, k * 2))
  const matrix = ctx.getTransform().scale(1 / k)
  const { a, b, c, d } = matrix
  const width = Math.ceil((1004 + Math.abs(dx)) * scale)
  const height = Math.ceil((h + 4 + Math.abs(dy)) * scale)
  const key = [model, metal[0], dx, dy, scale, a, b, c, d].join('/')
  if (cache?.key !== key) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const image = new ImageData(width, height)
    const tint = metal === METALS.gold ? [1.12, 0.905, 0.735] :
      metal === METALS.graphite ? [0.46, 0.47, 0.51] :
      metal === METALS.silver ? [1, 0.998, 0.995] : hexToRgb(metal[3]).map((v) => v / 196)
    sweep({ image, tint }, model, h, r, matrix, dx, dy, scale)
    const layer = canvas.getContext('2d')
    if (!layer) throw new Error('Canvas 2D is unavailable')
    layer.putImageData(image, 0, 0)
    cache = { key, canvas }
  }
  ctx.save()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(cache.canvas, Math.min(0, dx) - 2, Math.min(0, dy) - 2, width / scale, height / scale)
  ctx.restore()
}
