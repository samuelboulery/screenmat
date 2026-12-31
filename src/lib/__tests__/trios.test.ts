import { expect, it } from 'vitest'
import { DEFAULT_COMPOSITION, DEFAULT_PLACEMENT, DEFAULT_SETTINGS, type Scene, type Shot } from '../../types.ts'
import { imageRect, reanchorShots, shotsForView, studioShots } from '../anchor.ts'
import { createAnnotation } from '../annotate.ts'
import { applyMatrix, windowMatrix } from '../frame.ts'
import { windowAt } from '../hit.ts'
import { computeGeometry } from '../render.ts'
import { screenRect } from '../screen.ts'
import { fillsCanvas } from '../wallpapers.ts'

const palette = { base: '#000000', accents: [] }
const shot = (id: string, w: number, h: number): Shot => ({
  id, name: id, image: { naturalWidth: w, naturalHeight: h } as HTMLImageElement, palette, layers: [],
})
const mac = shot('mac', 1600, 1000), pad = shot('pad', 2048, 1536), phone = shot('phone', 900, 1950)
const order = [mac, pad, phone, shot('other', 1024, 1024)]
const trios = ['patio', 'signal', 'canopy'] as const

it('les trios conservent leurs sources à part des duos, y compris avec un quatrième fichier', () => {
  const sources = { duo: ['mac', 'other'], trio: ['other', 'pad', 'mac'] }
  expect(studioShots(order, 'patio', sources)).toEqual([order[3], pad, mac])
  expect(studioShots(order, 'duet', sources)).toEqual([mac, order[3]])
  expect(studioShots(order.slice(0, 2), 'signal')).toEqual([mac, pad])
  expect(studioShots(order, 'canopy', { trio: ['gone', 'pad', 'pad'] })).toEqual([mac, pad, phone])
})

it('la galerie et le document résolvent les mêmes images quel que soit le mode', () => {
  const view = { order, members: ['pad', 'other'], settings: DEFAULT_SETTINGS }
  expect(shotsForView(view, phone)).toEqual([pad, order[3]])
  expect(shotsForView({ ...view, members: null }, phone)).toEqual([phone])
  const studio = { ...view, settings: { ...DEFAULT_SETTINGS, frame: 'patio' as const } }
  expect(shotsForView(studio, phone)).toEqual([mac, pad, phone])
  expect(shotsForView({ ...studio, screens: { trio: ['other', 'mac', 'pad'] } }, phone)).toEqual([order[3], mac, pad])
})

it.each(trios)('les trois écrans de %s sont entièrement visibles et se ciblent indépendamment', frame => {
  const settings = { ...DEFAULT_SETTINGS, frame, ratio: 'auto' as const }
  const composition = { ...DEFAULT_COMPOSITION, layout: 'side' as const, offsetY: -.2 }
  const scene: Scene = { palette, settings, shots: order.slice(0, 3), composition }
  expect(fillsCanvas(settings, composition.layout)).toBe(true)
  for (const scale of [1, 3]) {
    const placements = [DEFAULT_PLACEMENT, { dx: .8, dy: .2, scale: .13 }, DEFAULT_PLACEMENT]
    const g = computeGeometry(1600, 1000, settings, scale, composition, placements)
    expect(g.width / g.height).toBeCloseTo(4 / 3)
    expect(g.windows).toHaveLength(3)
    for (const [index, box] of g.windows.entries()) {
      const area = screenRect(box, g, settings, order[index].image)
      expect(area.width / area.height).toBeCloseTo([1.6, frame === 'patio' ? 3/4 : 4/3, 9/19.5][index])
      for (const x of [.01, .5, .99]) for (const y of [.01, .5, .99]) {
        const p = applyMatrix(windowMatrix(box), { x: area.x + area.width*x, y: area.y + area.height*y })
        expect(p.x > 0 && p.x < g.width && p.y > 0 && p.y < g.height).toBe(true)
        expect(windowAt(scene, g, p, order[(index+1)%3].id)?.shotId).toBe(order[index].id)
      }
    }
  }
})

it('un masque suit sa source sur chaque écran du trio et au retour au duo', () => {
  const rect = { x: .41, y: .19, w: .08, h: .15 }
  const shots = order.map(shot => ({ ...shot, layers: [createAnnotation('redaction', rect)] }))
  const before = { settings: DEFAULT_SETTINGS, order, members: null }
  const view = { ...before, settings: { ...DEFAULT_SETTINGS, frame: 'patio' as const } }
  const next = { ...view, settings: { ...view.settings, frame: 'canopy' as const }, screens: { trio: ['phone', 'mac', 'pad'] } }
  const end = { ...view, settings: { ...view.settings, frame: 'tandem' as const } }
  const moved = reanchorShots(reanchorShots(shots, before, view), view, next)
  for (const [i, slot] of [1, 2, 0].entries()) {
    const area = imageRect(order[i].image, order[i].image, next.settings, undefined, slot)
    expect(moved[i].layers[0]).toMatchObject({ rect: { x: expect.closeTo(area.x + rect.x * area.w, 6) } })
  }
  for (const item of reanchorShots(reanchorShots(moved, next, end), end, before)) {
    expect(item.layers[0]).toMatchObject({ rect: { x: expect.closeTo(rect.x, 6), y: expect.closeTo(rect.y, 6) } })
  }
})

it.each(['text', 'badge'] as const)('le passage par le petit écran du trio préserve la taille de %s', kind => {
  const layer = { ...createAnnotation(kind, { x: .3, y: .5, w: 0, h: 0 }), size: .024 }
  const shots = [mac, pad, { ...phone, layers: [layer] }]
  const before = { settings: DEFAULT_SETTINGS, order: shots, members: null }
  const view = { ...before, settings: { ...DEFAULT_SETTINGS, frame: 'signal' as const } }
  const moved = reanchorShots(shots, before, view)
  const restored = reanchorShots(moved, view, before)
  expect(restored[2].layers[0]).toMatchObject({ size: expect.closeTo(layer.size, 6) })
})
