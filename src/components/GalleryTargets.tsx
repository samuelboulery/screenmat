import type { GalleryInteraction } from '../hooks/useGalleryPan.ts'
import { applyMatrix, windowMatrix } from '../lib/frame.ts'
import { m } from '../lib/i18n/index.ts'
import { surface } from '../lib/mockups/stages.ts'
import type { Geometry } from '../lib/render.ts'
import { isMultiStage, STUDIO_DEVICES } from '../lib/wallpapers.ts'
import { AddIcon, NewShotIcon, SwapIcon } from './icons.tsx'

type Props = {
  geometry: Geometry
  interaction: GalleryInteraction
  hover: number | null
  importing: boolean
}

/** Poignées de l'éditeur, centrées sur la vitre projetée et jamais exportées.
 *  Le conteneur épouse le même rectangle que le canvas en object-contain. */
export default function GalleryTargets({ geometry, interaction, hover, importing }: Props) {
  const { draft } = interaction
  const { frame } = draft.preview.settings
  if (!isMultiStage(frame)) return null
  const labels = m.inspector.mockup
  const ratio = geometry.width / geometry.height
  return (
    <div className="pointer-events-none absolute" style={{ aspectRatio: ratio, width: `min(100cqw, ${100 * ratio}cqh)` }}>
      {geometry.windows.map((box, slot) => {
        const filled = draft.slots[slot]
        if (filled && slot !== hover) return null
        const rect = surface(box, frame)
        const center = applyMatrix(windowMatrix(box), { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })
        const style = { left: center.x / geometry.width * 100 + '%', top: center.y / geometry.height * 100 + '%' }
        const label = labels.crop.addTo(labels.models[STUDIO_DEVICES[frame][slot]])
        const marker = 'absolute grid size-8 -translate-1/2 place-items-center rounded-full border border-hairline-strong bg-panel-solid text-ink'
        return hover === slot ? (
          <span key={slot} style={style} className={marker} aria-hidden="true">
            {importing ? <NewShotIcon /> : filled ? <SwapIcon /> : <AddIcon />}
          </span>
        ) : (
          <button key={slot} type="button" className={`${marker} pointer-events-auto hover:bg-raised`}
            style={style} title={label} aria-label={label} disabled={draft.loading}
            onClick={() => draft.picker.open(slot)}><AddIcon /></button>
        )
      })}
    </div>
  )
}
