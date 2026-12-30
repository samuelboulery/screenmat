import { clamp, motion, reduced } from './motion.ts'

function revealDetail(section: HTMLElement) {
  const crop = section.querySelector<HTMLElement>('.detail')!
  const subject = section.querySelector<HTMLElement>('.lens')!
  const original = section.querySelector<HTMLElement>('.unmarked')!
  let editing = false
  let current: number | null = null

  // Les deux états sortent du même moteur. Le recul garde l’adresse au
  // même endroit dans l’image, même quand les proportions de la page changent.
  const wake = motion(crop, dt => {
    const distance = Math.min(innerHeight * .74, innerHeight * .45 + crop.offsetHeight * .4)
    const raw = clamp((innerHeight - crop.getBoundingClientRect().top) / distance)
    const progress = editing || reduced.matches ? 1 : raw*raw*(3-2*raw)
    if (current === null || reduced.matches) current = progress
    current += (progress-current) * (1-Math.exp(-dt*14))
    if (Math.abs(current-progress)<.0005) current=progress
    const focus = 1-current
    subject.style.transform = focus ? 'scale('+(1+focus*1.72)+')' : ''
    original.style.opacity = editing || reduced.matches ? '0' : String(clamp((.69-current)/.24))
    return current !== progress
  }, true)
  const start = () => { editing=true; wake() }
  section.addEventListener('focusin', start)
  section.addEventListener('pointerdown', start)
}

function spread() {
  const signature = document.querySelector<HTMLElement>('.signature')!
  let opened = 0
  motion(signature, dt => {
    const top = signature.getBoundingClientRect().top
    const target = reduced.matches ? 1 : clamp((innerHeight-top)/(innerHeight*.34))
    opened = reduced.matches ? 1 : opened + (target-opened)*(1-Math.exp(-dt*11))
    if (Math.abs(opened-target) < .001) opened = target
    signature.querySelectorAll('b').forEach((sheet, i) => {
      sheet.style.transform = 'rotate(' + ((i-2)*opened*19) + 'deg)'
    })
    return opened !== target
  }, true)
}

export function chapters() {
  const section = document.querySelector<HTMLElement>('#edition')!
  revealDetail(section)
  spread()
  // L’illustration statique reste visible pendant le chargement du moteur.
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    try {
      const { mount } = await import('./notes.ts')
      await mount(section)
    } catch (error) {
      console.warn('Le tirage fixe reste visible.', error)
    }
  }, {rootMargin:'540px'})
  observer.observe(section)
  if (reduced.matches) return
  const show = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      show.unobserve(target)
      if (reduced.matches) continue
      const offset = [...target.parentElement!.children].indexOf(target)
      target.querySelector('img')?.animate([
        {clipPath:'inset(5% 7%)'}, {clipPath:'inset(0)'},
      ], {duration:1050, easing:'cubic-bezier(.44,.07,.07,1)', delay:offset*95, fill:'backwards'})
    }
  }, {threshold:.14})
  document.querySelectorAll('.series a').forEach(frame => show.observe(frame))
}
