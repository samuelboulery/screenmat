import { isHandheld } from './geometry.ts'
import { linear, radial, type Context } from './materials.ts'
import type { Settings } from '../../types.ts'
import type { ScreenRect } from '../screen.ts'

// Volets du décor Ocre (architecture.py, stone). Le clip appartient au
// support, l'ombre au plateau 4:3 recadré comme le fond. Un déplacement du
// tirage change donc la partie imprimée traversée par la pénombre.
function ochreShade(ctx: Context, paper: boolean) {
  const { width, height } = ctx.canvas
  const w = Math.max(width, height * 4 / 3)
  const angle = 38 * Math.PI / 180
  ctx.save()
  ctx.resetTransform()
  ctx.globalAlpha = paper ? 0.48 : 0.13
  ctx.fillStyle = linear(ctx, (width - w) / 2, (height - w * 0.75) / 2, w * Math.cos(angle), w * Math.sin(angle), [
    [0.801, '#10122000'], [0.826, '#10122050'], [0.84, '#10122040'],
    [0.86, '#10122087'], [0.878, '#101220ee'], [0.895, '#101220ff'],
  ])
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

/** Éclairage local appliqué sur la surface, sous les annotations. */
export function light(ctx: Context, area: ScreenRect, settings: Settings) {
  const { x, y, width: w, height: h } = area
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  if (settings.background === 'stone' && (settings.frame === 'print' || isHandheld(settings.frame))) {
    ochreShade(ctx, settings.frame === 'print')
  }
  const wash = (paint: CanvasGradient) => {
    ctx.fillStyle = paint
    ctx.fillRect(x, y, w, h)
  }
  switch (settings.lighting) {
    case 'sun':
      wash(linear(ctx, x + w * 0.43, y, -w * 0.28, h * 0.67, [
        [0, '#39160436'], [0.28, '#3617042e'], [0.33, '#ffefbd34'], [0.74, '#ffc97815'],
        [0.82, '#28180c36'], [1, '#28180c30'],
      ]))
      break
    case 'neon':
      wash(radial(ctx, x, y + h * 0.24, w * 0.8, [[0, '#63eaff70'], [1, '#4d56ed00']]))
      wash(radial(ctx, x + w, y + h * 0.77, w * 0.78, [[0, '#ff468579'], [1, '#c229fe00']]))
      break
    case 'blinds': {
      const paint = ctx.createLinearGradient(x, y, x + w * 0.33, y + h)
      for (let i = 0; i < 10; i++) {
        paint.addColorStop(i / 10, '#100b2126')
        paint.addColorStop((i + 0.14) / 10, '#fff3ce12')
        paint.addColorStop((i + 0.56) / 10, '#fff3ce12')
        paint.addColorStop((i + 0.68) / 10, '#100b2126')
      }
      wash(paint)
      break
    }
  }
  ctx.restore()
}
