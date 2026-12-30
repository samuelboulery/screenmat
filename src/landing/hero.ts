import { m } from '../lib/i18n/index.ts'
import { loadImage, pickImage } from '../lib/image.ts'
import { MAC, keyLabel } from '../lib/keys.ts'
import { extractPalette } from '../lib/palette.ts'
import { putHandoff } from '../lib/store.ts'
import type { Annotation, Palette } from '../types.ts'
import { loadTextFonts } from '../lib/text.ts'
import { HERO_KEYS, heroLayer, heroScene, type HeroKey } from './scene.ts'
import { createStage } from './stage.ts'

type Source = { image: HTMLImageElement; palette: Palette; blob: Blob; name: string; demo: boolean }
type Preview = Source & { layers: Annotation[] }

function mountTools(root: HTMLElement, frame: HTMLElement, keys: HTMLElement) {
  const render = createStage(frame)
  const hint = root.querySelector<HTMLElement>('[data-hero-hint]')!
  const initial = hint.textContent
  const proceed = root.querySelector<HTMLButtonElement>('[data-hero-continue]')!
  const back = keys.querySelector<HTMLButtonElement>('[data-undo]')!
  const canvas = frame.querySelector('canvas')!
  const description = canvas.getAttribute('aria-label')!
  let preview: Preview | null = null
  const say = (text: string) => { hint.textContent = text }

  function show(next: Preview, mode: Parameters<typeof render>[1]) {
    const { image, name, demo, palette, layers } = next
    render(heroScene(image, palette, layers), mode)
    preview = next
    const active = document.activeElement
    if (!layers.length && (active === back || (demo && active === proceed))) frame.focus({ preventScroll: true })
    back.disabled = layers.length === 0
    proceed.hidden = demo && layers.length === 0
    canvas.setAttribute('aria-label', [demo ? description : name, ...layers.map(layer => layer.name)].join(' · '))
  }
  function load(source: Source) {
    show({ ...source, layers: [] }, source.demo ? 'entry' : 'replay')
    keys.dataset.ready = 'true'
    for (const button of keys.querySelectorAll<HTMLButtonElement>('[data-key],[data-replay]')) {
      button.disabled = false
      button.title = button.dataset.key
        ? button.querySelector('span')!.textContent + ' (' + button.dataset.key.toUpperCase() + ')'
        : button.getAttribute('aria-label')!
    }
    say(source.demo ? initial : m.landing.yours)
  }

  const source = () => preview
  const replay = () => { if (preview) show(preview, 'replay') }
  const edit = (next: Preview) => show(next, 'edit')
  const redraw = () => { if (preview) edit(preview) }
  return { load, proceed, source, say, replay, edit, redraw }
}

function edits(tools: ReturnType<typeof mountTools>) {
  const press = (key: HeroKey) => {
    const current = tools.source()
    if (!current) return
    const { image, layers, demo } = current
    const layer = heroLayer(key, layers, image.naturalHeight / image.naturalWidth, demo)
    tools.edit({ ...current, layers: [...layers, layer] })
    const touch = matchMedia('(pointer: coarse)').matches
    tools.say(keyLabel(m.landing.added(layer.name, key === 'b', touch), MAC))
  }
  const undo = () => {
    const current = tools.source()
    if (!current?.layers.length) return
    tools.edit({ ...current, layers: current.layers.slice(0, -1) })
    tools.say(m.landing.undone)
  }
  return { press, undo }
}

/** Le dernier collage gagne. Si le premier fichier est illisible, l’iris
 * reste disponible et le message d’erreur survit à son chargement. */
function sources(tools: ReturnType<typeof mountTools>) {
  let loads = 0
  async function use(file?: File, warning?: string): Promise<void> {
    const me = ++loads
    tools.proceed.disabled = true
    try {
      const blob = file ?? await loadIris()
      if (me !== loads) return
      const image = await loadImage(blob)
      if (me !== loads) {
        URL.revokeObjectURL(image.src)
        return
      }
      const previous = tools.source()
      const name = file ? file.name || 'pasted.png' : 'Iris.webp'
      tools.load({ image, palette: extractPalette(image), blob, name, demo: !file })
      if (warning) tools.say(warning)
      if (previous) URL.revokeObjectURL(previous.image.src)
    } catch (cause: unknown) {
      if (me !== loads) return
      const message = cause instanceof Error ? cause.message : file ? m.landing.unreadable : m.landing.demoFailed
      tools.say(message)
      if (file && !tools.source()) await use(undefined, message)
    } finally {
      if (me === loads) tools.proceed.disabled = false
    }
  }
  return { use, prepare: () => { if (!loads) void use() } }
}

export function startHero(root: HTMLElement): void {
  const frame = root.querySelector<HTMLElement>('[data-hero-frame]')!
  const keys = root.querySelector<HTMLElement>('[data-hero-keys]')!
  const file = root.querySelector<HTMLInputElement>('input[type=file]')!
  const tools = mountTools(root, frame, keys)
  const images = sources(tools)
  wireInputs({ frame, keys, file, use: images.use, ...tools, ...edits(tools) })
  root.dataset.bound = 'true'
  let width = frame.clientWidth
  new ResizeObserver(() => {
    if (width === frame.clientWidth) return
    width = frame.clientWidth
    tools.redraw()
  }).observe(frame)
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    void loadTextFonts().then(() => {
      if (tools.source()?.layers.some(layer => layer.kind === 'text')) tools.redraw()
    }).catch(error => console.warn('Police de secours pour les légendes', error))
    images.prepare()
  }, { rootMargin: '320px' })
  observer.observe(frame)
}

async function loadIris() {
  const response = await fetch('/landing/iris.webp')
  if (!response.ok) throw new Error(m.landing.demoUnavailable(response.status))
  return response.blob()
}

type Inputs = {
  frame: HTMLElement
  keys: HTMLElement
  file: HTMLInputElement
  proceed: HTMLButtonElement
  press: (key: HeroKey) => void
  undo: () => void
  replay: () => void
  use: (file: File) => Promise<void>
  say: (text: string) => void
  source: () => Preview | null
}

/**
 * Les entrées de la vitrine. Les touches nues ne valent que quand le focus est
 * dans la vitrine (WCAG 2.1.4) — un clic sur le cadre l'y met. ⌘V et le dépôt,
 * eux, valent sur toute la page : c'est le geste qu'on veut encourager.
 */
function wireInputs(inputs: Inputs): void {
  const { frame, keys, file, proceed, press, undo, replay, use, say, source } = inputs
  const show = frame.closest<HTMLElement>('[data-hero]') ?? frame

  frame.addEventListener('pointerdown', () => frame.focus())
  show.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key.toLowerCase()
    if ((HERO_KEYS as readonly string[]).includes(key)) {
      event.preventDefault()
      press(key as HeroKey)
    } else if (key === 'backspace' || key === 'delete') {
      event.preventDefault()
      undo()
    }
  })
  keys.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) =>
    button.addEventListener('click', () => press(button.dataset.key as HeroKey)),
  )
  keys.querySelector('[data-replay]')?.addEventListener('click', replay)
  keys.querySelector('[data-undo]')?.addEventListener('click', undo)
  show.querySelector('[data-pick]')?.addEventListener('click', () => file.click())

  wireFiles(frame, file, use, say)
  proceed.addEventListener('click', () => {
    const current = source()
    if (!current) return
    putHandoff({ blob: current.blob, name: current.name, layers: current.layers })
      .then(() => location.assign('/app/'))
      .catch((cause: unknown) => say(cause instanceof Error ? cause.message : m.landing.handoffFailed))
  })
}

function wireFiles(frame: HTMLElement, file: HTMLInputElement, use: Inputs['use'], say: Inputs['say']) {
  const take = (picked: File | null) => {
    frame.parentElement?.scrollIntoView({ block: 'center', behavior: 'instant' })
    frame.focus({ preventScroll: true })
    if (picked) void use(picked)
    else say(m.landing.noImage)
  }
  file.addEventListener('change', () => {
    take(pickImage(file.files))
    file.value = ''
  })
  addEventListener('paste', (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    const picked = pickImage(event.clipboardData?.items ?? null)
    if (!picked) return
    event.preventDefault()
    take(picked)
  })
  // Seul un dépôt de fichier nous regarde : un lien ou du texte glissé suit son cours.
  const files = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
  addEventListener('dragover', (event) => {
    if (!files(event)) return
    event.preventDefault()
    frame.dataset.drop = ''
  })
  addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) delete frame.dataset.drop
  })
  addEventListener('drop', (event) => {
    if (!files(event)) return
    event.preventDefault()
    delete frame.dataset.drop
    take(pickImage(event.dataTransfer?.items ?? null))
  })
}
