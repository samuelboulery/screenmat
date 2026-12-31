import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { m } from '../lib/i18n/index.ts'
import { browse, choices, describeMockup, COUNTS, MEDIA, type Browse, type Choice } from '../lib/mockups/catalog.ts'
import { isMultiStage, isStage } from '../lib/wallpapers.ts'
import type { Trial } from '../lib/mockups/trial.ts'
import GalleryPreview from './GalleryPreview.tsx'
import { SWITCH_ON } from './ui.tsx'
import { CheckIcon } from './icons.tsx'

/** Ne dessiner les vrais pixels que pour les cartes arrivées à l'écran.
 *  Le défilement garde le résultat, un changement de filtre le libère. */
function Card({ trial, frame }: { trial: Trial; frame: Choice }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      setShown(true)
      observer.disconnect()
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <span ref={ref} className="block aspect-4/3">
      {shown && <GalleryPreview {...trial} frame={frame} />}
    </span>
  )
}

type Props = {
  current: Browse
  trial: Trial
  onBrowse: (next: Browse) => void
  onApply: () => void
}

type FilterProps<T extends string> = {
  label: string
  options: readonly T[]
  names: Record<T, string>
  value: T
  onPick: (next: T) => void
}

function Filters<T extends string>({ label, options, names, value, onPick }: FilterProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-md border border-hairline bg-sunken p-0.5">
      {options.map(key => (
        <button key={key} type="button" onClick={() => onPick(key)} aria-pressed={key === value}
          className={`t-ui rounded-sm px-2 py-1.5 hover:text-ink ${value === key ? SWITCH_ON : 'text-ink-soft'}`}>
          {names[key]}
        </button>
      ))}
    </div>
  )
}

function Result({ current, item, trial, detailed, onBrowse, onApply }: Props & { item: Choice; detailed: boolean }) {
  const labels = m.inspector.mockup
  const name = isStage(item) ? labels.stages[item] : labels.models[item]
  const selected = current.frame === item
  return (
    <label className={`group relative cursor-pointer scroll-m-4 ${detailed ? 'flex items-center gap-5' : ''}`}
      onDoubleClick={() => onApply()}>
      <input type="radio" name="mockup" className="peer sr-only" checked={selected} aria-label={name}
        aria-describedby={detailed ? 'details-' + item : undefined}
        onChange={() => onBrowse({ ...current, frame: item })}
        onKeyDown={event => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          onApply()
        }} />
      <span className={`block overflow-hidden rounded-md bg-sunken peer-focus-visible:outline-2
        peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink ${selected ? 'ring-selected' : ''}
        ${detailed ? 'w-2/5 max-w-[218px] shrink-0' : ''}`}>
        <Card trial={trial} frame={item} />
      </span>
      <span className="block grow">
        <span className={`flex items-center justify-between group-hover:text-ink ${detailed ? 't-card-title' : 't-ui mt-2'}
          ${selected ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
          {name}
          {selected && <CheckIcon className="size-3.5" />}
        </span>
        {detailed && (
          <span id={'details-' + item} className="t-ui mt-1 block text-ink-soft">
            {labels.details[item]}
            {isMultiStage(item) && <span className="mt-2 block">{describeMockup(item)}</span>}
          </span>
        )}
      </span>
    </label>
  )
}

export default function GalleryGrid({ current, trial, onBrowse, onApply }: Props) {
  const { section, medium, count, frame } = current
  const labels = m.inspector.mockup
  const list = choices(section, medium, count)
  const detailed = list.length <= 3
  const grid = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    grid.current?.querySelector('input:checked')?.closest('label')?.scrollIntoView({ block: 'nearest' })
  }, [frame, medium, section, count])
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2.5">
        <Filters label={labels.mediaLabel} options={MEDIA} names={labels.media} value={medium}
          onPick={medium => onBrowse(browse(current, { medium }))} />
        {section === 'studios' && <Filters label={labels.countLabel} options={COUNTS} names={labels.counts}
          value={count} onPick={count => onBrowse(browse(current, { count }))} />}
      </div>
      <div ref={grid} role="radiogroup" aria-label={labels.title}
        className={`grid min-h-0 content-start gap-x-3 gap-y-4 overflow-y-auto p-4
          ${detailed ? 'grid-cols-1' : 'grid-cols-2 min-[980px]:grid-cols-3'}`}>
        {list.map(item => (
          <Result key={item} item={item} detailed={detailed} current={current}
            trial={trial} onBrowse={onBrowse} onApply={onApply} />
        ))}
      </div>
    </div>
  )
}
