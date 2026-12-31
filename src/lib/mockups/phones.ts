import { titanium } from './titanium.ts'
import { dot, lens, linear, METALS, panel, radial, shadow, type Context, type Metal } from './materials.ts'
import { MODELS, UNIT } from './geometry.ts'
import type { Phone } from '../../types.ts'

const CORNERS: Record<Phone, number> = { 'iphone-pro': 165, 'iphone-se': 139, pixel: 124 }

function key(ctx: Context, m: Metal, right: boolean, y: number, length: number) {
  const x = right ? 985 : 0
  panel(ctx, m[0], x, y, 15, length, 5)
  panel(ctx, linear(ctx, x, y, 0, length, [
    [0, m[5]], [0.033, m[1]], [0.075, m[3]], [0.89, m[3]], [0.97, m[2]], [1, m[0]],
  ]), x + 1, y + 1, 13, length - 2, 4)
  panel(ctx, m[4], x + (right ? 11 : 2), y + 6, 1.5, length - 13, 1)
}

function buttons(ctx: Context, phone: Phone, m: Metal) {
  if (phone === 'pixel') {
    key(ctx, m, true, 478, 172)
    key(ctx, m, true, 730, 303)
    return
  }
  const top = phone === 'iphone-pro' ? 357 : 284
  key(ctx, m, false, top, 83)
  key(ctx, m, false, top + 157, 152)
  key(ctx, m, false, top + 342, 152)
  key(ctx, m, true, top + 218, phone === 'iphone-pro' ? 249 : 155)
}

function glassEdge(ctx: Context, r: number, h: number, inset: number) {
  const edge = (paint: CanvasGradient | string, i: number) => {
    const n = inset + i
    panel(ctx, paint, 7 + n, n, 986 - 2 * n, h - 2 * n, r - n)
  }
  edge('#18181b', -1.5)
  edge('#030304', 0)
  edge(linear(ctx, 15, 0, 960, 350, [
    [0, '#2b2c2d'], [0.07, '#93969b'], [0.21, '#383838'], [0.43, '#191a1c'],
    [0.7, '#64666a'], [0.96, '#343536'], [1, '#171718'],
  ]), 1.8)
  edge('#07070a', 4)
  edge(linear(ctx, 0, 0, 830, h, [
    [0, '#ffffff28'], [0.35, '#ffffff02'], [0.55, '#00000003'], [1, '#14141a2b'],
  ]), 4.5)
}

function speaker(ctx: Context, y: number, w: number, height: number) {
  const x = (UNIT - w) / 2
  panel(ctx, '#ffffff33', x, y, w, height + 1.5, height / 2)
  panel(ctx, '#020203', x, y, w, height, height / 2)
  for (let i = 5; i < w - 3; i += 4) {
    dot(ctx, '#393839', x + i, y + height * 0.55, 1)
  }
}

/** Façade classique, bague et capteur d'empreinte affleurant le verre. */
function classic(ctx: Context, h: number, m: Metal) {
  const dark = m === METALS.graphite || m === METALS.cobalt || m === METALS.orange
  const face = dark ? '#111114' : '#f7f6f2'
  panel(ctx, face, 23, 16, 954, h - 32, CORNERS['iphone-se'] - 16)
  const { x, y } = MODELS['iphone-se']
  panel(ctx, '#151515', x - 5, y - 5, UNIT - 2 * x + 10, h - 2 * y + 10, 5)
  lens(ctx, 352, 116, 17)
  dot(ctx, '#17171b', 500, 60, 10)
  speaker(ctx, 106, 157, 20)

  const cy = h - 105
  const ring = linear(ctx, 435, cy - 40, 130, 80, [
    [0, m[1]], [0.21, m[2]], [0.42, m[4]], [0.58, m[5]], [0.81, m[2]], [1, m[1]],
  ])
  dot(ctx, m[1], 500, cy, 77)
  dot(ctx, ring, 500, cy, 76)
  dot(ctx, m[1], 500, cy, 68)
  dot(ctx, radial(ctx, 489, cy - 22, 90, [
    [0, face], [0.93, dark ? '#101012' : '#ecebe6'], [1, dark ? '#28282b' : '#cccac7'],
  ]), 500, cy, 66)
}

/** Le dessous de la coque est un plan, comme la dalle. Sous un angle
 *  rasant il disparaît, avec la prise et les grilles percées dedans. */
function underside(ctx: Context, h: number, m: Metal, dx: number, dy: number, classic: boolean) {
  if (dy < 3) return
  ctx.save()
  ctx.transform(1, 0, dx / 100, dy / 100, 0, h)
  // La découpe suit le flanc, y compris au-delà du chanfrein.
  for (const x of [219, 770]) panel(ctx, '#15131c55', x, classic ? 23 : 12, 11, classic ? 54 : 78)
  panel(ctx, m[4], 433, 32, 134, 43, 22)
  panel(ctx, m[0], 433, 30, 134, 43, 22)
  panel(ctx, '#0f0f11', 438, 34, 124, 34, 17)
  if (!classic) panel(ctx, m[2], 456, 49, 88, 6, 3)
  for (const sign of [-1, 1]) {
    dot(ctx, m[0], 500 + sign * 94, 51, 8)
    dot(ctx, m[2], 500 + sign * 94, 52, 6)
    dot(ctx, m[0], 500 + sign * 94, 52, 3)
    for (let i = 0; i < 6; i++) {
      const x = 500 + sign * (130 + i * 25)
      dot(ctx, m[3], x, 53, 9.5)
      dot(ctx, '#19191a', x, 51, 8.6)
    }
  }
  ctx.restore()
}

function antenna(ctx: Context, h: number, dx: number, dy: number) {
  if (Math.abs(dx) < 1) return
  ctx.save()
  ctx.transform(dx, dy, 0, 1, dx > 0 ? 993 : 7, 0)
  panel(ctx, '#13121b66', 0.1, 202, 0.8, 11)
  panel(ctx, '#13121b66', 0.1, h - 213, 0.8, 11)
  ctx.restore()
}

export function phoneBody(
  ctx: Context, phone: Phone | 'ipad', h: number, m: Metal, k: number, shade: number, dx: number, dy: number,
) {
  const r = phone === 'ipad' ? 75 : CORNERS[phone]
  const inset = phone === 'ipad' ? 7 : phone === 'iphone-se' ? 16 : 12
  const body = () => panel(ctx, '#0f0f11', 19 + dx, 12 + dy, 962, h - 24, r - 12)
  shadow(ctx, k, shade * 0.46, 125, 75, body)
  shadow(ctx, k, shade * 0.62, 33, 22, body)
  // Le joint se prolonge sous la lèvre du métal, même sans ombre portée.
  panel(ctx, '#19191b', 9 + dx / 2, 2 + dy / 2, 982, h - 4, r - 2)
  panel(ctx, '#19191b', inset + 4, inset - 3, 992 - 2 * inset, h - 2 * inset + 6, r - inset + 3)
  titanium(ctx, phone, h, r, m, k, dx, dy)
  antenna(ctx, h, dx, dy)
  if (phone !== 'ipad') underside(ctx, h, m, dx, dy, phone === 'iphone-se')
  ctx.save()
  ctx.translate(dx / 2, dy / 2)
  if (phone === 'ipad') {
    key(ctx, m, true, 94, 67)
    key(ctx, m, true, 175, 67)
  } else buttons(ctx, phone, m)
  ctx.restore()
  glassEdge(ctx, r, h, inset)
  if (phone === 'ipad') {
    lens(ctx, 500, 26, 8)
    dot(ctx, '#060609', 536, 26, 5)
    return
  }
  if (phone === 'iphone-se') classic(ctx, h, m)
  else speaker(ctx, 14, phone === 'pixel' ? 214 : 159, 7)
}

/** L'îlot et le poinçon sont au-dessus des pixels affichés. */
export function camera(ctx: Context, phone: Phone) {
  if (phone === 'iphone-pro') {
    panel(ctx, '#030305', 352, 58, 296, 83, 42)
    lens(ctx, 604, 99.5, 23)
    dot(ctx, '#09090d', 403, 99, 17)
  } else if (phone === 'pixel') {
    dot(ctx, '#040406', 500, 92, 26)
    lens(ctx, 500, 92, 18)
  }
}
