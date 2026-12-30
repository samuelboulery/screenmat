import { m } from '../lib/i18n/index.ts'
import { BASE_WIDTH, renderScene } from '../lib/render.ts'
import { loadTextFonts } from '../lib/text.ts'
import { example, annotate, captionKey } from '../lib/examples.ts'

export async function mount(section: HTMLElement) {
  const canvas = section.querySelector('canvas')
  const context = canvas?.getContext('2d')
  const controls = section.querySelector('fieldset')
  const caption = section.querySelector<HTMLInputElement>('#legend')
  const link = section.querySelector<HTMLAnchorElement>('.edit-notes')
  const frame = section.querySelector<HTMLElement>('.detail')
  if (!canvas || !context || !controls || !caption || !link || !frame) return

  const [{shots: [shot], settings, composition}] = await Promise.all([example('notes'), loadTextFonts()])
  const initial = caption.defaultValue
  const checks = Array.from(controls.querySelectorAll<HTMLInputElement>('[data-layer]'))
  // Mesurer le cadre fixe, sans le zoom qui anime sa lentille.
  const width = () => Math.min(BASE_WIDTH, Math.floor(frame.getBoundingClientRect().width * 2))
  const update = () => {
    const hidden = checks.filter(input => !input.checked).map(input => input.dataset.layer).join('')
      + (caption.value.trim() ? '' : '3')
    const layers = annotate(shot.layers, hidden, caption.value)
    renderScene(context, { shots: [{...shot, layers}], settings, composition, palette: shot.palette }, width()/BASE_WIDTH)
    const active = layers.filter(layer => !layer.hidden).map(layer => layer.text || layer.name)
    canvas.setAttribute('aria-label', [m.landing.plate, ...active].join(' · '))
    const url = new URL(link.href)
    url.searchParams.delete('caption')
    if (hidden) url.searchParams.set('hide', hidden)
    else url.searchParams.delete('hide')
    link.href = url.href
  }
  update()
  controls.hidden = canvas.hidden = false
  section.querySelector('.lens img')?.setAttribute('hidden','')
  controls.addEventListener('input', update)
  new ResizeObserver(() => {
    if (width() && width() !== canvas.width) update()
  }).observe(frame)
  // La légende n’entre jamais dans le lien, même lors d’un partage de l’URL.
  link.addEventListener('click', () => {
    if (!caption.value.trim() || caption.value === initial) return
    try {
      sessionStorage.setItem(captionKey, caption.value)
      const url = new URL(link.href)
      url.searchParams.set('caption','1')
      link.href = url.href
    } catch (error) {
      console.warn('La légende ne sera pas reprise.', error)
    }
  })
}
