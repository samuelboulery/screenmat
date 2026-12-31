import ShotThumbnail from './ShotThumbnail.tsx'
import type { GalleryDraft } from '../hooks/useGalleryDraft.ts'
import { SOURCE_TYPE } from '../hooks/useGalleryPan.ts'
import { m } from '../lib/i18n/index.ts'
import { isMultiStage } from '../lib/wallpapers.ts'
import { AddIcon } from './icons.tsx'

/** Toutes les captures du document, y compris celles hors champ. Le transfert
 *  interne ne contient qu'un identifiant local, jamais de fichier ou d'URL. */
export default function GalleryStrip({ draft }: { draft: GalleryDraft }) {
  const { preview, selected, slots, trial, loading } = draft
  if (!isMultiStage(preview.settings.frame) && preview.composition.layout !== 'single') return null
  const labels = m.inspector.mockup.crop
  return (
    <div role="group" aria-label={labels.sources}
      className="mt-3 flex shrink-0 items-center gap-2 self-center overflow-x-auto p-1 max-[739px]:hidden max-w-full">
      {trial.order.map((shot, i) => {
        const label = labels.use(`${i + 1} · ${shot.name}`)
        return (
          <button key={shot.id} type="button" aria-label={label} title={label} disabled={loading}
            aria-pressed={shot.id === selected.id}
            className={`relative h-12 w-16 shrink-0 cursor-grab rounded-sm bg-sunken active:cursor-grabbing
              ${shot.id === selected.id ? 'ring-selected' : 'border border-hairline hover:border-ink/40'}`}
            draggable={!loading} onDragStart={event => {
              draft.setDragged(shot.id)
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData(SOURCE_TYPE, shot.id)
            }}
            onDragEnd={() => draft.setDragged(null)}
            onClick={() => draft.assign(slots.indexOf(selected), shot.id)}>
            <ShotThumbnail shot={shot} className="size-full object-contain" />
            <span className="t-mono-micro absolute bottom-0 left-0 rounded-tr-sm bg-panel-solid px-1">{i + 1}</span>
          </button>
        )
      })}
      <button type="button" disabled={loading} onClick={() => draft.picker.open()} title={labels.add} aria-label={labels.add}
        className="grid h-12 w-12 shrink-0 place-items-center rounded-sm border border-dashed border-hairline-strong text-ink-soft hover:border-ink hover:text-ink">
        <AddIcon />
      </button>
    </div>
  )
}
