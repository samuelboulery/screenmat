import './landing.css'
import { print } from './print.ts'
import { album } from './album.ts'
import { chapters } from './chapters.ts'
import { developers } from './developers.ts'
import { m, setLang } from '../lib/i18n/index.ts'
import { MAC, keyLabel } from '../lib/keys.ts'
import { THEME_KEY, resolveTheme, type Theme } from '../lib/theme.ts'
import { PAGE_LANG, wireLang } from './lang.ts'

/* Les gestes du premier écran sont légers. Le moteur de rendu suit la première peinture. */

function stored(): string | null {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch (error) {
    console.warn('[theme] stockage illisible, le thème suit le système', error)
    return null
  }
}

function apply(theme: Theme, button: HTMLButtonElement) {
  document.documentElement.dataset.theme = theme
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#121110' : '#ffffff')
  button.setAttribute('aria-label', theme === 'dark' ? m.landing.toLight : m.landing.toDark)
}

function themeToggle() {
  const button = document.querySelector<HTMLButtonElement>('[data-theme-toggle]')
  if (!button) return
  const system = matchMedia('(prefers-color-scheme: dark)')
  apply(resolveTheme(stored(), system.matches), button)
  system.addEventListener('change', () => apply(resolveTheme(stored(), system.matches), button))
  button.addEventListener('click', () => {
    const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch (error) {
      console.warn('[theme] choix non mémorisé, il vaut pour cette visite', error)
    }
    apply(next, button)
  })
}

// La langue est celle du HTML servi ; ce que la page dit ensuite la suit.
setLang(PAGE_LANG)
wireLang()
themeToggle()
print()
album()
chapters()
developers()

const privacy = document.querySelector<HTMLDetailsElement>('#privacy')
function revealPrivacy() {
  if (privacy && location.hash === '#privacy') privacy.open = true
}
revealPrivacy()
addEventListener('hashchange', revealPrivacy)
document.querySelector('[href="#privacy"]')?.addEventListener('click', () => { if (privacy) privacy.open = true })

// Le HTML est écrit pour un Mac. Ailleurs, ⌘ n'existe pas : les touches citées
// (`data-keys`) se réécrivent pour le clavier de la plateforme.
if (!MAC) {
  for (const item of document.querySelectorAll<HTMLElement>('[data-keys]')) {
    item.textContent = keyLabel(item.textContent ?? '', false)
  }
}

const hero = document.querySelector<HTMLElement>('[data-hero]')
if (hero) {
  // Après la première peinture : la vitrine n'entre pas dans le LCP.
  requestAnimationFrame(() =>
    void import('./hero.ts')
      .then(({ startHero }) => document.fonts.ready.then(() => startHero(hero)))
      .catch((error: unknown) => console.error('[landing] la vitrine n’a pas pu démarrer', error)),
  )
}
