import { reanchorShots, shotsForView, type View } from '../anchor.ts'
import type { Snapshot } from '../history.ts'
import { isMultiStage, studioGroup } from '../wallpapers.ts'
import type { Pan, Scene, Shot, StudioSources } from '../../types.ts'
import { assignSource } from './slots.ts'
import { choicePatch, type Choice } from './catalog.ts'

/** Document d'origine et modifications locales, jamais des calques déjà
 *  transformés par un essai précédent. Les cadrages suivent les captures. */
export type Trial = {
  scene: Scene
  order: readonly Shot[]
  active: Shot
  members: readonly string[]
  screens?: StudioSources
  pans?: ReadonlyMap<string, Pan>
}

function views({ scene, order, active, members, screens, pans }: Trial, frame: Choice) {
  const { composition, settings } = scene
  const before: View = { settings, order, members: composition.layout === 'single' ? null : members, screens: composition.screens }
  const after = { ...before, settings: { ...settings, ...choicePatch(settings, frame) } }
  if (isMultiStage(frame)) {
    const group = studioGroup(frame)
    const ids = screens?.[group]
    if (ids) after.screens = { ...before.screens, [group]: ids }
  }
  const inputs = shotsForView(after, active)
  const selected = new Map<string, Pan>()
  for (const shot of inputs) {
    const pan = pans?.get(shot.id)
    if (pan) selected.set(shot.id, pan)
  }
  return { before, after, inputs, selected }
}

/** L'aperçu ne recale que les captures effectivement dessinées. */
export function galleryScene(trial: Trial, frame: Choice): Scene {
  const { before, after, inputs, selected } = views(trial, frame)
  const shots = reanchorShots(inputs, before, after, selected)
  const composition = { ...trial.scene.composition, screens: after.screens }
  return { ...trial.scene, settings: after.settings, composition, shots, palette: shots[0].palette }
}

/** Simulation sur la scène d'origine. Le survol ne crée aucun cadrage
 *  ni aucune affectation durable dans le brouillon. */
export function dropPreview(trial: Trial, frame: Choice, slots: readonly (Shot | undefined)[], slot: number, id: string) {
  if (isMultiStage(frame)) {
    const screens = { ...trial.screens, [studioGroup(frame)]: assignSource(slots, slot, id) }
    return galleryScene({ ...trial, screens }, frame)
  }
  const active = trial.order.find(shot => shot.id === id) ?? trial.active
  return galleryScene({ ...trial, active }, frame)
}

/** À la validation, les images du lot hors champ changent aussi de repère
 *  de calques. Seules les images visibles reçoivent un nouveau cadrage. */
export function gallerySnapshot(trial: Trial, frame: Choice): Snapshot {
  const { before, after, selected } = views(trial, frame)
  return {
    settings: after.settings,
    composition: { ...trial.scene.composition, screens: after.screens },
    shots: reanchorShots([...trial.order], before, after, selected),
    members: trial.members,
  }
}
