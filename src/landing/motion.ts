export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** Une boucle par mouvement, à l’arrêt hors champ et dès que le geste a fini.
 * Le pas est borné pour les onglets qui reviennent de veille. */
export function motion(element: Element, tick: (dt: number) => boolean, scroll = false) {
  let visible = false
  let frame = 0
  let last = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = last = 0
  }
  const step = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60
    last = now
    if (tick(dt)) frame = requestAnimationFrame(step)
    else stop()
  }
  function wake() {
    if (reduced.matches) {
      stop()
      tick(0)
    } else if (document.hidden || !visible) stop()
    else if (!frame) frame = requestAnimationFrame(step)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  }).observe(element)
  document.addEventListener('visibilitychange', wake)
  reduced.addEventListener('change', wake)
  if (scroll) {
    addEventListener('scroll', () => { if (!reduced.matches) wake() }, {passive: true})
    addEventListener('resize', wake)
  }
  tick(0)
  return wake
}
