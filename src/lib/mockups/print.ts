import { noiseTile } from '../noise.ts'
import { linear, panel, shadow, type Context } from './materials.ts'
import { UNIT } from './geometry.ts'

/** Pince double clip, avec étrier en fil d'acier vu de face. */
function binder(ctx: Context, k: number, shade: number) {
  const wire = () => {
    ctx.beginPath()
    ctx.moveTo(441, 80)
    ctx.bezierCurveTo(458, 79, 480, 66, 474, 45)
    ctx.bezierCurveTo(468, 23, 469, 4, 500, 4)
    ctx.bezierCurveTo(531, 4, 532, 23, 526, 45)
    ctx.bezierCurveTo(520, 66, 542, 79, 559, 80)
    ctx.stroke()
  }
  ctx.lineWidth = 7
  ctx.strokeStyle = '#383530'
  shadow(ctx, k, shade * 0.45, 7, 5, wire)
  wire()
  ctx.lineWidth = 5
  ctx.strokeStyle = linear(ctx, 0, 0, 0, 80, [
    [0, '#f4f4ef'], [0.09, '#696760'], [0.19, '#ecece7'], [0.4, '#a7a59f'],
    [0.59, '#fafaf3'], [0.82, '#534f49'], [0.93, '#e6e5db'], [1, '#66635e'],
  ])
  wire()
  const face = linear(ctx, 0, 74, 0, 48, [
    [0, '#080808'], [0.07, '#454440'], [0.13, '#151515'], [0.56, '#282727'],
    [0.79, '#3a3937'], [0.94, '#131311'], [1, '#030303'],
  ])
  const clamp = () => panel(ctx, face, 431, 74, 138, 48, 3)
  shadow(ctx, k, shade * 0.48, 12, 8, clamp)
  shadow(ctx, k, shade * 0.72, 3, 2, clamp)
  clamp()
  const lip = linear(ctx, 0, 72, 0, 13, [
    [0, '#0f0f0e'], [0.28, '#787874'], [0.42, '#313131'], [0.82, '#090909'], [1, '#454340'],
  ])
  for (const x of [430, 538]) panel(ctx, lip, x, 72, 32, 13, 3)
}

export function paper(ctx: Context, h: number, k: number, shade: number) {
  // Deux feuillets dépassent sous le tirage. Le bord d'attaque est plus
  // proche de la table que le coin inférieur, légèrement relevé.
  const sheet = () => panel(ctx, '#f3f0e9', 18, 83, 964, h - 103)
  shadow(ctx, k, shade * 0.32, 33, 17, sheet)
  ctx.save()
  ctx.translate(500, h / 2)
  ctx.rotate(Math.min(0.022, 26 / h))
  ctx.translate(-500, -h / 2)
  shadow(ctx, k, shade * 0.38, 6, 4, sheet)
  sheet()
  ctx.restore()
  panel(ctx, '#d6d2c9', 22, 86, 966, h - 99)
  shadow(ctx, k, shade * 0.46, 9, 6, sheet)
  sheet()
  panel(ctx, '#fffdf5', 18, 83, 964, 2)
}

/** Une seule lumière sur le papier et son encre, grain à l'échelle de la feuille. */
export function paperLight(ctx: Context, h: number, k: number, shade: number) {
  const light = linear(ctx, 18, 83, 943, 103, [
    [0, '#fffdec30'], [0.19, '#fffdef13'], [0.53, '#49352506'],
    [0.8, '#20150714'], [0.94, '#fffdec20'], [1, '#674e390b'],
  ])
  ctx.save()
  ctx.beginPath()
  ctx.rect(18, 83, 964, h - 103)
  ctx.clip()
  panel(ctx, light, 0, 0, UNIT, h)
  const grain = noiseTile()
  ctx.globalAlpha = 0.076
  // La pince et le papier partagent le repère du mockup, pas celui du fond.
  const tile = grain.width * 0.85
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < UNIT; x += tile) ctx.drawImage(grain, x, y, tile, tile)
  }
  ctx.restore()
  binder(ctx, k, shade)
}
