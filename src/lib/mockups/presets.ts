import { isHandheld, isMockup } from './geometry.ts'
import { cameraAngles, FRONT, type Angles } from './projection.ts'
import type { Mockup, Settings } from '../../types.ts'
import type { Photo } from '../wallpapers.ts'

const POSES = {
  front: FRONT,
  left: { rotateX: 19, rotateY: -24, rotateZ: -5 },
  right: { rotateX: 19, rotateY: 24, rotateZ: 5 },
  top: { rotateX: 47, rotateY: -18, rotateZ: -19 },
}

const LAPTOP = {
  front: FRONT,
  left: { rotateX: -16, rotateY: -20, rotateZ: 0 },
  right: { rotateX: -16, rotateY: 20, rotateZ: 0 },
  top: { rotateX: -38, rotateY: 0, rotateZ: 0 },
}

export const VIEWS = Object.keys(POSES) as (keyof typeof POSES)[]

export function pose(frame: Settings['frame'], view: keyof typeof POSES): Angles {
  if (frame === 'macbook-pro') return LAPTOP[view]
  return isHandheld(frame) ? POSES[view] : FRONT
}

export function samePose(a: Angles, b: Angles) {
  return a.rotateX === b.rotateX && a.rotateY === b.rotateY && a.rotateZ === b.rotateZ
}

/** Le clavier est en avant de la vitre. Une plongée sur le portable
 *  regarde donc la charnière depuis le haut de l'écran. */
export function switchModel(settings: Settings, frame: Mockup) {
  if (frame === settings.frame) return { frame }
  // Seule une scène prête à l'emploi suit la famille du nouveau support.
  // Les fonds choisis à la main et les réglages personnalisés restent libres.
  const previous = settings.frame
  if (isMockup(previous)) {
    const index = setsFor(previous).findIndex((scene) =>
      scene !== 'mesh' && matchesScene(settings, scenePreset(previous, scene)))
    const next = setsFor(frame)[index]
    if (next) return { frame, ...scenePreset(frame, next) }
  }
  if (frame === 'print') return { frame, ...FRONT }
  if (frame === 'macbook-pro') {
    const view = VIEWS.find((key) => samePose(settings, POSES[key]) || samePose(settings, LAPTOP[key]))
    return { frame, ...LAPTOP[view ?? 'front'] }
  }
  if (isHandheld(frame)) {
    const current = VIEWS.find((key) => samePose(settings, LAPTOP[key]))
    if (current) return { frame, ...POSES[current] }
  }
  return { frame }
}

export type SetName = Photo | 'mesh'

export function setsFor(frame: Mockup): SetName[] {
  if (frame === 'studio' || frame === 'macbook-pro') return ['desk', 'loft', 'mesh']
  if (isHandheld(frame) || frame === 'print') return ['slate', 'stone', 'mesh']
  return ['museum', 'subway', 'mesh']
}

/** Recettes de départ. Le format, l'orientation et le recadrage de la capture
 *  restent ceux du document. Chacun de ces réglages reste éditable ensuite. */
export function scenePreset(frame: Mockup, background: SetName) {
  const basic = { ...POSES.front, background, lighting: 'neutral' as const, shadow: 1, padding: 0.12 }
  const flat = frame === 'print' ? -7 : frame === 'ipad' ? -12 : 13
  switch (background) {
    case 'mesh':
      if (frame === 'macbook-pro' || isHandheld(frame)) {
        return { ...basic, ...pose(frame, 'top'), padding: 0.07 }
      }
      return { ...basic, padding: 0.09 }
    case 'slate': return { ...basic, rotateZ: flat, padding: 0.07 }
    case 'stone': return { ...basic, rotateZ: -flat, padding: 0.08, shadow: 1.4 }
    case 'museum': return { ...basic, lighting: 'sun' as const }
    case 'subway': return basic
    default: return { ...basic, padding: frame === 'studio' ? 0.15 : 0.12 }
  }
}

export function matchesScene(settings: Settings, preset: ReturnType<typeof scenePreset>) {
  return settings.background === preset.background && samePose(cameraAngles(settings), preset) &&
    settings.lighting === preset.lighting && settings.padding === preset.padding && settings.shadow === preset.shadow
}
