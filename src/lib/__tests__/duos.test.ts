import { expect, it } from 'vitest'
import { DEFAULT_COMPOSITION, DEFAULT_PLACEMENT, DEFAULT_SETTINGS, type Scene, type Shot } from '../../types.ts'
import { imageRect, reanchorShots, studioShots } from '../anchor.ts'
import { createAnnotation } from '../annotate.ts'
import { marqueeCatch } from '../gesture.ts'
import { applyMatrix, windowMatrix } from '../frame.ts'
import { inWindow, layerAt, windowAt } from '../hit.ts'
import { computeGeometry } from '../render.ts'
import { screenRect } from '../screen.ts'
import { fillsCanvas } from '../wallpapers.ts'

const palette = { base: '#000000', accents: [] }
const shot = (id: string, naturalWidth = 1440, naturalHeight = 900): Shot => ({
  id, name: id, image: { naturalWidth, naturalHeight } as HTMLImageElement, palette, layers: [],
})
const wide = shot('wide'), phone = shot('phone', 900, 1950), third = shot('third')

it('résout deux sources distinctes dans l’ordre choisi sans réordonner la session', () => {
  const shots = [wide, phone, third]
  expect(studioShots(shots, 'duet')).toEqual([wide, phone])
  expect(studioShots(shots, 'duet', { duo: ['third', 'wide'] })).toEqual([third, wide])
  expect(studioShots(shots, 'duet', { duo: ['unknown', 'phone'] })).toEqual([wide, phone])
  expect(studioShots([wide], 'duet')).toEqual([wide])
  expect(shots).toEqual([wide, phone, third])
})

it.each(['duet', 'tandem'] as const)('le décor de %s est unique et les deux vitres se visent séparément', (frame) => {
  const settings = { ...DEFAULT_SETTINGS, frame, ratio: 'auto' as const }
  const composition = { ...DEFAULT_COMPOSITION, layout: 'stack' as const, offsetY: -.2 }
  const scene: Scene = { palette, settings, shots: [wide, phone], composition }
  expect(fillsCanvas(settings, composition.layout)).toBe(true)
  for (const scale of [1, 3]) {
    const placements = [DEFAULT_PLACEMENT, { dx: .8, dy: .2, scale: .13 }]
    const g = computeGeometry(1440, 900, settings, scale, composition, placements)
    expect(g.width / g.height).toBeCloseTo(4 / 3)
    expect(g.windows).toHaveLength(2)
    for (const [index, box] of g.windows.entries()) {
      expect(box.width).toBe(g.width)
      const area = screenRect(box, g, settings, scene.shots[index].image)
      for (const t of [.1, .5, .9]) {
        const p = applyMatrix(windowMatrix(box), { x: area.x + area.width * t, y: area.y + area.height * t })
        expect(p.x / g.width > .68).toBe(index === 1)
        expect(windowAt(scene, g, p, scene.shots[1-index].id)?.shotId).toBe(scene.shots[index].id)
      }
    }
  }
})

it('un masque suit ses pixels à la permutation, au remplacement et en quittant le studio', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'tandem' as const }
  const pan = { x: .2, y: .9 }
  const rect = { x: .41, y: .19, w: .08, h: .15 }
  const order = [wide, { ...phone, pan, layers: [createAnnotation('redaction', rect)] }, third]
  const before = { settings: DEFAULT_SETTINGS, order, members: null }
  const after = { ...before, settings }
  let shots = reanchorShots(order, before, after)
  const phoneArea = imageRect(phone.image, phone.image, settings, pan, 1)
  expect(shots[1].layers[0]).toMatchObject({ rect: { x: expect.closeTo(phoneArea.x + rect.x * phoneArea.w, 6) } })
  const swapped = { ...after, screens: { duo: ['phone', 'wide'] } }
  shots = reanchorShots(shots, after, swapped)
  const mainArea = imageRect(phone.image, phone.image, settings, pan)
  expect(shots[1].layers[0]).toMatchObject({ rect: { w: expect.closeTo(rect.w * mainArea.w, 6) } })
  const replaced = { ...after, screens: { duo: ['wide', 'third'] } }
  shots = reanchorShots(reanchorShots(shots, swapped, replaced), replaced, before)
  expect(shots[1].layers[0]).toMatchObject({ rect: { x: expect.closeTo(rect.x, 6), y: expect.closeTo(rect.y, 6) } })
})

it.each(['duet', 'tandem'] as const)('un masque rogné du téléphone de %s ne capture pas le pointeur du grand écran', (frame) => {
  const settings = { ...DEFAULT_SETTINGS, frame }
  const g = computeGeometry(1440, 900, settings)
  const point = { x: 720, y: 536 }
  const box = g.windows[1]
  const local = inWindow(box, point)
  const rect = { x: (local.x - box.x) / box.width - .05, y: (local.y - box.y) / box.width - .05, w: .1, h: .1 }
  const mask = createAnnotation('redaction', rect)
  const scene = { palette, settings, shots: [wide, { ...phone, layers: [mask] }], composition: DEFAULT_COMPOSITION }
  expect(windowAt(scene, g, point)?.shotId).toBe(wide.id)
  expect(layerAt(scene, g, point)).toBeNull()
  const label = createAnnotation('box', rect)
  const marked = { ...scene, shots: [wide, { ...phone, layers: [label, mask] }] }
  expect(layerAt(marked, g, point)?.annotation.id).toBe(label.id)
  expect(marqueeCatch([label, mask], box, point, { x: 738, y: 545 })).toEqual([label.id])
})
