import { MonoLabel, Slider, Tile } from './ui.tsx'
import { m } from '../lib/i18n/index.ts'
import { isHandheld } from '../lib/mockups/geometry.ts'
import { cameraAngles, PRINT_LIMIT } from '../lib/mockups/projection.ts'
import { VIEWS, pose, samePose } from '../lib/mockups/presets.ts'
import { LIGHTS, type Settings } from '../types.ts'

type Props = {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

export default function MockupStudio({ settings, onChange }: Props) {
  const labels = m.inspector.mockup
  const handheld = isHandheld(settings.frame), current = cameraAngles(settings)
  return (
    <>
      {(handheld || settings.frame === 'macbook-pro') && (
        <div role="group" aria-label={labels.pose} className="space-y-1.5">
          <MonoLabel>{labels.pose}</MonoLabel>
          <div className="grid grid-cols-4 gap-1">
            {VIEWS.map((view) => {
              const angles = pose(settings.frame, view)
              return (
                <Tile key={view} active={samePose(current, angles)} onClick={() => onChange(angles)} className="t-ui-small h-8">
                  {labels.views[view]}
                </Tile>
              )
            })}
          </div>
        </div>
      )}
      {handheld && (
        <details className="space-y-3">
          <summary className="t-ui text-ink-soft">{labels.angles}</summary>
          <Slider label={labels.tilt} value={settings.rotateX} min={-55} max={55} step={1}
            display={`${settings.rotateX}°`} onInput={(rotateX) => onChange({ rotateX })} />
          <Slider label={m.inspector.frame.rotateY} value={settings.rotateY} min={-24} max={24} step={1}
            display={`${settings.rotateY}°`} onInput={(rotateY) => onChange({ rotateY })} />
          <Slider label={labels.roll} value={settings.rotateZ} min={-180} max={180} step={1}
            display={`${settings.rotateZ}°`} onInput={(rotateZ) => onChange({ rotateZ })} />
        </details>
      )}
      {settings.frame === 'print' && (
        <Slider label={labels.roll} value={current.rotateZ} min={-PRINT_LIMIT} max={PRINT_LIMIT} step={1}
          display={`${current.rotateZ}°`} onInput={(rotateZ) => onChange({ rotateZ })} />
      )}
      <div role="group" aria-label={labels.light} className="space-y-1.5">
        <MonoLabel>{labels.light}</MonoLabel>
        <div className="grid grid-cols-4 gap-1">
          {LIGHTS.map((lighting) => (
            <Tile key={lighting} active={settings.lighting === lighting} className="t-ui-small h-8"
              onClick={() => onChange({ lighting })}>
              {labels.lights[lighting]}
            </Tile>
          ))}
        </div>
      </div>
    </>
  )
}
