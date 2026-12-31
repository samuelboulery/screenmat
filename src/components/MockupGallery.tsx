import { useLayoutEffect, useRef, useState } from 'react'
import { pickImages, warmScenes } from '../lib/image.ts'
import { m } from '../lib/i18n/index.ts'
import { browse, choices, initialChoice, describeMockup, type Browse, type Choice } from '../lib/mockups/catalog.ts'
import { isMultiStage, isStage, STUDIO_DEVICES } from '../lib/wallpapers.ts'
import { MOCKUPS, STAGES } from '../types.ts'
import GalleryStrip from './GalleryStrip.tsx'
import GalleryGrid from './GalleryGrid.tsx'
import GalleryPreview from './GalleryPreview.tsx'
import GalleryCrop from './GalleryCrop.tsx'
import type { Trial } from '../lib/mockups/trial.ts'
import type { Snapshot } from '../lib/history.ts'
import { useGalleryDraft, type GalleryDraft } from '../hooks/useGalleryDraft.ts'
import { AddIcon, BackIcon, CancelIcon, CollapsedIcon, CropIcon } from './icons.tsx'
import { Button, IconButton, Segmented } from './ui.tsx'

type Props = Trial & { onAccept: (snapshot: Snapshot) => void; onClose: () => void }

function GalleryHeader({ current, onBrowse, onClose }: {
  current: Browse; onBrowse: (next: Browse) => void; onClose: () => void
}) {
  const labels = m.inspector.mockup
  return (
    <header className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
      <h2 className="t-card-title max-[520px]:sr-only">{labels.title}</h2>
      <div role="group" aria-label={labels.sections}>
        <Segmented<Browse['section']> value={current.section} onPick={section => onBrowse(browse(current, { section }))}
          options={[
            { value: 'studios', label: labels.studios + ' · ' + STAGES.length },
            { value: 'models', label: labels.adjustable + ' · ' + MOCKUPS.length },
          ]} />
      </div>
      <IconButton icon={CancelIcon} label={m.core.topBar.close} onClick={onClose} />
    </header>
  )
}

function Stepper({ current, onBrowse }: { current: Browse; onBrowse: (next: Browse) => void }) {
  const labels = m.inspector.mockup
  const list = choices(current.section, current.medium, current.count)
  const index = list.indexOf(current.frame)
  const step = (delta: number) => onBrowse({ ...current, frame: list[(index + delta + list.length) % list.length] })
  return (
    <div className="flex items-center justify-center gap-2 text-ink-soft max-[739px]:hidden">
      <IconButton icon={CollapsedIcon} label={labels.previous} className="rotate-180"
        disabled={list.length === 1} onClick={() => step(-1)} />
      <span className="t-mono-micro text-center tabular-nums">{index + 1} / {list.length}</span>
      <IconButton icon={CollapsedIcon} label={labels.next} disabled={list.length === 1} onClick={() => step(1)} />
    </div>
  )
}

function useGalleryDialog(editing: boolean) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    warmScenes()
    const selected = node.querySelector<HTMLInputElement>('input:checked')
    selected?.focus({ preventScroll: true })
    selected?.closest('label')?.scrollIntoView({ block: 'nearest' })
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    if (!editing) dialog.current?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true })
  }, [editing])
  return dialog
}

function Footer({ draft, frame, name, editing, edit, close, apply, ready }: {
  draft: GalleryDraft; frame: Choice; name: string; editing: boolean
  edit: () => void; close: () => void; apply: () => void; ready: boolean
}) {
  const labels = m.inspector.mockup
  const missing = (isMultiStage(frame) ? STUDIO_DEVICES[frame].length : 1) - draft.trial.order.length
  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-3">
      <div aria-live="polite">
        <strong className="t-ui font-semibold">{name}</strong>
        <span className="t-ui ml-3 text-ink-soft max-[580px]:hidden">{describeMockup(frame)}</span>
        {missing > 0 && <p className="t-ui-small text-ink-soft">{labels.missing(missing)}</p>}
        {draft.error && <p role="alert" className="t-ui-small text-danger">{draft.error}</p>}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {!editing && missing > 0 && (
          <Button className="max-[740px]:hidden" disabled={draft.loading} onClick={() => draft.picker.open()}>
            <AddIcon /> {draft.loading ? labels.crop.loading : labels.addSources(missing)}
          </Button>
        )}
        {!editing && <Button onClick={edit}><CropIcon /> {labels.crop.edit}</Button>}
        <Button variant="ghost" onClick={close}>{m.workspace.confirm.cancel}</Button>
        <Button variant="primary" disabled={!ready || draft.loading} onClick={apply}>{labels.apply}</Button>
      </div>
    </footer>
  )
}

function CropHeader({ name, back, close }: { name: string; back: () => void; close: () => void }) {
  const labels = m.inspector.mockup.crop
  return (
    <header className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
      <Button variant="ghost" autoFocus onClick={back}><BackIcon /> {labels.back}</Button>
      <h2 className="t-card-title max-[600px]:sr-only">{labels.edit} · {name}</h2>
      <IconButton icon={CancelIcon} label={m.core.topBar.close} onClick={close} />
    </header>
  )
}

function PreviewPane({ current, onBrowse, name, onReady, draft, editing, focus }: {
  current: Browse; onBrowse: (next: Browse) => void; name: string; onReady: (value: Choice | null) => void
  draft: GalleryDraft; editing: boolean; focus: (id: string) => void
}) {
  const { frame } = current
  const labels = m.inspector.mockup
  return (
    <div className="flex min-h-0 min-w-0 flex-col border-hairline bg-stage p-3 max-[739px]:border-b min-[740px]:border-r min-[740px]:p-5">
      <div className="grid min-h-0 grow grid-cols-1 grid-rows-1 place-items-center">
        <GalleryPreview {...draft.trial} key={frame} frame={frame} name={name} onReady={onReady}
          preview={draft.preview} interaction={{ editing, draft, focus }} />
      </div>
      {!editing && isMultiStage(frame) && <p className="t-ui-small mt-3 text-center text-ink-soft max-[739px]:hidden">
        {draft.slots.includes(undefined) ? labels.crop.drop : labels.crop.exchange}
      </p>}
      {editing ? <GalleryStrip draft={draft} /> : <Stepper current={current} onBrowse={onBrowse} />}
    </div>
  )
}

export default function MockupGallery({ onAccept, onClose, ...base }: Props) {
  const labels = m.inspector.mockup
  const [ready, setReady] = useState<Choice | null>(null)
  const [editing, setEditing] = useState(false)
  const dialog = useGalleryDialog(editing)
  const [current, setCurrent] = useState<Browse>(() => {
    const frame = initialChoice(base.scene.settings.frame, base.order.length)
    return { frame, count: 'all', medium: 'all', section: isStage(frame) ? 'studios' : 'models' }
  })
  const { frame } = current
  const draft = useGalleryDraft(base, frame, onAccept)
  const close = () => { dialog.current?.close(); onClose() }
  const apply = () => {
    if (ready !== frame || draft.loading) return
    draft.accept()
    close()
  }
  const focus = (id: string) => { draft.setFocus(id); setEditing(true) }
  const name = isStage(frame) ? labels.stages[frame] : labels.models[frame]
  return (
    <dialog ref={dialog} aria-label={labels.title} onCancel={close} onPaste={event => {
        const slot = draft.slots.indexOf(undefined)
        if (slot < 0 || draft.loading) return
        const files = pickImages(event.clipboardData.items)
        if (!files.length) return
        event.preventDefault()
        void draft.add(files, slot)
      }}
      className="panel m-auto h-[min(90dvh,760px)] w-[min(95vw,1160px)] overflow-hidden rounded-lg p-0 text-ink backdrop:bg-stage/70">
      <input ref={draft.picker.file} type="file" multiple hidden accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        onChange={draft.picker.onChange} />
      <div className="flex h-full flex-col">
        {editing ? <CropHeader name={name} back={() => setEditing(false)} close={close} />
          : <GalleryHeader current={current} onBrowse={setCurrent} onClose={close} />}
        <div className={`grid min-h-0 grow min-[740px]:grid-rows-1 ${editing
          ? 'grid-rows-[30dvh_1fr] min-[740px]:grid-cols-[1fr_clamp(340px,36%,418px)]'
          : 'grid-rows-[24dvh_1fr] min-[740px]:grid-cols-[43%_1fr]'}`}>
          <PreviewPane current={current} onBrowse={setCurrent} name={name} onReady={setReady}
            draft={draft} editing={editing} focus={focus} />
          {editing ? <GalleryCrop draft={draft} />
            : <GalleryGrid current={current} trial={draft.trial} onBrowse={setCurrent} onApply={apply} />}
        </div>
        <Footer draft={draft} frame={frame} name={name} editing={editing} edit={() => setEditing(true)}
          close={close} apply={apply} ready={ready === frame} />
      </div>
    </dialog>
  )
}
