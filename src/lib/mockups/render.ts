import type { IslandSide, Mockup, Settings } from '../../types.ts'
import type { WindowBox } from '../render.ts'
import type { ScreenRect } from '../screen.ts'
import { MODELS, aperture, isHandheld, isPaper, isPhone, mockupUnit } from './geometry.ts'
import { display, laptop, notch } from './computers.ts'
import { camera, phoneBody } from './phones.ts'
import { gallery, folds, poster } from './posters.ts'
import { light } from './light.ts'
import { project, DEPTH } from './projection.ts'
import { paper, paperLight } from './print.ts'
import { finishFor, linear, METALS, type Context } from './materials.ts'

/** Le boîtier se dessine debout, même en paysage. La dalle et les calques
 *  restent dans le repère de la fenêtre, sans rotation supplémentaire. */
function upright(ctx: Context, box: WindowBox, k: number, turn: number) {
  if (turn === 0) ctx.translate(box.x, box.y)
  else {
    ctx.translate(box.x + (turn > 0 ? box.width : 0), box.y + (turn < 0 ? box.height : 0))
    ctx.rotate(turn * Math.PI / 2)
  }
  ctx.scale(k, k)
}

function rotation(frame: Mockup, box: WindowBox, side: IslandSide) {
  if (!isHandheld(frame) || box.width <= box.height) return 0
  return side === 'right' ? 1 : -1
}

function glass(ctx: Context, screen: ScreenRect) {
  const { x, y, width, height } = screen
  ctx.fillStyle = linear(ctx, x, y, width * 0.83, height * 0.48, [
    [0, '#ffffff17'], [0.4, '#ffffff03'], [0.401, '#ffffff00'], [1, '#ffffff00'],
  ])
  ctx.fillRect(x, y, width, height)
}

/** L'épaisseur se projette dans le repère du boîtier. En paysage, son
 *  décalage sur le petit côté se lit sur l'autre axe. */
function shell(ctx: Context, frame: Mockup, box: WindowBox, settings: Settings, h: number, k: number, turn: number) {
  const m = METALS[finishFor(frame, settings.finish)]
  const shade = settings.shadow
  const depth = project({ rotateX: 0, rotateZ: 0, ...box.pose, rotateY: box.rotateY })
  const dx = (turn ? turn * depth.dy : depth.dx) * DEPTH[frame]
  const dy = (turn ? -turn * depth.dx : depth.dy) * DEPTH[frame]
  if (frame === 'macbook-pro') laptop(ctx, h, m, k, shade, dx, dy, box.pose?.opening)
  else if (frame === 'studio') display(ctx, h, m, k, shade, dx, dy)
  else if (frame === 'print') paper(ctx, h, k, shade)
  else if (frame === 'poster') poster(ctx, h, k, shade)
  else if (frame === 'gallery') gallery(ctx, h, m, k, shade, dx, dy)
  else phoneBody(ctx, frame, h, m, k, shade, dx, dy)
}

/** Appelée par renderFrame. La silhouette porte l'ombre, la découpe de
 *  l'écran reçoit la capture et ses floutages, puis viennent les optiques. */
export function renderMockup(
  ctx: Context, box: WindowBox, frame: Mockup, settings: Settings, content: () => void,
) {
  const screen = aperture(frame, box)
  const k = mockupUnit(frame, box)
  const turn = rotation(frame, box, settings.islandSide)
  const h = (turn ? box.width : box.height) / k
  ctx.save()
  upright(ctx, box, k, turn)
  shell(ctx, frame, box, settings, h, k, turn)
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  const r = MODELS[frame].radius * k
  ctx.roundRect(screen.x, screen.y, screen.width, screen.height, frame === 'macbook-pro' ? [r, r, 0, 0] : r)
  ctx.clip()
  ctx.save()
  content()
  ctx.restore()
  if (!isPaper(frame)) {
    glass(ctx, screen)
    light(ctx, screen, settings)
  }
  ctx.restore()

  ctx.save()
  upright(ctx, box, k, turn)
  if (frame === 'print') paperLight(ctx, h, k, settings.shadow)
  else if (frame === 'poster') folds(ctx, h)
  else if (frame === 'macbook-pro') notch(ctx)
  else if (isPhone(frame)) camera(ctx, frame)
  ctx.restore()
  if (isPaper(frame)) {
    if (frame === 'gallery') glass(ctx, box)
    light(ctx, frame === 'print' ? { x: box.x + 18 * k, y: box.y + 83 * k,
      width: 964 * k, height: box.height - 103 * k } : box, settings)
  }
}
