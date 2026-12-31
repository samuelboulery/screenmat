import MockupThumbnail from './MockupThumbnail.tsx'
import { MonoLabel } from './ui.tsx'
import { m } from '../lib/i18n/index.ts'
import { matchesScene, scenePreset, setsFor } from '../lib/mockups/presets.ts'
import type { Mockup, Palette, Settings } from '../types.ts'

type Props = {
  frame: Mockup
  settings: Settings
  palette: Palette
  onChange: (patch: Partial<Settings>) => void
}

export default function PhotoSets({ frame, settings, palette, onChange }: Props) {
  const labels = m.inspector.mockup
  return (
    <div role="group" aria-label={labels.scenes} className="space-y-2">
      <MonoLabel>{labels.scenes}</MonoLabel>
      <div className="grid grid-cols-3 gap-1.5">
        {setsFor(frame).map((scene) => {
          const preset = scenePreset(frame, scene)
          const active = matchesScene(settings, preset)
          return (
            <button type="button" key={scene} aria-pressed={active} onClick={() => onChange(preset)}
              className={`t-ui-small overflow-hidden rounded-md bg-sunken hover:text-ink focus-visible:underline ${
                active ? 'ring-selected font-semibold text-ink' : 'text-ink-soft'
              }`}>
              <MockupThumbnail frame={frame} finish={settings.finish} scene={scene} palette={settings.palette ?? palette} />
              <span className="block py-1">{scene === 'mesh' ? labels.mesh : labels.photos[scene]}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
