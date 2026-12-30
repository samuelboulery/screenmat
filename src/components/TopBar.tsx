import type { ReactNode } from 'react'
import { LocalIcon, ShortcutsIcon, ThemeIcon } from './icons.tsx'
import { useLang } from '../hooks/useLang.ts'
import { useTheme } from '../hooks/useTheme.ts'
import { m } from '../lib/i18n/index.ts'
import { Badge, IconButton } from './ui.tsx'
import Machine from './Machine.tsx'
import type { Scene } from '../types.ts'

type TopBarProps = {
  actions: ReactNode
  scene: Scene | null
  scale: number
  onHelp: () => void
}

export default function TopBar({ actions, scene, scale, onHelp }: TopBarProps) {
  const { lang } = useLang()
  const t = m.editor
  const destination = scene ? t.landing + ' · ' + t.newTab : t.landing
  return (
    <header className="mast">
      <a className="wordmark" href={lang === 'fr' ? '/fr/' : '/'}
        target={scene ? '_blank' : undefined} rel="noopener"
        title={destination} aria-label={t.brand + ' · ' + destination}>
        <img src="/brand/plein.svg" alt="" width="27" height="27" />{t.brand}
      </a>
      <Badge>
        <span className="flex items-center gap-1">
          <LocalIcon className="size-3" /> {m.core.topBar.local}
        </span>
      </Badge>
      <div className="controls">
        <LangToggle />
        <ThemeToggle />
        <IconButton icon={ShortcutsIcon} label={m.core.topBar.shortcuts} shortcut="?" onClick={onHelp} />
        <Machine scene={scene} scale={scale} />
        {actions}
      </div>
    </header>
  )
}

/** Clair ou sombre, pour le chrome seulement : l'export ne change pas. */
function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const Icon = ThemeIcon[theme]
  const label = theme === 'dark' ? m.core.topBar.toLight : m.core.topBar.toDark
  return <IconButton icon={Icon} label={label} onClick={toggle} />
}

/** La langue courante, écrite : une langue se lit, elle ne se dessine pas. Le
 *  nom accessible est dans la langue d'arrivée, et le dit (`lang`). */
function LangToggle() {
  const { lang, toggle } = useLang()
  const label = m.core.topBar.switchLang
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      lang={lang === 'fr' ? 'en' : 'fr'}
      onClick={toggle}
      className="language flex size-8 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-medium text-ink-soft transition-colors duration-140 hover:bg-ink/[.04] hover:text-ink"
    >
      {lang.toUpperCase()}
    </button>
  )
}
