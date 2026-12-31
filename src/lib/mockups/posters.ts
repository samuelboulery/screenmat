import { noiseTile } from '../noise.ts'
import { linear, panel, shadow, type Context, type Metal } from './materials.ts'
import { MODELS, UNIT } from './geometry.ts'

/** Panneau tendu dans une caisse à biseau, ombre de la baguette sur le
 *  passe-partout, puis ouverture au bord du tirage. */
export function gallery(ctx: Context, h: number, m: Metal, k: number, shade: number, dx: number, dy: number) {
  const box = () => panel(ctx, m[0], dx, dy, UNIT, h)
  ctx.save()
  ctx.shadowOffsetX = 12 * k
  shadow(ctx, k, shade * 0.35, 23, 24, box)
  shadow(ctx, k, shade * 0.58, 6, 6, box)
  ctx.restore()
  // Les deux chants suivent l'épaisseur jusqu'au dos.
  for (let i = 8; i >= 0; i--) panel(ctx, m[0], dx * i / 8, dy * i / 8, UNIT, h)
  const edge = linear(ctx, 0, 0, UNIT, h, [
    [0, m[4]], [0.19, m[2]], [0.39, m[3]], [0.63, m[1]], [0.89, m[3]], [1, m[2]],
  ])
  panel(ctx, edge, 1, 1, UNIT - 2, h - 2)
  panel(ctx, m[4], 1, 1, 998, 2)
  panel(ctx, m[1], 0, h - 3, 1000, 2)
  panel(ctx, m[0], 18, 18, 964, h - 36)
  const mat = linear(ctx, 21, 21, 958, h - 42, [
    [0, '#fffcf2'], [0.56, '#f2eee4'], [1, '#e1dcd0'],
  ])
  panel(ctx, mat, 21, 21, 958, h - 42)
  const bevel = [[0, '#160f0a75'], [0.34, '#2317091f'], [1, '#23170900']] as const
  panel(ctx, linear(ctx, 21, 21, 0, 21, bevel), 21, 21, 958, 21)
  panel(ctx, linear(ctx, 21, 21, 15, 0, bevel), 21, 21, 15, h - 42)
  const { x, y, bottom } = MODELS.gallery
  panel(ctx, '#fffdf8', x - 3, y - 3, UNIT - x * 2 + 6, h - y - bottom + 6)
  panel(ctx, '#847c70', x - 2, y - 2, UNIT - x * 2 + 2, h - y - bottom + 2)
}

export function poster(ctx: Context, h: number, k: number, shade: number) {
  const paste = () => panel(ctx, '#f7f5eb', 0, 0, UNIT, h)
  shadow(ctx, k, shade * 0.34, 9, 6, paste)
  shadow(ctx, k, shade * 0.48, 2, 1, paste)
  paste()
}

/** Affiche pliée en quatre. Deux cassures et des ondulations de colle
 *  prennent la lumière en sens contraires de chaque côté du pli. */
export function folds(ctx: Context, h: number) {
  const crease = [[0, '#00000000'], [0.38, '#0f080318'], [0.48, '#0f08032b'],
    [0.52, '#fffaf159'], [0.63, '#fffaf120'], [1, '#fffaf100']] as const
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, UNIT, h)
  ctx.clip()
  for (const [x, y, w, dh] of [[482, 0, 36, h], [0, h / 2 - 20, UNIT, 40]]) {
    panel(ctx, linear(ctx, x, y, x ? w : 0, x ? 0 : dh, crease), x, y, w, dh)
  }
  ctx.globalAlpha = 0.38
  for (const [x, y, angle, length] of [[24, 0, -0.07, 360], [972, h, 3.2, 510], [0, h - 7, -1.59, 290]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    panel(ctx, linear(ctx, -10, 0, 20, 0, crease), -10, 0, 20, length)
    ctx.restore()
  }
  ctx.globalAlpha = 0.092
  const grain = noiseTile()
  for (let y = 0; y < h; y += grain.height) {
    for (let x = 0; x < UNIT; x += grain.width) ctx.drawImage(grain, x, y)
  }
  ctx.restore()
}
