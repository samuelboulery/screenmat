import { useEffect, useMemo } from 'react'
import { isMultiStage, isStage } from '../lib/wallpapers.ts'
import { useWallpaper } from './useWallpaper.ts'
import { shotsForView } from '../lib/anchor.ts'
import { computeGeometry } from '../lib/render.ts'
import { DEFAULT_PLACEMENT, type Composition, type Scene, type Settings, type Shot, type Style } from '../types.ts'

type SceneInput = {
  shots: readonly Shot[]
  activeShot: Shot | null
  activate: (id: string) => void
  selection: readonly string[]
  settings: Settings
  composition: Composition
  scale: number
  onStageError: (message: string) => void
  backgroundImage: HTMLImageElement | null
  activeStyle: Style | null
  watermarkImage: HTMLImageElement | null
}

/**
 * Ce qui se déduit du document : quels shots entrent dans la composition, la
 * scène que le moteur dessine, son encombrement, et ce que le fichier pèsera à
 * l'échelle choisie.
 *
 * Rien ici ne décide : c'est `useDocument` qui porte l'état, et
 * `renderScene()` qui dessine. Cette couche ne fait que les relier.
 */
export function useScene(input: SceneInput) {
  const { shots, activeShot, selection, settings, composition } = input
  const { scale, backgroundImage, activeStyle, watermarkImage } = input

  const stageImage = useWallpaper(isStage(settings.frame) ? settings.frame : 'mesh', 'full', input.onStageError)

  const composed = useMemo(() => {
    return shotsForView({
      settings, order: shots, members: composition.layout === 'single' ? null : selection, screens: composition.screens,
    }, activeShot)
  }, [shots, activeShot, selection, composition.layout, composition.screens, settings])

  // Un changement de cadre ou une annulation peut retirer l'image active du studio.
  const { activate } = input
  useEffect(() => {
    if (isMultiStage(settings.frame) && composed[0] && !composed.some(shot => shot.id === activeShot?.id)) activate(composed[0].id)
  }, [activate, settings.frame, activeShot, composed])

  const scene = useMemo<Scene | null>(() => {
    if (composed.length === 0) return null
    return {
      shots: composed,
      palette: composed[0].palette,
      settings,
      composition,
      backgroundImage: backgroundImage ?? undefined,
      stageImage: stageImage ?? undefined,
      watermark:
        watermarkImage && activeStyle?.watermark
          ? { image: watermarkImage, mark: activeStyle.watermark }
          : undefined,
    }
  }, [composed, settings, composition, activeStyle, backgroundImage, watermarkImage, stageImage])

  const geometry = useMemo(() => {
    const first = composed[0]
    if (!first) return null
    return computeGeometry(
      first.image.naturalWidth,
      first.image.naturalHeight,
      settings,
      scale,
      composition,
      composed.map((shot) => shot.placement ?? DEFAULT_PLACEMENT),
    )
  }, [composed, settings, composition, scale])

  /** Ce que le fichier fera, à l'échelle choisie. Affiché par le filmstrip. */
  const output = useMemo(
    () =>
      geometry
        ? {
            width: geometry.width,
            height: geometry.height,
            format: settings.format,
          }
        : null,
    [geometry, settings.format],
  )

  return { composed, scene, geometry, output }
}
