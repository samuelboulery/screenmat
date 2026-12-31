import { MonoLabel, Segmented } from './ui.tsx'
import { m } from '../lib/i18n/index.ts'
import { isHandheld, isPaper, landscapeOf } from '../lib/mockups/geometry.ts'
import { MOCKUP_FITS, ORIENTATIONS, type Settings } from '../types.ts'

type Props = {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

export default function MockupFit({ settings, onChange, landscape }: Props & { landscape: boolean }) {
  const labels = m.inspector.mockup
  if (isPaper(settings.frame)) return null

  return (
    <>
      <div className="flex items-center justify-between" role="group" aria-label={labels.fit}>
        <span className="t-ui text-ink-soft">{labels.fit}</span>
        <Segmented
          options={MOCKUP_FITS.map((value) => ({ value, label: labels.fits[value] }))}
          value={settings.mockupFit}
          onPick={(mockupFit) => onChange({ mockupFit })}
        />
      </div>
      {isHandheld(settings.frame) && (
        <div className="space-y-1.5" role="group" aria-label={labels.orientation}>
          <MonoLabel>{labels.orientation}</MonoLabel>
          <Segmented
            className="w-full"
            options={ORIENTATIONS.map((value) => ({ value, label: labels.orientations[value] }))}
            value={settings.orientation}
            onPick={(orientation) => onChange({ orientation })}
          />
        </div>
      )}
      {isHandheld(settings.frame) && landscapeOf(settings.orientation, landscape) && (
        <div className="flex items-center justify-between" role="group" aria-label={labels.camera}>
          <span className="t-ui text-ink-soft">{labels.camera}</span>
          <Segmented
            options={(['left', 'right'] as const).map((value) => ({ value, label: m.inspector.screen.sides[value].label }))}
            value={settings.islandSide}
            onPick={(islandSide) => onChange({ islandSide })}
          />
        </div>
      )}
      {settings.mockupFit === 'cover' && <p className="t-mono-micro text-dim">{m.inspector.screen.panHint}</p>}
    </>
  )
}
