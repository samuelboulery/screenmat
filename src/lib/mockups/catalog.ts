import { m } from '../i18n/index.ts'
import { SHOTS } from './calibration.ts'
import { MOCKUPS, STAGES, type FrameStyle, type Mockup, type Settings, type Stage } from '../../types.ts'
import { isMultiStage, isStage, STUDIO_DEVICES, studioGroup } from '../wallpapers.ts'
import { isMockup } from './geometry.ts'
import { switchModel } from './presets.ts'
import { STAGE_FAMILY } from './stages.ts'

export const MEDIA = ['all', 'computer', 'phone', 'tablet', 'print'] as const
export const COUNTS = ['all', 'solo', 'duo', 'trio'] as const
export type Choice = Mockup | Stage
type Medium = (typeof MEDIA)[number]
type Count = (typeof COUNTS)[number]
type Section = 'studios' | 'models'
export type Browse = { section: Section; medium: Medium; count: Count; frame: Choice }

export function initialChoice(frame: FrameStyle, shots: number): Choice {
  if (isStage(frame) || isMockup(frame)) return frame
  return shots >= 3 ? 'patio' : shots === 2 ? 'duet' : 'arcade'
}

export function choicePatch(settings: Settings, frame: Choice): Partial<Settings> {
  return isStage(frame) ? { frame } : switchModel(settings, frame)
}

const MODEL_MEDIA = {
  'macbook-pro': 'computer', studio: 'computer', ipad: 'tablet',
  'iphone-pro': 'phone', 'iphone-se': 'phone', pixel: 'phone',
  print: 'print', poster: 'print', gallery: 'print',
} as const satisfies Record<Mockup, Medium>

const SOLO_MEDIA = { mac: 'computer', iphone: 'phone', ipad: 'tablet', print: 'print' } as const

export function mediaFor(frame: Choice): Medium[] {
  if (!isStage(frame)) return [MODEL_MEDIA[frame]]
  if (isMultiStage(frame)) return STUDIO_DEVICES[frame].map(device => MODEL_MEDIA[device])
  return [SOLO_MEDIA[STAGE_FAMILY[frame]]]
}

export function choices(section: Section, medium: Medium, count: Count): Choice[] {
  const list: readonly Choice[] = section === 'studios' ? STAGES : MOCKUPS
  return list.filter(frame =>
    (medium === 'all' || mediaFor(frame).includes(medium)) &&
    (count === 'all' || (isMultiStage(frame) ? studioGroup(frame) : 'solo') === count))
}

/** Un filtre incompatible (par ex. Print puis Trios) cède devant le dernier
 *  choix explicite. La carte prévisualisée reste toujours dans la grille. */
export function browse(current: Browse, patch: Partial<Omit<Browse, 'frame'>>): Browse {
  const next = { ...current, ...patch }
  if (next.section === 'models') next.count = 'all'
  let list = choices(next.section, next.medium, next.count)
  if (list.length === 0) {
    if (patch.count) next.medium = 'all'
    else next.count = 'all'
    list = choices(next.section, next.medium, next.count)
  }
  return { ...next, frame: list.includes(current.frame) ? current.frame : list[0] }
}

export function describeMockup(frame: Choice) {
  const labels = m.inspector.mockup
  if (!isMultiStage(frame)) return labels.media[mediaFor(frame)[0]]
  return STUDIO_DEVICES[frame].map((device, index) => {
    if (device !== 'ipad') return labels.models[device]
    const shot = SHOTS[frame]
    const tablet = index === 0 ? shot : shot.others[index - 1]
    return labels.models.ipad + ' ' + (tablet.w > tablet.h ? labels.orientations.landscape : labels.orientations.portrait).toLowerCase()
  }).join(' · ')
}
