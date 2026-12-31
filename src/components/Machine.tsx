import { useState } from 'react'
import Menu from './Menu.tsx'
import { CopyIcon, DevDocsIcon, ExportIcon, NewTabIcon } from './icons.tsx'
import { buttonClass } from './ui.tsx'
import { createStyle, exportStyle } from '../lib/styles.ts'
import { m } from '../lib/i18n/index.ts'
import { studioSlots } from '../lib/mockups/slots.ts'
import { fillsCanvas, isMultiStage, isPhoto, isWallpaper, STUDIO_DEVICES } from '../lib/wallpapers.ts'
import type { Scene } from '../types.ts'

type Props = {scene: Scene | null; scale: number}

function Recipe({scene, scale}: Props) {
  const [mode, select] = useState<'cli'|'mcp'>('cli')
  const [status, report] = useState<'done'|'error'|null>(null)
  const t = m.editor
  if (!scene) return null
  const { frame, background } = scene.settings
  const unsupported = background === 'image' || (isWallpaper(background) && !isPhoto(background))
  if (unsupported && !fillsCanvas(scene.settings, scene.composition.layout)) return <p>{t.fallback}</p>
  const slots = isMultiStage(frame) ? studioSlots(scene.shots, frame, scene.composition.screens) : []
  const shots = isMultiStage(frame)
    ? STUDIO_DEVICES[frame].map((device, i) => ({ input: device + '.png', pan: slots[i]?.pan }))
    : [{ input: 'capture.png' }]
  const images = shots.map(shot => shot.input).join(' ')
  const value = mode === 'cli'
    ? `pnpm dlx screenmat ${images} --style ./empreinte.screenmat.json --scale ${scale}`
    : JSON.stringify({ shots, style: 'empreinte', scale }, null, 2)
  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(value)
      report('done')
    } catch (error) {
      console.warn('Copie impossible', error)
      report('error')
    }
  }
  return <section className="recipe">
    <h2>{t.useStyle}</h2>
    <p>{t.styleNote}</p>
    <div className="methods">
      {(['cli','mcp'] as const).map(key =>
        <button type="button" key={key} aria-pressed={key === mode}
          onClick={() => {select(key); report(null)}}>{key.toUpperCase()}</button>)}
    </div>
    <p>{isMultiStage(frame) ? t.studio[mode] : t[mode]}</p>
    {/* Un clic dans le code doit laisser le focus dans le menu pendant la sélection. */}
    <pre tabIndex={0}><code>{value}</code></pre>
    <div className="recipe-actions">
      <button type="button" onClick={() => exportStyle(createStyle('Empreinte', scene.settings))}>
        <ExportIcon />{t.getStyle}
      </button>
      <button type="button" onClick={copySnippet} aria-live="polite">
        <CopyIcon />{status === 'done' ? m.workspace.exportMenu.copied : t.code}
      </button>
    </div>
    {status === 'error' && <p role="alert">{t.copyError}</p>}
  </section>
}

export default function Machine(props: Props) {
  const t = m.editor
  return <Menu trigger={<><DevDocsIcon /><span>{t.dev}</span></>}
    label={t.dev} triggerClassName={buttonClass('ghost','dev-trigger')} className="developer-menu">
    {close => <>
      <Recipe {...props}/>
      <h2>{t.guides}</h2>
      <a href="/docs/" target="_blank" rel="noopener" onClick={close}
        aria-label={m.core.topBar.docs + ' · ' + t.newTab}>{m.core.topBar.docs}<NewTabIcon aria-hidden /></a>
      {Object.entries({cli:t.command, mcp:t.server, api:t.api, scene:t.spec}).map(([page, label]) =>
        <a key={page} href={'/docs/' + page + '/'} target="_blank" rel="noopener" onClick={close}
          aria-label={label + ' · ' + t.newTab}>{label}<NewTabIcon aria-hidden /></a>)}
    </>}
  </Menu>
}
