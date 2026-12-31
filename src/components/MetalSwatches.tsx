import { MonoLabel } from './ui.tsx'
import { m } from '../lib/i18n/index.ts'
import { METALS } from '../lib/mockups/materials.ts'
import { FINISHES, type Finish } from '../types.ts'

type Props = {
  finish: Finish
  onPick: (finish: Finish) => void
}

export default function MetalSwatches({ finish, onPick }: Props) {
  const labels = m.inspector.mockup
  return (
    <div className="space-y-1.5" role="group" aria-label={labels.finish}>
      <div className="flex items-center justify-between">
        <MonoLabel>{labels.finish}</MonoLabel>
        <span className="t-ui-small text-ink-soft">{labels.finishes[finish]}</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {FINISHES.map((value) => {
          const metal = METALS[value]
          return (
            <button key={value} type="button" aria-pressed={finish === value}
              aria-label={labels.finishes[value]} title={labels.finishes[value]}
              onClick={() => onPick(value)}
              className={`grid h-8 place-items-center rounded-md hover:bg-sunken ${finish === value ? 'ring-selected' : ''}`}>
              <span className="size-5 rounded-full" style={{
                background: `linear-gradient(140deg, ${metal[5]}, ${metal[3]} 44%, ${metal[2]} 80%, ${metal[4]})`,
                border: `1px solid ${metal[0]}40`,
              }} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
