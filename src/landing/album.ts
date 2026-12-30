import { motion, reduced } from './motion.ts'

const settings = { depth: .23, stretch: .68, speed: 11 }
const wrap = (number: number, count: number) => (number % count + count) % count
const clamp = (x: number, min: number, max: number) => Math.min(Math.max(x,min),max)
const mix = (a: number,b: number,t: number) => a+(b-a)*t
type State = { width: number; current: number; goal: number; moving: boolean }
type Drag = { start:number; x:number; time:number; origin:number; velocity:number }

// Les deux images qui partagent une arête reçoivent exactement les mêmes
// coordonnées et la même hauteur à cet endroit, y compris au milieu d’un geste.
function edge(x: number, fold: number) {
  const d = Math.max(0, Math.abs(x)-.5)
  if (!d) return { x, h: 1 }
  const distance = .5+d*settings.stretch*fold
  const light = (1-Math.cos(d*Math.PI))/2
  const depth = light + (1-light)*Math.min(d*.1,.32)
  return { x: Math.sign(x)*distance, h: 1-settings.depth*depth }
}

function project(sheet: HTMLElement, offset: number, width: number, fold: number) {
  const a = edge(offset-.5,fold)
  const b = edge(offset+.5,fold)
  const ratio = a.h/b.h
  const span = (b.x*ratio-a.x) + .65/width
  const x = a.x*width-.32
  const z = (ratio-1)/width
  sheet.style.transform = `matrix3d(${span},0,0,${z},0,${a.h},0,0,0,0,1,0,${x},0,0,1)`
  sheet.style.setProperty('--left', String((1-a.h)*.92))
  sheet.style.setProperty('--right', String((1-b.h)*.92))
}

function duplicate(el: HTMLElement) {
  const pictures = Array.from(el.querySelectorAll<HTMLElement>('.sheet'))
  // Un second tour empêche qu’une feuille change de côté tant qu’elle est visible.
  const extra = pictures.map(original => {
    const copy = original.cloneNode(true) as HTMLElement
    copy.setAttribute('aria-hidden','true')
    el.append(copy)
    return copy
  })
  const pages = [...pictures,...extra]
  return { pictures, pages, extra }
}

function projectAll(pages: HTMLElement[],state: State,fold: number) {
  pages.forEach((sheet,i) => {
    const d = wrap(i-state.current+pages.length/2,pages.length)-pages.length/2
    sheet.hidden = Math.abs(d)>3.45
    sheet.setAttribute('aria-hidden',String(Math.abs(d)>.5))
    if (!sheet.hidden) project(sheet,d,state.width,fold)
  })
}

function updateCaption(output: HTMLElement,pictures: HTMLElement[],index: number) {
  const active = wrap(index,pictures.length)
  output.firstElementChild!.textContent = String(active+1)
  output.lastElementChild!.textContent = ' · '+pictures[active].dataset.name
  const gallery = document.querySelector<HTMLAnchorElement>('.edit-gallery')
  if (gallery) {
    const url = new URL(gallery.href)
    url.searchParams.set('slide', String(active))
    gallery.href = url.href
  }
}


export function album() {
  const el = document.getElementById('album')!
  const {pictures,pages} = duplicate(el)
  const output = document.querySelector<HTMLElement>('.browse output')!
  const state = { width: pictures[0].offsetWidth, current: 0, goal: 0, moving: false }
  let fold = reduced.matches ? 1 : .16
  el.dataset.ready = 'true'
  const refresh = motion(el, dt => {
    const k = state.moving ? 24 : settings.speed
    state.current = reduced.matches ? state.goal : mix(state.current,state.goal,1-Math.exp(-dt*k))
    fold = reduced.matches ? 1 : mix(fold,1,1-Math.exp(-dt*5.8))
    if (Math.abs(state.current-state.goal)<.00015) state.current = state.goal
    if (1-fold<.00015) fold = 1
    projectAll(pages,state,fold)
    return state.current!==state.goal || fold!==1
  })
  new ResizeObserver(() => {
    state.width = parseFloat(getComputedStyle(pictures[0]).width)
    refresh()
  }).observe(el)
  function select(index: number) {
    state.goal = Math.round(index)
    updateCaption(output,pictures,state.goal)
    refresh()
  }
  bindGestures(el, state, select, refresh, pictures.length)
}

function bindGestures(el: HTMLElement, state: State, select: (goal: number) => void, refresh: () => void, count: number) {
  let drag: Drag | null = null
  function start(event: PointerEvent) {
    if (!event.isPrimary || event.button!==0) return
    state.moving = true
    el.setPointerCapture(event.pointerId)
    drag = { start: event.clientX, x: event.clientX, time: event.timeStamp, origin: state.current, velocity: 0 }
  }
  function slide(event: PointerEvent) {
    if (!drag || !el.hasPointerCapture(event.pointerId)) return
    const elapsed = Math.max(event.timeStamp-drag.time,1)
    const speed = (drag.x-event.clientX)/elapsed
    drag.velocity = mix(drag.velocity,speed,.6)
    drag.time = event.timeStamp
    drag.x = event.clientX
    state.goal = drag.origin+(drag.start-drag.x)/(state.width*.79)
    refresh()
  }
  function release(event: PointerEvent) {
    if (!drag || !event.isPrimary) return
    const tap = Math.abs(event.clientX-drag.start)<6
    const offset = (event.clientX-el.getBoundingClientRect().left-el.offsetWidth/2)/state.width
    const hint = event.timeStamp-drag.time>90 ? 0 : clamp(drag.velocity*160/state.width,-.73,.73)
    drag = null
    state.moving = false
    if (tap && event.type==='pointerup') {
      const step = Math.abs(offset)<.5 ? 1 : Math.ceil((Math.abs(offset)-.5)/settings.stretch)*Math.sign(offset)
      select(Math.round(state.goal)+step)
    } else select(state.goal+(event.type==='pointerup' ? hint : 0))
  }
  function keyboard(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const keys: Record<string,number> = { ArrowRight: state.goal+1, ArrowLeft: state.goal-1, Home: 0, End: count-1 }
    if (!Object.hasOwn(keys,event.key)) return
    event.preventDefault()
    select(keys[event.key])
  }
  el.addEventListener('pointerdown',start)
  el.addEventListener('pointermove',slide)
  el.addEventListener('pointerup',release)
  el.addEventListener('pointercancel',release)
  el.addEventListener('keydown',keyboard)
  for (const button of document.querySelectorAll<HTMLElement>('[data-step]')) {
    button.addEventListener('click',()=>select(state.goal+Number(button.dataset.step)))
  }
}
