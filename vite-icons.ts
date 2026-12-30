import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  TOOL_ICON, UndoIcon, BackIcon, NextIcon, ForwardIcon, ExportIcon, ExpandedIcon, LinkIcon, ReplayIcon, ThemeIcon, EditIcon,
} from './src/components/icons.tsx'

// Les pages statiques utilisent le même Lucide que l’éditeur. Seul le SVG
// sort de Vite, sans charger React ni un jeu d’icônes dans le navigateur.
const icons = {
  previous: BackIcon, next: NextIcon, top: ForwardIcon, download: ExportIcon,
  expand: ExpandedIcon, link: LinkIcon, replay: ReplayIcon, edit: EditIcon,
  text: TOOL_ICON.TXT, arrow: TOOL_ICON.ARR, box: TOOL_ICON.BOX, blur: TOOL_ICON.RDC, undo: UndoIcon,
  moon: ThemeIcon.light, sun: ThemeIcon.dark,
}

export function withIcons(html: string): string {
  return html.replace(/<i data-icon="([a-z]+)"><\/i>/g, (_, name: string) => {
    if (!Object.hasOwn(icons, name)) throw new Error('Unknown icon: ' + name)
    return renderToStaticMarkup(createElement(icons[name as keyof typeof icons], {
      'aria-hidden': true, focusable: false, size: 17, strokeWidth: 1.5,
    }))
  })
}
