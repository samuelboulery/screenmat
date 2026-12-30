import { BASE_WIDTH, renderScene, type Geometry } from '../lib/render.ts'
import type { Scene } from '../types.ts'
import { createFan } from './marks.ts'
import { motion, reduced, clamp } from './motion.ts'
import { ease } from './paper.ts'

const duration = 1.55

/** Le tirage n’est calculé qu’une fois. Pendant l’ouverture, une copie de
 * sa fenêtre garde l’image fixe devant les feuilles. Même un rejeu après
 * floutage ne remonte jamais à l’original non masqué. */
function foreground(canvas: HTMLCanvasElement, geometry: Geometry) {
  const copy = document.createElement('canvas')
  copy.setAttribute('aria-hidden', 'true')
  copy.width = canvas.width
  copy.height = canvas.height
  const pen = copy.getContext('2d')
  if (!pen) throw new Error('Canvas 2D is unavailable')
  const box = geometry.window
  pen.beginPath()
  pen.roundRect(box.x, box.y, box.width, box.height, geometry.radius)
  pen.clip()
  pen.drawImage(canvas, 0, 0)
  canvas.after(copy)
  return copy
}

function openPrint(canvas: HTMLCanvasElement, host: HTMLElement, scene: Scene, geometry: Geometry) {
  const copy = foreground(canvas, geometry)
  const fan = createFan(host, scene.palette, geometry)
  function draw(time: number) {
    fan(time)
    const ink = ease((time - .55) / .45)
    canvas.style.opacity = String(ink)
    copy.style.opacity = String(1 - ease((time - .88) / .12))
    host.style.opacity = String(1 - ease((time - .82) / .18))
  }
  function finish() {
    canvas.style.removeProperty('opacity')
    host.style.removeProperty('opacity')
    host.replaceChildren()
    copy.remove()
  }
  draw(0)
  return { draw, finish }
}

/** Le premier déploiement suit la lecture. Un saut d’ancre, un dépôt
 * ou une relecture déclenchent le même geste sans exiger de défiler. */
export function createStage(frame: HTMLElement) {
  const canvas = frame.querySelector('canvas')!
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is unavailable')
  const host = frame.querySelector<HTMLElement>('[data-hero-marks]')!
  let active: ReturnType<typeof openPrint> | undefined
  let elapsed = 0
  let follow = false

  const stop = () => {
    active?.finish()
    active = undefined
  }
  const wake = motion(frame, dt => {
    if (!active) return false
    if (follow) {
      // Dès que le premier tiers est à l’écran, on laisse les feuilles
      // finir leur course, même si la lecture marque une pause.
      const { top, height } = frame.getBoundingClientRect()
      const visible = clamp((innerHeight - top) / Math.min(height, innerHeight))
      const target = clamp((visible - .08) / .6)
      const distance = target - elapsed
      elapsed += Math.min(dt / duration, distance * (1 - Math.exp(-dt * 10)))
      if (visible >= .34) follow = false
      else if (Math.abs(distance) < .001 && !reduced.matches) return false
    } else elapsed += dt / duration
    if (elapsed >= 1 || reduced.matches) {
      stop()
      return false
    }
    active.draw(elapsed)
    return true
  }, true)

  function render(scene: Scene, mode: 'entry' | 'replay' | 'edit') {
    stop()
    const width = Math.min(BASE_WIDTH, Math.round(frame.clientWidth * Math.min(devicePixelRatio, 2)))
    const geometry = renderScene(context!, scene, width / BASE_WIDTH)
    frame.querySelector('img')?.remove()
    if (reduced.matches || mode === 'edit') return
    follow = mode === 'entry'
    elapsed = 0
    active = openPrint(canvas, host, scene, geometry)
    wake()
  }
  return render
}
