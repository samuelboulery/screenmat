import type { Settings, Stage } from '../../types.ts'
import type { Matrix } from '../frame.ts'
import type { WindowBox } from '../render.ts'
import type { ImageSize } from '../screen.ts'
import { isMultiStage, STUDIO_DEVICES } from '../wallpapers.ts'
import { SHOTS } from './calibration.ts'
import { notch } from './computers.ts'
import { MODELS, NOTCH_CLEARANCE, UNIT } from './geometry.ts'
import { camera } from './phones.ts'
import type { Context } from './materials.ts'

// Un exemple de taille à la résolution de travail, au rapport exact du support.
export function artworkSize(stage: Stage) {
  const { w, h } = SHOTS[stage]
  return { width: Math.round(w * 1000), height: Math.round(h * 1000) }
}

/** Pour une caméra décentrée ou un écran sur charnière, Blender fournit
 *  directement les axes projetés et la position du centre de la surface. */
function plane(stage: Stage, box: WindowBox) {
  const shot = SHOTS[stage]
  return 'others' in shot ? shot.others[(box.slot ?? box.shot) - 1] ?? shot : shot
}

function axes(stage: Stage, box: WindowBox): Matrix {
  const shot = plane(stage, box)
  if ('axes' in shot) return shot.axes
  const { pitch, roll } = shot
  const angle = roll * Math.PI / 180
  const factor = Math.cos(pitch * Math.PI / 180)
  const a = Math.cos(angle), b = -Math.sin(angle) * factor
  const c = Math.sin(angle), d = a * factor
  return [a, b, c, d, 0, 0]
}

/** Le cadrage 4:3 reste droit. Le tirage, ses annotations et le pointeur
 *  subissent la même transformation autour du centre du cadre. */
export function stageMatrix(box: WindowBox, stage: Stage): Matrix {
  const [a, b, c, d, tx, ty] = axes(stage, box)
  const k = box.width / SHOTS[stage].span
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  return [a, b, c, d, x - a * x - c * y + k * tx, y - b * x - d * y + k * ty]
}

export const STAGE_FAMILY = {
  patio: 'trio', canopy: 'trio', signal: 'trio',
  duet: 'duo', tandem: 'duo',
  arcade: 'mac', nocturne: 'mac', console: 'mac',
  rift: 'iphone', prism: 'iphone', podium: 'iphone',
  atelier: 'ipad', steps: 'ipad',
  parvis: 'print', veil: 'print', portico: 'print', folio: 'print', cards: 'print', vinyl: 'print',
} as const satisfies Record<Stage, string>

const DEVICES = { mac: 'macbook-pro', iphone: 'iphone-pro', ipad: 'ipad', print: null } as const

/** Unité du boîtier dans le plan de la vitre. Pour une tablette couchée,
 *  c'est le petit côté qui détermine l'arrondi et la zone sûre. */
function glass(stage: Stage, box: WindowBox, { width, height }: { width: number; height: number }) {
  const device = isMultiStage(stage)
    ? STUDIO_DEVICES[stage][box.slot ?? box.shot]
    : stage === 'console' ? null : DEVICES[STAGE_FAMILY[stage]]
  if (!device) return { device, unit: 0, safe: 0, radius: width * 0.002 }
  const model = MODELS[device]
  const span = device === 'ipad' ? Math.min(width, height) : width
  const unit = span / (UNIT - 2 * model.x)
  const r = model.radius * unit
  if (device === 'macbook-pro') return { device, unit, safe: NOTCH_CLEARANCE * unit, radius: [r, r, 0, 0] }
  return { device, unit, safe: device === 'iphone-pro' ? width * 0.146 : r, radius: r }
}

export function surface(box: WindowBox, stage: Stage) {
  const { w, h, x } = plane(stage, box)
  const k = box.width / SHOTS[stage].span
  return {
    x: box.x + box.width / 2 + (x - w / 2) * k,
    y: box.y + (box.height - h * k) / 2,
    width: w * k,
    height: h * k,
  }
}

export function stageScreen(stage: Stage, box: WindowBox, image: ImageSize, fit: Settings['mockupFit']) {
  const area = surface(box, stage)
  if (fit === 'cover') return area
  const { safe } = glass(stage, box, area)
  const k = Math.min(area.width / image.naturalWidth, (area.height - 2 * safe) / image.naturalHeight)
  const width = k * image.naturalWidth, height = k * image.naturalHeight
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height }
}

/** Le décor inclut la surface vierge. Après cuisson des masques, la même
 *  prise de vue redonne à l'encre son éclairage et au verre ses reflets.
 *  Le clip subsiste quand on revient au repère du décor. */
export function renderStage(ctx: Context, box: WindowBox, stage: Stage, image: HTMLImageElement | undefined,
  content: () => void) {
  if (!image) return
  const area = surface(box, stage)
  const display = STAGE_FAMILY[stage] !== 'print'
  const { device, unit, radius } = glass(stage, box, area)
  const plate = () => {
    ctx.save()
    ctx.resetTransform()
    ctx.drawImage(image, box.x, box.y, box.width, box.height)
    ctx.restore()
  }
  if (!isMultiStage(stage) || box.shot === 0) plate()
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(area.x, area.y, area.width, area.height, radius)
  ctx.clip()
  ctx.fillStyle = display ? '#000000' : '#ffffff'
  ctx.fillRect(area.x, area.y, area.width, area.height)
  content()
  ctx.globalCompositeOperation = display ? 'screen' : 'multiply'
  plate()
  ctx.restore()
  if (device === 'macbook-pro' || device === 'iphone-pro') {
    const model = MODELS[device]
    ctx.save()
    ctx.translate(area.x - model.x * unit, area.y - model.y * unit)
    ctx.scale(unit, unit)
    if (device === 'macbook-pro') notch(ctx)
    else camera(ctx, device)
    ctx.restore()
  }
}
