import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useGalleryPan, type GalleryInteraction } from '../hooks/useGalleryPan.ts'
import { dropPreview, galleryScene, type Trial } from '../lib/mockups/trial.ts'
import GalleryTargets from './GalleryTargets.tsx'
import { aperture, isMockup } from '../lib/mockups/geometry.ts'
import { windowTransform } from '../lib/frame.ts'
import { surface } from '../lib/mockups/stages.ts'
import { m } from '../lib/i18n/index.ts'
import type { Choice } from '../lib/mockups/catalog.ts'
import { renderScene, sceneGeometry, type Geometry } from '../lib/render.ts'
import { fillsCanvas, isMultiStage, isStage, isWallpaper } from '../lib/wallpapers.ts'
import { useWallpaper } from '../hooks/useWallpaper.ts'
import type { Scene } from '../types.ts'

// Repère de manipulation de la galerie, comme les poignées de l'éditeur.
// Il se dessine uniquement sur son aperçu, après le rendu du document.
function guide(ctx: CanvasRenderingContext2D, g: Geometry, scene: Scene, selected: string | null, hover: number | null) {
  const frame = scene.settings.frame
  const box = hover !== null ? g.windows.find(item => (item.slot ?? item.shot) === hover)
    : isMultiStage(frame) ? g.windows.find(item => scene.shots[item.shot]?.id === selected) : null
  if (!box) return
  const area = box.stage ? surface(box, box.stage) : isMockup(frame) ? aperture(frame, box) : null
  if (!area) return
  const k = box.width * (hover === null ? .002 : .004)
  ctx.save()
  windowTransform(ctx, box)
  ctx.beginPath()
  ctx.roundRect(area.x - 3*k, area.y - 3*k, area.width + 6*k, area.height + 6*k, Math.min(area.width, area.height) * .056)
  ctx.lineWidth = 2.4 * k
  ctx.strokeStyle = 'rgba(0,0,0,.7)'
  ctx.stroke()
  ctx.lineWidth = k
  ctx.strokeStyle = 'white'
  ctx.stroke()
  ctx.restore()
}

type Props = Trial & { frame: Choice; name?: string; onReady?: (choice: Choice | null) => void
  interaction?: GalleryInteraction; preview?: Scene }

/** L'essai garde le fond, les placements, le filigrane et les masques du
 *  document. L'historique ne voit que la validation du choix. */
export default function GalleryPreview(props: Props) {
  const { scene, order, active, members, screens, pans, frame, name, onReady, interaction, preview } = props
  const trial = useMemo(() => preview ?? galleryScene({ scene, order, active, members, pans, screens }, frame),
    [preview, scene, order, active, members, pans, screens, frame])
  const geometry = useMemo(() => onReady ? sceneGeometry(trial, .6) : null, [onReady, trial])
  const { events, hover, source } = useGalleryPan(geometry, interaction)
  const draft = interaction?.draft
  const display = source && hover !== null && draft ? dropPreview(draft.trial, frame, draft.slots, hover, source) : trial
  const selected = interaction?.editing ? interaction.draft.selected.id : null
  const size = onReady ? 'full' : 'thumb'
  const [failure, setFailure] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const background = fillsCanvas(trial.settings, trial.composition.layout) ? 'mesh' : trial.settings.background
  const plate = useWallpaper(isStage(frame) ? frame : 'mesh', size, setFailure)
  const wallpaper = useWallpaper(background, size, setFailure)
  const ready = (!isStage(frame) || plate) && (!isWallpaper(background) || wallpaper)
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !ready || failure) {
      onReady?.(null)
      return
    }
    try {
      const rendered = renderScene(ctx, {
        ...display, stageImage: plate ?? undefined, backgroundImage: wallpaper ?? display.backgroundImage,
      }, onReady ? 0.6 : 0.2)
      if (selected || hover !== null) guide(ctx, rendered, display, selected, hover)
      onReady?.(frame)
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : m.messages.image.renderFailed)
      onReady?.(null)
    }
  }, [display, ready, plate, wallpaper, frame, onReady, failure, selected, hover])
  if (!onReady) return (
    <canvas aria-hidden="true" ref={canvas} className={`block aspect-4/3 w-full object-contain ${ready && !failure ? '' : 'invisible'}`} />
  )
  if (failure) return <p role="alert" className="t-ui text-danger">{failure}</p>
  return (
    <div {...events} className={`relative grid size-full touch-none grid-cols-1 grid-rows-1 place-items-center [container-type:size]
      ${selected || isMultiStage(frame) ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${ready ? '' : 'invisible'}`}>
      <canvas ref={canvas} role="img" aria-label={m.inspector.mockup.preview(name ?? frame)}
        aria-busy={!ready} className="block size-full object-contain" />
      {geometry && interaction && <GalleryTargets geometry={geometry} interaction={interaction} hover={hover} importing={!source} />}
    </div>
  )
}
