import type { MultiStage, Shot, StudioSources } from '../../types.ts'
import { STUDIO_DEVICES, studioGroup } from '../wallpapers.ts'

/** Dans les affectations, '' représente un écran en attente. Réserver
 *  d'abord les sources explicites évite de les voler à l'écran suivant. */
export function studioSlots(shots: readonly Shot[], frame: MultiStage, screens?: StudioSources) {
  const ids = screens?.[studioGroup(frame)]
  const free = new Set(shots)
  const reserved = STUDIO_DEVICES[frame].map((_, i) => {
    const shot = shots.find(item => item.id === ids?.[i])
    return shot && free.delete(shot) ? shot : undefined
  })
  const rest = free.values()
  return reserved.map(item => item ?? rest.next().value)
}

/** L'ordre des fichiers du document ne change jamais. Un dépôt sur une
 *  vitre occupée échange les deux sources, y compris si l'une est vide. */
export function assignSource(inputs: readonly (Shot | undefined)[], slot: number, id: string): string[] {
  const ids = inputs.map(item => item?.id ?? '')
  const previous = ids.indexOf(id)
  if (previous >= 0) ids[previous] = ids[slot]
  ids[slot] = id
  return ids
}

/** En cas de dépôt multiple, le premier fichier va à la cible, puis les
 *  suivants occupent les vitres encore libres, dans l'ordre des appareils. */
export function insertSources(slots: readonly (Shot | undefined)[], slot: number, fresh: readonly Shot[]) {
  const ids = assignSource(slots, slot, fresh[0].id)
  const rest = fresh.slice(1).values()
  return ids.map(id => id || rest.next().value?.id || '')
}
