import ShotThumbnail from './ShotThumbnail.tsx'
import { assignSource } from '../lib/mockups/slots.ts'
import { m } from '../lib/i18n/index.ts'
import { STUDIO_DEVICES } from '../lib/wallpapers.ts'
import type { MultiStage, Shot } from '../types.ts'
import { AddIcon, ExpandedIcon, SwapIcon } from './icons.tsx'
import { Button, SELECTED } from './ui.tsx'

export type StudioBinding = {
  frame: MultiStage
  inputs: readonly (Shot | undefined)[]
  assign: (ids: readonly string[]) => void
}

type Props = StudioBinding & {
  shots: readonly Shot[]
  activeId: string
  onActivate: (id: string) => void
  onAdd: () => void
}

function Source({ shots, inputs, activeId, onActivate, assign, label, slot }: Props & { label: string; slot: number }) {
  const shot = inputs[slot]
  if (!shot) return null
  const active = shot.id === activeId
  const choose = (id: string) => {
    // Choisir la source voisine échange les écrans, sans dupliquer de calque.
    assign(assignSource(inputs, slot, id))
    onActivate(id)
  }
  return (
    <div className={`rounded-md border p-2 ${active ? SELECTED : 'border-hairline'}`}>
      <button type="button" aria-pressed={active} onClick={() => onActivate(shot.id)}
        className="t-ui flex w-full items-center gap-2 rounded-sm pb-2 text-left font-medium hover:underline">
        <ShotThumbnail shot={shot} className="h-7 w-10 rounded-xs bg-sunken object-contain" />
        {label}
      </button>
      <label className="relative block">
        <select aria-label={label} value={shot.id} onChange={event => choose(event.target.value)}
          className="t-ui-small w-full appearance-none truncate rounded-sm border border-hairline bg-sunken py-1.5 pr-6 pl-2 text-ink">
          {shots.map((item, index) => (
            <option key={item.id} value={item.id}>{index + 1} · {item.name}</option>
          ))}
        </select>
        <ExpandedIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-1.5 size-3.5 -translate-y-1/2 text-ink-soft" />
      </label>
    </div>
  )
}

export default function StudioSources(props: Props) {
  const { frame, inputs, assign, onAdd } = props
  const labels = m.inspector.mockup
  const devices = STUDIO_DEVICES[frame]
  const missing = inputs.filter(shot => !shot).length
  const rotate = () => assign([...inputs.slice(1), inputs[0]].map(shot => shot?.id ?? ''))
  return (
    <div role="group" aria-label={labels.stages[frame]} className="-m-1 max-h-[44vh] space-y-2 overflow-y-auto p-1">
      {inputs.map((_, slot) => (
        <Source key={devices[slot]} {...props} slot={slot} label={labels.models[devices[slot]]} />
      ))}
      {missing === 0 ? (
        <Button className="w-full justify-center" onClick={rotate}>
          <SwapIcon /> {devices.length === 2 ? labels.swap : labels.cycle}
        </Button>
      ) : (
        <Button className="w-full justify-center" onClick={onAdd}>
          <AddIcon /> {labels.addSources(missing)}
        </Button>
      )}
    </div>
  )
}
