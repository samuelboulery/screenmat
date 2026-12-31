import { expect, it } from 'vitest'
import { DEFAULT_COMPOSITION, DEFAULT_SETTINGS, type Pan, type Shot } from '../../types.ts'
import { createAnnotation } from '../annotate.ts'
import { imageRect } from '../anchor.ts'
import { applyMatrix, windowMatrix } from '../frame.ts'
import { surface } from '../mockups/stages.ts'
import { screenAt, screenBoxAt } from '../hit.ts'
import { computeGeometry, sceneGeometry } from '../render.ts'
import { panTo } from '../screen.ts'
import { parsePan } from '../spec.ts'
import { assignSource, insertSources, studioSlots } from '../mockups/slots.ts'
import { dropPreview, galleryScene, gallerySnapshot, type Trial } from '../mockups/trial.ts'

const palette = { base: '#565453', accents: [] }
function shot(id: string): Shot {
  const image = { naturalWidth: 1600, naturalHeight: 1000 } as HTMLImageElement
  const layers = [createAnnotation('redaction', { x: .32, y: .14, w: .08, h: .09 })]
  return { id, name: id, image, palette, layers }
}
const order = ['a', 'b', 'c', 'd'].map(shot)
const scene = { settings: DEFAULT_SETTINGS, shots: [order[0]], composition: DEFAULT_COMPOSITION, palette }
const base: Trial = { scene, order, members: ['a', 'b'], active: order[0] }
const pan: Pan = { x: .2, y: .6, zoom: 2, fit: 'cover' }
const pans = new Map<string, Pan>([['b', pan], ['a', { x: .5, y: .5, fit: 'contain' }]])
const draft: Trial = { ...base, pans, screens: { trio: ['c', 'a', 'b'] } }

it('échange avec une capture occupée et remplace avec une capture libre', () => {
  const trio = order.slice(0, 3)
  expect(assignSource(trio, 0, 'c')).toEqual(['c', 'b', 'a'])
  expect(assignSource(trio, 2, 'd')).toEqual(['a', 'b', 'd'])
  expect(trio.map(item => item.id)).toEqual(['a', 'b', 'c'])
})

it('isole les essais et valide exactement le cadrage affiché avec les masques recalés', () => {
  const preview = galleryScene(draft, 'patio')
  expect(preview.shots.map(s => s.id)).toEqual(['c', 'a', 'b'])
  expect(preview.shots.map(s => s.pan)).toEqual([undefined, pans.get('a'), pan])
  const result = gallerySnapshot(draft, 'patio')
  expect(result.composition.screens?.trio).toEqual(['c', 'a', 'b'])
  expect(result.shots.map(s => s.id)).toEqual(['a', 'b', 'c', 'd'])
  expect(result.shots[1]).toEqual(preview.shots[2])
  const area = imageRect(order[1].image, order[1].image, preview.settings, pan, 2)
  expect(preview.shots[2].layers[0]).toMatchObject({ rect: {
    x: expect.closeTo(area.x + .32 * area.w, 6), w: expect.closeTo(.08 * area.w, 6),
  } })
  expect(galleryScene(base, 'patio').shots.map(s => s.pan)).toEqual([undefined, undefined, undefined])
  expect(order[1].layers[0]).toMatchObject({ rect: { x: .32, w: .08 } })
  expect(scene.composition.screens).toBeUndefined()
})

it('le zoom double la surface linéaire en remplissage et reste en réserve en mode ajusté', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'patio' as const }
  const rect = (p?: Pan) => imageRect(order[0].image, order[0].image, settings, p, 2)
  expect(rect(pan).w).toBeCloseTo(rect().w * 2)
  expect(rect({ ...pan, fit: 'contain' }).w).toBeLessThan(rect().w)
  expect(panTo(pan, { x: .4, y: -.4 }, { x: 1, y: 1 })).toEqual({ ...pan, x: 0, y: 1 })
  expect(parsePan({ ...pan, zoom: 18 })).toEqual({ ...pan, zoom: 3 })
  expect(parsePan({ zoom: '2', fit: 'no' })).toEqual({ x: .5, y: .5 })
})

it('seules les captures du montage retenu reçoivent leurs retouches', () => {
  const solo = gallerySnapshot({ ...draft, active: order[1] }, 'arcade')
  expect(solo.shots[1].pan).toEqual(pan)
  expect(solo.shots[0].pan).toBeUndefined()
  expect(solo.composition.screens).toBeUndefined()
})

it.each(['arcade', 'macbook-pro', 'iphone-pro', 'patio'] as const)('le décor de %s ne recadre aucun appareil', frame => {
  const view = galleryScene(draft, frame)
  const g = computeGeometry(1600, 1000, view.settings)
  expect(screenAt(view, g, { x: 1, y: 1 })).toBeNull()
})

it('un écran en attente et les espaces entre deux studios ne déplacent pas la capture active', () => {
  const empty = galleryScene({ ...base, order: order.slice(0, 1) }, 'patio')
  expect(screenAt(empty, computeGeometry(1600, 1000, empty.settings), { x: 910, y: 815 })).toBeNull()
  const combined = { ...base, scene: { ...scene, composition: { ...DEFAULT_COMPOSITION, layout: 'side' as const } } }
  const both = galleryScene(combined, 'arcade')
  const g = computeGeometry(1600, 1000, both.settings, 1, both.composition, both.shots.map(() => ({ dx: 0, dy: 0, scale: 1 })))
  expect(both.shots).toHaveLength(2)
  expect(screenAt(both, g, { x: 1, y: 1 })).toBeNull()
})

it('déplace une capture vers un écran vide et conserve les deux emplacements libres', () => {
  const inputs = [order[0], undefined, undefined]
  expect(assignSource(inputs, 2, 'a')).toEqual(['', '', 'a'])
  expect(assignSource(inputs, 2, 'b')).toEqual(['a', '', 'b'])
})

it('réserve le téléphone à la capture déposée avant la tablette et conserve son masque', () => {
  const partial = { ...base, order: order.slice(0, 2), screens: { trio: ['a', '', 'b'] } }
  const sparse = galleryScene(partial, 'patio')
  expect(sparse.shots.map(s => s.id)).toEqual(['a', 'b'])
  const area = imageRect(order[1].image, order[1].image, sparse.settings, undefined, 2)
  expect(sparse.shots[1].layers[0]).toMatchObject({ rect: { x: expect.closeTo(area.x + .32 * area.w, 6) } })
  expect(galleryScene({ ...partial, order }, 'patio').shots.map(s => s.id)).toEqual(['a', 'c', 'b'])
})

it.each(['patio', 'signal', 'canopy', 'tandem', 'duet'] as const)('le premier écran peut rester vide sur %s', frame => {
  const view = galleryScene({ ...base, order: [order[0]], screens: { trio: ['', '', 'a'], duo: ['', 'a'] } }, frame)
  const slots = studioSlots(view.shots, frame, view.composition.screens)
  expect(slots[0]).toBeUndefined()
  expect(slots.at(-1)?.id).toBe('a')
  for (const scale of [.6, 1, 3]) {
    const g = sceneGeometry(view, scale)
    for (const [slot, box] of g.windows.entries()) {
      const area = surface(box, frame)
      const point = applyMatrix(windowMatrix(box), { x: area.x + area.width / 2, y: area.y + area.height / 2 })
      expect(screenBoxAt(view, g, point)?.slot).toBe(slot)
      expect(screenAt(view, g, point)?.shotId).toBe(slots[slot]?.id)
    }
    expect(g.window.shot).toBe(0)
    expect(g.window.slot).toBe(g.windows.length - 1)
  }
})

it('un dépôt multiple réserve la cible puis remplit les places libres sans écraser les autres', () => {
  const sparse = [undefined, order[0], undefined]
  expect(insertSources(sparse, 2, order.slice(1))).toEqual(['c', 'a', 'b'])
  expect(insertSources(sparse, 1, order.slice(1))).toEqual(['c', 'b', 'd'])
  expect(sparse).toEqual([undefined, order[0], undefined])
})

it('un échange au survol est réversible et son rendu correspond à la validation, masques compris', () => {
  const original = galleryScene(draft, 'canopy')
  const over = dropPreview(draft, 'canopy', original.shots, 0, 'b')
  const committed = gallerySnapshot({ ...draft, screens: { trio: ['b', 'a', 'c'] } }, 'canopy')
  expect(over.shots.map(s => s.id)).toEqual(['b', 'a', 'c'])
  expect(over.shots[0]).toEqual(committed.shots[1])
  expect(over.shots[2]).toEqual(committed.shots[2])
  expect(galleryScene(draft, 'canopy')).toEqual(original)
})

it('le survol par une capture libre conserve les autres écrans et leurs cadrages', () => {
  const view = galleryScene(draft, 'patio')
  const over = dropPreview(draft, 'patio', view.shots, 1, 'd')
  expect(over.shots.map(s => s.id)).toEqual(['c', 'd', 'b'])
  expect(over.shots[2]).toEqual(view.shots[2])
  expect(dropPreview(draft, 'arcade', [order[0]], 0, 'b').shots[0].pan).toEqual(pan)
})
