import { useEffect, useRef } from 'react'
import { useWallpaper } from '../hooks/useWallpaper.ts'
import { paintBackground } from '../lib/background.ts'
import { isStage } from '../lib/wallpapers.ts'
import { renderStage, stageScreen } from '../lib/mockups/stages.ts'
import { windowTransform } from '../lib/frame.ts'
import { aperture } from '../lib/mockups/geometry.ts'
import { renderMockup } from '../lib/mockups/render.ts'
import { scenePreset, type SetName } from '../lib/mockups/presets.ts'
import { BASE_WIDTH, computeGeometry } from '../lib/render.ts'
import { DEFAULT_SETTINGS, type Finish, type Mockup, type Stage, type Palette } from '../types.ts'

const warn = (message: string) => console.warn('[mockup] vignette impossible', message)

type Props = { frame: Mockup | Stage; finish: Finish; scene?: SetName; palette?: Palette }

/** Les supports et les scènes utilisent la géométrie du document. Seul
 *  le motif est fictif : aucune miniature ne réexpose de pixels masqués. */
export default function MockupThumbnail({ frame, finish, scene, palette }: Props) {
  const image = useWallpaper(isStage(frame) ? frame : scene ?? 'mesh', 'thumb', warn)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const scale = 320 / BASE_WIDTH
    const preset = scene && !isStage(frame) ? scenePreset(frame, scene) : { shadow: 0.6, padding: 0.05 }
    const settings = { ...DEFAULT_SETTINGS, frame, finish, ...preset }
    const { width, height, windows } = computeGeometry(3, 4, settings, scale)
    ctx.canvas.width = width
    ctx.canvas.height = height
    if (scene && palette) paintBackground(ctx, { width, height }, palette, settings, scale, image ?? undefined)
    for (const box of windows) {
      ctx.save()
      windowTransform(ctx, box)
      const screen = isStage(frame)
        ? stageScreen(frame, box, { naturalWidth: 3, naturalHeight: 4 }, 'cover')
        : aperture(frame, box)
      const draw = () => {
        ctx.translate(screen.x, screen.y)
        ctx.scale(screen.width, screen.height)
        ctx.fillStyle = '#edece7'
        ctx.fillRect(0, 0, 1, 1)
        for (const [i, color] of ['#bfbbb4', '#777570', '#302f2e'].entries()) {
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.moveTo(0, 0.48 + i * 0.19)
          ctx.bezierCurveTo(0.52, 0.08 + i * 0.28, 0.6, 0.73, 1, 0.14 + i * 0.25)
          ctx.lineTo(1, 1)
          ctx.lineTo(0, 1)
          ctx.fill()
        }
      }
      if (isStage(frame)) renderStage(ctx, box, frame, image ?? undefined, draw)
      else renderMockup(ctx, box, frame, settings, draw)
      ctx.restore()
    }
  }, [frame, finish, scene, palette, image])
  return <canvas aria-hidden="true" ref={ref} className="block aspect-4/3 w-full" />
}
