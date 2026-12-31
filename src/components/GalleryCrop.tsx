import { type CSSProperties } from 'react'
import type { GalleryDraft } from '../hooks/useGalleryDraft.ts'
import { m } from '../lib/i18n/index.ts'
import { isMockup, isPaper } from '../lib/mockups/geometry.ts'
import { isMultiStage, isStage, STUDIO_DEVICES } from '../lib/wallpapers.ts'
import { sceneGeometry } from '../lib/render.ts'
import { panTravel, screenRect } from '../lib/screen.ts'
import { DEFAULT_PAN, MAX_ZOOM, MOCKUP_FITS, type Pan } from '../types.ts'
import { AddIcon, ExpandedIcon, NewShotIcon, ResetCropIcon, SwapIcon } from './icons.tsx'
import { Button, IconButton, Segmented, SELECTED } from './ui.tsx'

function ScreenRow({ draft, slot, label }: {
  draft: GalleryDraft; slot: number; label: string
}) {
  const { preview, selected, trial, setFocus, assign } = draft
  const shot = draft.slots[slot]
  const active = shot?.id === selected.id
  const labels = m.inspector.mockup.crop
  const fixed = !isMultiStage(preview.settings.frame) && preview.composition.layout !== 'single'
  return (
    <div className={`flex min-w-0 items-center gap-2 rounded-md border p-1.5 ${active ? SELECTED : 'border-hairline'}`}>
      <button type="button" className="t-ui flex w-2/5 min-w-0 items-center gap-2 rounded-sm py-1 text-left hover:underline only:w-full"
        aria-label={labels.select(label)} aria-pressed={active} disabled={!shot} onClick={() => shot && setFocus(shot.id)}>
        <span className="t-mono-micro pl-1">{slot + 1}</span>
        <span className="truncate font-semibold">{label}</span>
      </button>
      {!fixed && (
        <label className="relative min-w-0 flex-1">
          <select aria-label={labels.choose(label)} value={shot?.id ?? 'empty'}
            disabled={draft.loading} onFocus={() => shot && setFocus(shot.id)} onChange={event => {
              if (event.target.value) assign(slot, event.target.value)
              else draft.picker.open(slot)
            }}
            className="t-ui w-full appearance-none truncate rounded-sm border border-hairline bg-panel-solid py-2 pr-7 pl-2 text-ink">
            {!shot && <option value="empty" disabled>{labels.empty}</option>}
            {trial.order.map((item, index) => (
              <option key={item.id} value={item.id}>{index + 1} · {item.name}</option>
            ))}
            <option value="">{labels.import}</option>
          </select>
          <ExpandedIcon className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-ink-soft" />
        </label>
      )}
      {!shot && <IconButton icon={AddIcon} label={labels.addTo(label)} disabled={draft.loading}
        onClick={() => draft.picker.open(slot)} />}
    </div>
  )
}

function Screens({ draft, names }: { draft: GalleryDraft; names: string[] }) {
  const labels = m.inspector.mockup
  const inputs = draft.preview.shots
  const multi = isMultiStage(draft.preview.settings.frame)
  return (
    <section className="space-y-2" aria-label={labels.crop.sources}>
      <div className="flex items-center justify-between gap-1">
        <h3 className="t-ui font-semibold">{labels.crop.sources}</h3>
        <div className="flex items-center gap-1">
          {multi && inputs.length === 2 && (
            <IconButton icon={SwapIcon} disabled={draft.loading} label={labels.swap} onClick={() => draft.assign(draft.slots.indexOf(inputs[0]), inputs[1].id)} />
          )}
          {(multi || draft.preview.composition.layout === 'single') && (
            <Button className="t-ui-small" variant="ghost" disabled={draft.loading} onClick={() => draft.picker.open()}>
              <NewShotIcon /> {draft.loading ? labels.crop.loading : labels.crop.add}
            </Button>
          )}
        </div>
      </div>
      <div className="max-h-[min(30dvh,248px)] space-y-1.5 overflow-y-auto p-0.5">
        {names.map((label, slot) => <ScreenRow draft={draft} key={slot} slot={slot} label={label} />)}
      </div>
    </section>
  )
}

function Axis({ label, min = 0, max = 100, value, disabled, change }: {
  label: string; min?: number; max?: number; value: number; disabled?: boolean; change: (value: number) => void
}) {
  const percent = disabled ? 50 : Math.round(value * 100)
  return (
    <label className={`t-ui grid grid-cols-[78px_1fr_45px] items-center gap-2 py-2 ${disabled ? 'text-dim' : 'text-ink-soft'}`}>
      {label}
      <input type="range" aria-label={label} min={min} max={max} step={1} value={percent}
        disabled={disabled} className="sf-slider disabled:opacity-40"
        aria-valuetext={percent + ' %'} onChange={event => change(event.target.valueAsNumber / 100)}
        style={{ '--fill': `${100 * (percent - min) / (max - min)}%` } as CSSProperties} />
      <span className="t-mono-micro text-right">{percent} %</span>
    </label>
  )
}

function Adjustments({ draft }: { draft: GalleryDraft }) {
  const { selected, preview } = draft
  const { settings, shots } = preview
  const labels = m.inspector.mockup
  const pan = selected.pan ?? DEFAULT_PAN
  const patch = (change: Partial<Pan>) => draft.crop(selected.id, { ...pan, ...change })
  const paper = isPaper(settings.frame)
  const fit = paper ? 'cover' : pan.fit ?? settings.mockupFit
  const g = sceneGeometry(preview)
  const box = g.windows.find(item => shots[item.shot]?.id === selected.id)!
  const travel = panTravel(box, screenRect(box, g, settings, selected.image, pan), selected.image)
  return (
    <>
      {!paper && <Segmented className="w-full" value={fit} onPick={fit => patch({ fit })}
        options={MOCKUP_FITS.map(value => ({ value, label: labels.fits[value] }))} />}
      {fit === 'cover' && (
        <div>
          <Axis label={labels.crop.zoom} min={100} max={100 * MAX_ZOOM} value={pan.zoom ?? 1} change={zoom => patch({ zoom })} />
          <Axis label={labels.crop.horizontal} value={pan.x} disabled={!travel.x} change={x => patch({ x })} />
          <Axis label={labels.crop.vertical} value={pan.y} disabled={!travel.y} change={y => patch({ y })} />
        </div>
      )}
      <p className="t-ui-small text-ink-soft">{fit === 'contain' ? labels.crop.contain : isMultiStage(settings.frame) ? labels.crop.move : labels.crop.drag}</p>
    </>
  )
}

export default function GalleryCrop({ draft }: { draft: GalleryDraft }) {
  const { preview, selected } = draft
  const frame = preview.settings.frame
  const labels = m.inspector.mockup
  const names = isMultiStage(frame) ? STUDIO_DEVICES[frame].map(key => labels.models[key])
    : preview.shots.map((shot) => preview.shots.length > 1 ? shot.name
      : isStage(frame) ? labels.stages[frame] : isMockup(frame) ? labels.models[frame] : shot.name)
  const index = draft.slots.indexOf(selected)
  return (
    <div className="min-h-0 min-w-0 space-y-4 overflow-y-auto p-4 min-[900px]:p-5">
      <Screens draft={draft} names={names} />
      <section className="space-y-3 border-t border-hairline pt-3" aria-label={labels.crop.title}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="t-ui font-semibold" aria-live="polite">{labels.crop.title} · {names[index]}</h3>
          <IconButton icon={ResetCropIcon} label={labels.crop.reset} onClick={() => draft.crop(selected.id, DEFAULT_PAN)} />
        </div>
        <Adjustments draft={draft} />
      </section>
    </div>
  )
}
