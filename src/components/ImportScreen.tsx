import { useState } from 'react'
import { CaptureTabIcon, CollapsedIcon, CopiedIcon, LocalIcon, PickFileIcon, RedoIcon, SaveStyleIcon } from './icons.tsx'
import Keys from './Keys.tsx'
import { Button, ErrorNote } from './ui.tsx'
import type { HistoryMeta } from '../lib/store.ts'
import { m } from '../lib/i18n/index.ts'

type ImportScreenProps = {
  dragging: boolean
  error: string | null
  lastStyle: string | null
  lastStyleArmed: boolean
  recents: readonly HistoryMeta[]
  onPick: () => void
  onExample: () => Promise<void>
  onRedo?: () => void
  onCaptureTab?: () => void
  onUseLastStyle: () => void
  onOpenRecent: (id: string) => void
}

function Recent({ recents, onOpenRecent }: Pick<ImportScreenProps, 'recents' | 'onOpenRecent'>) {
  if (recents.length === 0) return null
  return (
    <section className="recents">
      <h2>{m.workspace.importScreen.recent}</h2>
      <div>
        {recents.map(entry =>
          <button key={entry.id} type="button" onClick={() => onOpenRecent(entry.id)} title={entry.name}>
            <img src={entry.thumbnail} alt="" />
            <span className="truncate">{entry.name}</span>
            <span>{entry.ratio}</span>
          </button>
        )}
      </div>
    </section>
  )
}

function Options(props: ImportScreenProps) {
  const t = m.workspace.importScreen
  return (
    <div className="pick">
      <Button variant="primary" onClick={props.onPick}><PickFileIcon />{t.pick}</Button>
      {props.onCaptureTab && <Button onClick={props.onCaptureTab}><CaptureTabIcon />{t.captureTab}</Button>}
      {props.onRedo && <Button onClick={props.onRedo}><RedoIcon />{m.core.shortcuts.redo}</Button>}
      {props.lastStyle && (
        <Button onClick={props.onUseLastStyle}>
          {props.lastStyleArmed ? <CopiedIcon /> : <SaveStyleIcon />}
          <span className="max-w-56 truncate">
            {props.lastStyleArmed ? t.ready(props.lastStyle) : t.lastStyle}
          </span>
        </Button>
      )}
    </div>
  )
}

export default function ImportScreen(props: ImportScreenProps) {
  const t = m.editor
  const [busy, setBusy] = useState(false)
  const open = async () => {
    setBusy(true)
    try { await props.onExample() }
    finally { setBusy(false) }
  }
  return (
    <main className="welcome" data-dragging={props.dragging}>
      <section>
        <div className="paste"><Keys shortcut="⌘V" /></div>
        <h1>{t.paste}</h1>
        <p>{t.drop}</p>
        <Options {...props} />
        <small><LocalIcon />{t.local}</small>
        {props.error && <div role="alert"><ErrorNote>{props.error}</ErrorNote></div>}
      </section>
      <button type="button" className="example" onClick={open} disabled={busy}>
        <span className="sample"><img src="/landing/source.webp" alt="" width="2040" height="1236" /></span>
        <span>{busy ? t.loading : t.example} <CollapsedIcon /></span>
      </button>
      <Recent {...props} />
    </main>
  )
}
