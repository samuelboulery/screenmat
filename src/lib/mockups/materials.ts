import { BASE_FINISHES, type Finish, type FrameStyle } from '../../types.ts'
import { isHandheld } from './geometry.ts'

export type Context = CanvasRenderingContext2D
type Paint = string | CanvasGradient
type Stops = readonly (readonly [number, string])[]

/** Un même alliage, de la tranche à contre-jour jusqu'au reflet de la boîte à lumière. */
export const METALS = {
  silver: ['#323337', '#68696c', '#9c9da1', '#c4c6ca', '#e3e5e8', '#ffffff'],
  graphite: ['#101114', '#24262a', '#414349', '#606269', '#92969e', '#e2e4e6'],
  gold: ['#533729', '#916347', '#c19472', '#e5c4a4', '#fae4cd', '#fffaf3'],
  cobalt: ['#0e1b31', '#213953', '#365486', '#5079b6', '#99b9ed', '#eff6ff'],
  sage: ['#10271e', '#285039', '#557c67', '#88ac8c', '#c4e3bf', '#f4fff5'],
  orange: ['#511c0e', '#923110', '#d65719', '#f57f36', '#ffb579', '#fff2db'],
  lilac: ['#312338', '#5b4975', '#9279b9', '#b69bdd', '#e3ccff', '#fff9ff'],
} as const satisfies Record<Finish, readonly string[]>

export type Metal = (typeof METALS)[Finish]

export function finishFor(frame: FrameStyle, finish: Finish) {
  return isHandheld(frame) || BASE_FINISHES.some((name) => name === finish) ? finish : 'silver'
}

export function linear(ctx: Context, x: number, y: number, dx: number, dy: number, stops: Stops): CanvasGradient {
  const paint = ctx.createLinearGradient(x, y, x + dx, y + dy)
  for (const [at, color] of stops) paint.addColorStop(at, color)
  return paint
}

export function radial(ctx: Context, x: number, y: number, radius: number, stops: Stops): CanvasGradient {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, radius)
  for (const [at, color] of stops) paint.addColorStop(at, color)
  return paint
}

export function panel(ctx: Context, paint: Paint, x: number, y: number, w: number, h: number, r: number | number[] = 0) {
  ctx.fillStyle = paint
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

export function dot(ctx: Context, paint: Paint, x: number, y: number, r: number) {
  ctx.fillStyle = paint
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fill()
}

/** Diaphragme, verre bleuté et deux points de réflexion décentrés. */
export function lens(ctx: Context, x: number, y: number, r: number) {
  dot(ctx, '#030305', x, y, r)
  dot(ctx, linear(ctx, x, y - r, 0, 2 * r, [[0, '#111219'], [0.8, '#323339'], [1, '#666668']]), x, y, r * 0.91)
  dot(ctx, radial(ctx, x, y, r, [
    [0, '#040616'], [0.46, '#0c1024'], [0.63, '#303e62'], [0.7, '#050508'], [1, '#191a1c'],
  ]), x, y, r * 0.82)
  dot(ctx, '#819dcd99', x - r * 0.3, y - r * 0.31, r * 0.14)
  dot(ctx, '#998fe36b', x + r * 0.34, y + r * 0.19, r * 0.21)
}

/** Les ombres Canvas ignorent la transformation. Leur taille est donc
 *  convertie ici en pixels du canvas, même pour une miniature. */
export function shadow(ctx: Context, unit: number, strength: number, blur: number, offset: number, draw: () => void) {
  if (strength <= 0) return
  ctx.save()
  ctx.shadowColor = `rgba(8, 6, 12, ${Math.min(1, strength)})`
  ctx.shadowBlur = blur * unit
  ctx.shadowOffsetY = offset * unit
  draw()
  ctx.restore()
}

/** Pénombre elliptique sous l'appui, sans bord dur. */
export function contact(ctx: Context, width: number, y: number, h: number, strength: number) {
  if (strength <= 0) return
  ctx.save()
  ctx.translate(500, y)
  ctx.scale(width / 2, h / 2)
  ctx.globalAlpha = Math.min(1, strength)
  dot(ctx, radial(ctx, 0, 0, 1, [[0, '#08060bed'], [0.63, '#08060b86'], [1, '#08060b00']]), 0, 0, 1)
  ctx.restore()
}
