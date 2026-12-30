import { m } from '../lib/i18n/index.ts'
import { reduced } from './motion.ts'

const pigments = ['red', 'blue', 'wine', 'ochre']
const imagePath = (name: string) => '/landing/' + name + '.webp'
const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!

// Les coordonnées des pastilles sont celles du pixel le plus proche de chaque
// moyenne de teinte, relevées sur l’original à la préparation des tirages.
function sample(swatch: HTMLButtonElement, caption: HTMLElement, label: string) {
  const pointer = find('.sample')
  const enter = () => {
    pointer.style.setProperty('--x', Number(swatch.dataset.x) * 100 + '%')
    pointer.style.setProperty('--y', Number(swatch.dataset.y) * 100 + '%')
    pointer.style.setProperty('--tint', swatch.style.getPropertyValue('--color'))
    pointer.classList.add('active')
    caption.textContent = swatch.getAttribute('aria-label')
  }
  const leave = () => {
    pointer.classList.remove('active')
    caption.textContent = label
  }
  swatch.addEventListener('pointerenter', enter)
  swatch.addEventListener('pointerleave', leave)
  swatch.addEventListener('focus', () => { if (swatch.matches(':focus-visible')) enter() })
  swatch.addEventListener('blur', leave)
}

function develop(el: HTMLElement, swatches: HTMLButtonElement[]) {
  if (reduced.matches) return
  const guides = find('.guides')
  const config = {duration:1050, easing:'cubic-bezier(.44,.07,.07,1)'}
  const reveal = find('.proof').animate([
    {clipPath:'inset(18.25% 10.3% 14.4%)'},
    {clipPath:'inset(0)'},
  ],config)
  const expand = guides.animate([
    {transform:'translateY(1.95%) scale(.834,.723)'},
    {transform:getComputedStyle(guides).transform},
  ],config)
  const {x, y, width, height} = find('.source').getBoundingClientRect()
  const pieces = swatches.map((swatch, index) => {
    const box = swatch.getBoundingClientRect()
    const dx = x + width * Number(swatch.dataset.x) - (box.x + box.width/2)
    const dy = y + height * Number(swatch.dataset.y) - (box.y + box.height/2)
    return swatch.animate([
      {transform:'translate('+dx+'px,'+dy+'px) scale(.25)', opacity:0},
      {opacity:.92, offset:.32},
      {transform:getComputedStyle(swatch).transform, opacity:1},
    ], {duration:890, delay:index*87, easing:config.easing, fill:'backwards'})
  })
  const cancel = () => [reveal, expand, ...pieces].forEach(piece => piece.cancel())
  el.addEventListener('click', cancel, {once:true, capture:true})
  reduced.addEventListener('change', cancel, {once:true})
}

function replacePrint(previous: HTMLImageElement, image: HTMLImageElement) {
  previous.classList.remove('current')
  image.classList.add('current')
  const proof = find('.proof')
  proof.replaceChildren(previous, image)
  if (reduced.matches) previous.remove()
  else {
    const reveal = image.animate([
      {clipPath:'ellipse(0% 5% at 0% 48%)'},
      {clipPath:'ellipse(145% 102% at 0% 48%)'},
    ], {duration:810, easing:'cubic-bezier(.4,.1,.07,1)'})
    reveal.onfinish = () => previous.remove()
  }
}

function palette(swatches: HTMLButtonElement[], show: (original: boolean) => void) {
  const caption = find('.palette > span')
  const label = caption.textContent ?? ''
  const demo = find<HTMLAnchorElement>('[data-demo]')
  let request = 0
  for (const swatch of swatches) {
    sample(swatch, caption, label)
    swatch.addEventListener('click', async () => {
      const current = ++request
      const name = swatch.dataset.color!
      const image = new Image(1600, 1143)
      image.src = imagePath(name)
      try {
        await image.decode()
      } catch (error) {
        console.warn('Tirage indisponible', error)
        caption.textContent = m.landing.unavailable
        return
      }
      if (current !== request) return
      const previous = find<HTMLImageElement>('.proof .current')
      if (previous.src !== image.src) {
        image.alt = previous.alt
        replacePrint(previous, image)
        swatches.forEach(item => item.setAttribute('aria-pressed', String(item === swatch)))
        demo.search = '?demo=1&pigment=' + pigments.indexOf(name)
      }
      show(false)
    })
  }
}

export function print() {
  const el = find('.exhibit')
  const compare = find<HTMLButtonElement>('.compare')
  const label = find('.compare .label')
  const originalLabel = label.textContent
  const download = find<HTMLAnchorElement>('.download')
  const swatches = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-color]'))
  const show = (original: boolean) => {
    el.classList.toggle('bare', original)
    label.textContent = original ? m.landing.compare : originalLabel
    download.href = original ? imagePath('source') : find<HTMLImageElement>('.current').src
  }
  compare.addEventListener('click', () => show(!el.classList.contains('bare')))
  find('.palette').hidden = compare.hidden = false
  palette(swatches, show)
  develop(el, swatches)
}
