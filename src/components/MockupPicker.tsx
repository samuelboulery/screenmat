import { MonoLabel, Segmented } from './ui.tsx'
import MockupThumbnail from './MockupThumbnail.tsx'
import { m } from '../lib/i18n/index.ts'
import MetalSwatches from './MetalSwatches.tsx'
import { finishFor } from '../lib/mockups/materials.ts'
import { isHandheld, isMockup } from '../lib/mockups/geometry.ts'
import { isStage } from '../lib/wallpapers.ts'
import { CollapsedIcon } from './icons.tsx'
import { BASE_FINISHES, MOCKUPS, STAGES, type Settings } from '../types.ts'

type Props = {
  onBrowse: () => void
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

export default function MockupPicker({ settings, onChange, onBrowse }: Props) {
  const { frame } = settings
  const finish = finishFor(frame, settings.finish)
  const labels = m.inspector.mockup

  const current = isStage(frame) || isMockup(frame) ? frame : null
  const name = isStage(frame) ? labels.stages[frame] : isMockup(frame) ? labels.models[frame] : labels.browse
  return (
    <>
      <button type="button" onClick={onBrowse} aria-haspopup="dialog"
        className="flex w-full items-center gap-3 rounded-md border border-hairline bg-sunken p-1.5 text-left hover:border-ink/40">
        <span className="w-[72px] shrink-0 overflow-hidden rounded-sm">
          <MockupThumbnail frame={current ?? 'arcade'} finish={settings.finish} />
        </span>
        <span className="grow">
          <span className="t-ui block font-semibold text-ink">{name}</span>
          <span className="t-ui-small block text-ink-soft">
            {current ? labels.change : labels.subtitle(STAGES.length, MOCKUPS.length)}
          </span>
        </span>
        <CollapsedIcon className="mr-1 size-4 shrink-0 text-ink-soft" />
      </button>
      {isHandheld(frame) ? (
        <MetalSwatches finish={finish} onPick={(next) => onChange({ finish: next })} />
      ) : isMockup(frame) && frame !== 'print' && frame !== 'poster' && (
        <div className="space-y-2" role="group" aria-label={labels.finish}>
          <MonoLabel>{labels.finish}</MonoLabel>
          <Segmented
            className="w-full"
            options={BASE_FINISHES.map((value) => ({ value, label: labels.finishes[value] }))}
            value={finish}
            onPick={(next) => onChange({ finish: next })}
          />
        </div>
      )}
    </>
  )
}
