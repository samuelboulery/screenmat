import { finishFor } from '../mockups/materials.ts'
import { cameraAngles, DEPTH, FRONT, keyboardOffset, project, DECK_LENGTH } from '../mockups/projection.ts'
import { pose, scenePreset, setsFor, switchModel, VIEWS } from '../mockups/presets.ts'
import { describe, expect, it } from 'vitest'
import { inWindow } from '../hit.ts'
import { applyMatrix, windowMatrix } from '../frame.ts'
import { computeGeometry } from '../render.ts'
import { screenRect, sourceRect } from '../screen.ts'
import { parseStyle } from '../styles.ts'
import { parseScene } from '../spec.ts'
import { DEFAULT_COMPOSITION, DEFAULT_PLACEMENT, DEFAULT_SETTINGS, FINISHES, MOCKUPS, STAGES, type Mockup } from '../../types.ts'

const sizes = [[1440, 900], [900, 1950]] as const

function layout(frame: Mockup, width: number, height: number, scale = 1) {
  const settings = { ...DEFAULT_SETTINGS, frame }
  const geometry = computeGeometry(width, height, settings, scale)
  const box = geometry.window
  const screen = screenRect(box, geometry, settings, { naturalWidth: width, naturalHeight: height })
  const source = sourceRect(screen, { naturalWidth: width, naturalHeight: height })
  return { box, screen, source }
}

describe.each(MOCKUPS)('maquette %s', (frame) => {
  it('survit à l’import du style et de la scène', () => {
    const settings = {
      frame, finish: 'graphite', mockupFit: 'contain', orientation: 'portrait',
      rotateX: -45, rotateY: 3, rotateZ: 115, lighting: 'blinds', background: 'slate',
    }
    const raw = JSON.stringify({ kind: 'screenmat-style', style: { settings } })
    expect(parseStyle(raw).settings).toMatchObject(settings)
    expect(parseScene({ settings, shots: [{ input: 'a.png' }] }).settings).toMatchObject(settings)
  })

  it('montre tout le fichier en mode Ajuster, quel que soit le format de la capture', () => {
    const settings = { ...DEFAULT_SETTINGS, frame, mockupFit: 'contain' as const }
    for (const [naturalWidth, naturalHeight] of sizes) {
      const image = { naturalWidth, naturalHeight }
      const g = computeGeometry(naturalWidth, naturalHeight, settings)
      const screen = screenRect(g.window, g, settings, image)
      const source = sourceRect(screen, image, { x: 1, y: 1 })
      expect(source.w).toBeCloseTo(naturalWidth, 6)
      expect(source.h).toBeCloseTo(naturalHeight, 6)
    }
  })

  it('inscrit l’image sans étirement à la même place de 1× à 3×', () => {
    for (const [width, height] of sizes) {
      const { screen, box, source } = layout(frame, width, height)
      if (frame === 'poster') {
        expect(screen).toMatchObject({ x: box.x, y: box.y, width: box.width, height: box.height })
      } else {
        expect(screen.x).toBeGreaterThan(box.x)
        expect(screen.y).toBeGreaterThan(box.y)
        expect(screen.x + screen.width).toBeLessThan(box.x + box.width)
        expect(screen.y + screen.height).toBeLessThan(box.y + box.height)
      }
      expect(source.w / source.h).toBeCloseTo(screen.width / screen.height, 6)
      const triple = layout(frame, width, height, 3)
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(triple.screen[key]).toBeCloseTo(screen[key] * 3, 5)
      }
    }
  })
})

it('conserve le ratio de la dalle et tourne les téléphones en paysage', () => {
  for (const [w, h] of sizes) {
    const ratio = (frame: Mockup) => {
      const { screen } = layout(frame, w, h)
      return screen.width / screen.height
    }
    expect(ratio('macbook-pro')).toBeCloseTo(16 / 10)
    expect(ratio('studio')).toBeCloseTo(16 / 9)
    expect(ratio('iphone-pro')).toBeCloseTo(w > h ? 19.5 / 9 : 9 / 19.5)
    expect(ratio('iphone-se')).toBeCloseTo(w > h ? 16 / 9 : 9 / 16)
    expect(ratio('pixel')).toBeCloseTo(w > h ? 20 / 9 : 9 / 20)
    expect(ratio('ipad')).toBeCloseTo(w > h ? 4 / 3 : 3 / 4)
    expect(ratio('gallery')).toBeCloseTo(w / h)
    expect(ratio('print')).toBeCloseTo(w / h)
  }
})

it('ignore une finition inconnue', () => {
  expect(parseScene({ settings: { finish: 'x' }, shots: [{ input: 'a' }] }).settings.finish).toBe('silver')
})

it('borne les rotations et écarte les options étrangères', () => {
  const settings = { rotateX: -100, rotateZ: 190, orientation: 'up', mockupFit: 'crop', lighting: 'x' }
  const parsed = parseScene({ settings, shots: [{ input: 'a' }] })
  expect(parsed.settings).toMatchObject({
    rotateX: -55, rotateZ: 180, orientation: 'auto', mockupFit: 'cover', lighting: 'neutral',
  })
})

it('peut imposer le sens sans pivoter les pixels de la capture', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'iphone-pro', orientation: 'portrait' } as const
  const portrait = computeGeometry(1440, 900, settings)
  const landscape = computeGeometry(900, 1440, { ...settings, orientation: 'landscape' })
  expect(portrait.window.height).toBeGreaterThan(portrait.window.width)
  expect(landscape.window.height).toBeLessThan(landscape.window.width)
})

it.each(MOCKUPS)('garde %s dans la grille et ramène le pointeur sur ses pixels sous les trois rotations', (frame) => {
  const composition = { ...DEFAULT_COMPOSITION, layout: 'side' as const }
  for (const rotateX of [-55, 55]) {
    const settings = { ...DEFAULT_SETTINGS, frame, rotateX, rotateY: 24, rotateZ: -73 }
    const g = computeGeometry(900, 1440, settings, 1, composition, [DEFAULT_PLACEMENT, DEFAULT_PLACEMENT])
    const pad = settings.padding * g.width
    for (const box of g.windows) {
      for (const x of [box.x, box.x + box.width]) {
        for (const y of [box.y, box.y + box.height]) {
          const point = applyMatrix(windowMatrix(box), { x, y })
          expect(point.x).toBeGreaterThanOrEqual(pad - 0.001)
          expect(point.x).toBeLessThanOrEqual(g.width - pad + 0.001)
          expect(point.y).toBeGreaterThanOrEqual(pad - 0.001)
          expect(point.y).toBeLessThanOrEqual(g.height - pad + 0.001)
          const local = inWindow(box, point)
          expect(local.x).toBeCloseTo(x, 6)
          expect(local.y).toBeCloseTo(y, 6)
        }
      }
    }
  }
})

it('conserve la plongée au changement de modèle et respecte une pose personnalisée', () => {
  const phone = { ...DEFAULT_SETTINGS, frame: 'iphone-pro' as const, ...pose('iphone-pro', 'top') }
  const laptop = { ...phone, ...switchModel(phone, 'macbook-pro') }
  expect(laptop.rotateX).toBe(-38)
  expect(laptop.rotateZ).toBe(0)
  expect(switchModel(laptop, 'ipad')).toMatchObject(pose('ipad', 'top'))
  expect(switchModel({ ...phone, rotateZ: 39 }, 'studio')).toEqual({ frame: 'studio' })
})

it.each(MOCKUPS)('propose des scènes valides pour %s sans changer le format de la capture', (frame) => {
  for (const kind of setsFor(frame)) {
    const settings = { frame, ...scenePreset(frame, kind) }
    expect(parseScene({ settings, shots: [{ input: 'a.png' }] }).settings).toMatchObject(settings)
    expect(settings).not.toHaveProperty('orientation')
    expect(settings).not.toHaveProperty('mockupFit')
  }
})

it.each(STAGES)('projette la surface du studio %s sur son support de 1× à 3×', (frame) => {
  const settings = { ...DEFAULT_SETTINGS, frame, rotateZ: -120, rotateX: 51, rotateY: 23 }
  const image = { naturalWidth: 1800, naturalHeight: 1600 }
  for (const scale of [1, 3]) {
    const g = computeGeometry(1800, 1600, settings, scale)
    const box = g.window
    const screen = screenRect(box, g, settings, image)
    expect(box.width).toBe(g.width)
    for (const x of [screen.x, screen.x + screen.width]) {
      for (const y of [screen.y, screen.y + screen.height]) {
        const point = applyMatrix(windowMatrix(box), { x, y })
        expect(point.x).toBeGreaterThan(0)
        expect(point.x).toBeLessThan(g.width)
        expect(point.y).toBeGreaterThan(0)
        expect(point.y).toBeLessThan(g.height)
        expect(inWindow(box, point).x).toBeCloseTo(x, 6)
        expect(inWindow(box, point).y).toBeCloseTo(y, 6)
      }
    }
  }
})

it.each(['studio', 'poster', 'gallery'] as const)('maintient %s droit même en convergence', (frame) => {
  const settings = { ...DEFAULT_SETTINGS, frame, rotateX: 51, rotateZ: 146, rotateY: -24 }
  const composition = { ...DEFAULT_COMPOSITION, layout: 'tilt3d' as const, converge: 16 }
  const g = computeGeometry(900, 1440, settings, 1, composition, [DEFAULT_PLACEMENT, DEFAULT_PLACEMENT])
  for (const box of g.windows) expect(windowMatrix(box)).toEqual([1, 0, 0, 1, 0, 0])
  expect(settings.rotateZ).toBe(146)
})

it('limite les rotations du tirage et ne montre jamais le dessous du portable', () => {
  const settings = { ...DEFAULT_SETTINGS, rotateX: 34, rotateY: -24, rotateZ: -79 }
  expect(cameraAngles({ ...settings, frame: 'print' }, 15)).toEqual({ ...FRONT, rotateZ: -18 })
  expect(cameraAngles({ ...settings, frame: 'macbook-pro' }, 12)).toEqual({ rotateX: -11, rotateY: -22, rotateZ: 0 })
  expect(cameraAngles({ ...settings, frame: 'ipad' })).toEqual({ rotateX: 34, rotateY: -24, rotateZ: -79 })
})

it.each(VIEWS)('projette la base du portable depuis la charnière en vue %s', (view) => {
  const angles = cameraAngles({ ...DEFAULT_SETTINGS, frame: 'macbook-pro', ...pose('macbook-pro', view) })
  const { a, b, d, dx, dy } = project(angles)
  const deck = keyboardOffset(dx * DEPTH['macbook-pro'], dy * DEPTH['macbook-pro'], 690, angles.opening)
  const yaw = angles.rotateY * Math.PI / 180, pitch = angles.rotateX * Math.PI / 180
  expect(a * deck.x / deck.scale).toBeCloseTo(DECK_LENGTH * Math.sin(yaw))
  const depth = (b * deck.x + d * (deck.y - (345 - 34) * (deck.scale - 1))) / deck.scale
  expect(depth).toBeCloseTo(-DECK_LENGTH * Math.sin(pitch) * Math.cos(yaw))
  expect(deck.y).toBeGreaterThan(0)
  expect(deck.scale).toBeGreaterThan(1)
  expect(deck.scale).toBeLessThan(yaw === 0 ? 1.07 : 1.035)
  expect(angles.rotateZ).toBe(0)
})

it.each(FINISHES)('recharge la finition %s sur mobile et réserve les couleurs aux appareils portables', (finish) => {
  const parsed = parseScene({ settings: { finish }, shots: [{ input: 'a.png' }] })
  expect(finishFor('iphone-pro', parsed.settings.finish)).toBe(finish)
  if (['cobalt', 'lilac', 'sage', 'orange'].includes(finish)) expect(finishFor('studio', finish)).toBe('silver')
})

it('adapte un décor prédéfini au support et laisse un fond personnalisé intact', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'studio' as const, ...scenePreset('studio', 'desk') }
  const phone = { ...settings, ...switchModel(settings, 'iphone-pro') }
  expect(phone).toMatchObject(scenePreset('iphone-pro', 'slate'))
  expect(switchModel(phone, 'ipad')).toMatchObject(scenePreset('ipad', 'slate'))
  expect(switchModel(settings, 'macbook-pro')).toMatchObject(scenePreset('macbook-pro', 'desk'))
  expect(switchModel({ ...settings, padding: 0.01 }, 'iphone-pro')).not.toHaveProperty('background')
})

it('en vue haute, ouvre le capot pour que la capture reste lisible et le clavier visible', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'macbook-pro' as const, ...pose('macbook-pro', 'top') }
  const { window: box, height } = computeGeometry(1440, 900, settings)
  const matrix = windowMatrix(box)
  expect(matrix[3]).toBeGreaterThan(0.92)
  expect(matrix[3]).toBeLessThan(1)
  const hinge = applyMatrix(matrix, { x: box.x, y: box.y + box.height })
  expect(height - hinge.y).toBeGreaterThan(0.36 * box.width)
})

it.each(['arcade', 'nocturne'] as const)('le Mac de %s préserve les menus sous son encoche en mode ajusté', (frame) => {
  const settings = { ...DEFAULT_SETTINGS, frame, mockupFit: 'cover' as const }
  const image = { naturalWidth: 1600, naturalHeight: 1000 }
  const g = computeGeometry(1600, 1000, settings)
  const full = screenRect(g.window, g, settings, image)
  const fitted = screenRect(g.window, g, { ...settings, mockupFit: 'contain' }, image)
  expect(full.width / full.height).toBeCloseTo(1.6)
  expect(fitted.y - full.y).toBeGreaterThan(full.width * 0.0175)
  expect(fitted.height / fitted.width).toBeCloseTo(0.625)
  expect(fitted.x + fitted.width / 2).toBeCloseTo(full.x + full.width / 2)
  expect(parseStyle(JSON.stringify({ kind: 'screenmat-style', style: { settings } })).settings.frame).toBe(frame)
})

// Repères sur les prises de vue Blender réduites à 1 600 × 1 200.
// Le papier et l'écran doivent rejoindre leurs bords, même hors axe.
it.each([
  ['arcade', 236, 249, 1129, 690],
  ['nocturne', 416, 170, 1334, 832],
  ['parvis', 537, 170, 1039, 998],
  ['veil', 306, 305, 1294, 918],
  ['rift', 582, 143, 1018, 1034],
  ['prism', 334, 314, 1266, 869],
  ['atelier', 451, 117, 1149, 884],
  ['steps', 531, 126, 971, 1037],
] as const)('cale le visuel sur les deux coins opposés de %s', (frame, left, top, right, bottom) => {
  const settings = { ...DEFAULT_SETTINGS, frame, ratio: '4:3' as const }
  const image = { naturalWidth: 1200, naturalHeight: 900 }
  for (const scale of [1, 3]) {
    const g = computeGeometry(1200, 900, settings, scale)
    const rect = screenRect(g.window, g, settings, image)
    const matrix = windowMatrix(g.window)
    const start = applyMatrix(matrix, rect)
    const end = applyMatrix(matrix, { x: rect.x + rect.width, y: rect.y + rect.height })
    expect([start.x, start.y, end.x, end.y].map(v => Math.round(v / scale))).toEqual([left, top, right, bottom])
  }
})

it.each([
  ['rift', 9 / 19.5], ['prism', 9 / 19.5], ['atelier', 4 / 3], ['steps', 3 / 4],
] as const)('conserve les proportions et la zone sûre du studio %s', (frame, ratio) => {
  const settings = { ...DEFAULT_SETTINGS, frame, mockupFit: 'cover' as const }
  const image = { naturalWidth: 1200, naturalHeight: 1200 / ratio }
  const g = computeGeometry(image.naturalWidth, image.naturalHeight, settings)
  const full = screenRect(g.window, g, settings, image)
  const fit = screenRect(g.window, g, { ...settings, mockupFit: 'contain' }, image)
  expect(full.width / full.height).toBeCloseTo(ratio, 6)
  expect(fit.width / fit.height).toBeCloseTo(ratio, 6)
  expect(fit.x + fit.width / 2).toBeCloseTo(full.x + full.width / 2)
  expect(fit.y + fit.height / 2).toBeCloseTo(full.y + full.height / 2)
  // L'îlot du téléphone ou l'arrondi du verre reste en dehors de l'image.
  const margin = (fit.y - full.y) / Math.min(full.width, full.height)
  expect(margin).toBeGreaterThan(frame === 'prism' || frame === 'rift' ? 0.116 : 0.019)
  expect(parseScene({ settings: { frame }, shots: [{ input: 'a.png' }] }).settings.frame).toBe(frame)
})
