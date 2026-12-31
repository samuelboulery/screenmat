import { readFile } from 'node:fs/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { expect, it } from 'vitest'
import { inspect, render } from '../api.ts'
import { applyMatrix, windowMatrix } from '../../src/lib/frame.ts'
import { computeGeometry } from '../../src/lib/render.ts'
import { isMultiStage, STUDIO_DEVICES, PHOTOS, wallpaperPath } from '../../src/lib/wallpapers.ts'
import { renderMockup } from '../../src/lib/mockups/render.ts'
import { laptop } from '../../src/lib/mockups/computers.ts'
import { phoneBody } from '../../src/lib/mockups/phones.ts'
import { METALS } from '../../src/lib/mockups/materials.ts'
import { DEPTH, project } from '../../src/lib/mockups/projection.ts'
import { mockupAspect } from '../../src/lib/mockups/geometry.ts'
import { DEFAULT_SETTINGS, MOCKUPS, STAGES } from '../../src/types.ts'

function plain() {
  const canvas = createCanvas(540, 920)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffeeee'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas.toBuffer('image/png')
}

it.each([...MOCKUPS, ...STAGES])('cuit le floutage sur les pixels annoncés par inspect sous la pose de %s', async (frame) => {
  const input = plain()
  const settings = {
    ...DEFAULT_SETTINGS, frame, format: 'png' as const, grain: 0, background: 'solid' as const,
    rotateX: -32, rotateY: 23, rotateZ: -18, mockupFit: 'contain' as const,
  }
  const { screen, source } = await inspect(input, settings)
  expect(source.h).toBeCloseTo(920, 5)
  const rect = { x: screen.x + screen.w * 0.2, y: screen.y + screen.h * 0.6, w: screen.w / 5, h: screen.h / 6 }
  const layers = [{ kind: 'redaction', redaction: 'solid', rect }]
  const shots = isMultiStage(frame)
    ? STUDIO_DEVICES[frame].map((_, i) => i === 0 ? { input, layers } : { input })
    : [{ input, layers }]
  const result = await render({ shots, settings, scale: 1 })
  const ctx = createCanvas(result.width, result.height).getContext('2d')
  ctx.drawImage(await loadImage(result.buffer), 0, 0)
  const box = computeGeometry(540, 920, settings).window
  const red = (fraction: number) => {
    const point = applyMatrix(windowMatrix(box), {
      x: box.x + box.width * (screen.x + screen.w * fraction),
      y: box.y + box.width * (rect.y + rect.h / 2),
    })
    return ctx.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data[0]
  }
  expect(red(0.3)).toBeLessThan(100)
  expect(red(0.75)).toBeGreaterThan(170)
})

it.each(PHOTOS)('décode le décor %s et sa vignette depuis le paquet local', async (kind) => {
  const read = async (size: 'thumb' | 'full') =>
    loadImage(await readFile(new URL(`../../public/${wallpaperPath(kind, size)}`, import.meta.url)))
  const full = await read('full')
  const thumb = await read('thumb')
  expect(thumb.width).toBe(192)
  expect(full.width / full.height).toBeCloseTo(thumb.width / thumb.height)
  const { buffer } = await render({ input: plain(), settings: { background: kind, frame: 'gallery' }, scale: 1 })
  expect((await loadImage(buffer)).width).toBe(1600)
})

it('sépare le cadrage de la finition, de la caméra et de la lumière', async () => {
  const input = plain()
  const settings = { frame: 'iphone-pro', orientation: 'landscape', grain: 0 } as const
  const changed = { ...settings, finish: 'gold', islandSide: 'right', lighting: 'sun' } as const
  expect(await inspect(input, settings)).toEqual(await inspect(input, changed))
  const before = await render({ input, settings, scale: 1 })
  const after = await render({ input, settings: changed, scale: 1 })
  expect(after.buffer.equals(before.buffer)).toBe(false)
})

it.each(['iphone-pro', 'ipad'] as const)('le verre de %s rejoint le métal même sans ombre', (frame) => {
  const { dx, dy } = project({ rotateX: 47, rotateY: -18, rotateZ: -19 })
  const depth = DEPTH[frame]
  const h = mockupAspect(frame, 2, 'portrait') * 1000
  const ctx = createCanvas(2400, 4700).getContext('2d')
  ctx.scale(2, 2)
  phoneBody(ctx as unknown as CanvasRenderingContext2D, frame, h, METALS.silver, 2, 0, dx * depth, dy * depth)
  const strip = ctx.getImageData(1000, Math.floor(2 * (h - 30)), 1, 60).data
  expect(Math.min(...strip.filter((_, i) => i % 4 === 3))).toBe(255)
})

it.each(STAGES)('charge le studio %s et sa miniature, avec et sans fond autour', async (frame) => {
  const thumb = await loadImage(await readFile(new URL('../../public/' + wallpaperPath(frame, 'thumb'), import.meta.url)))
  expect(thumb.width).toBe(320)
  const input = plain()
  const sources = isMultiStage(frame) ? { shots: STUDIO_DEVICES[frame].map(() => ({ input })) } : { input }
  const front = await render({ ...sources, settings: { frame, ratio: '4:3', background: 'solid' }, scale: 1 })
  const same = await render({ ...sources, settings: { frame, ratio: 'auto', rotateX: 39, padding: 0.21 }, scale: 1 })
  expect(same.buffer.equals(front.buffer)).toBe(true)
  expect((await inspect(input, { frame, ratio: '1:1' })).canvas).toEqual({ width: 1600, height: 1600 })
})

it('de face, la base s’élargit progressivement depuis la charnière sans déborder du cadrage', () => {
  const h = Math.round(mockupAspect('macbook-pro', 0.625, 'auto') * 1000)
  const ctx = createCanvas(1200, h + 30).getContext('2d')
  ctx.translate(100, 0)
  laptop(ctx as unknown as CanvasRenderingContext2D, h, METALS.silver, 1, 0, 0, 0)
  const edges = (y: number) => {
    const row = ctx.getImageData(0, y, 1200, 1).data.filter((_, i) => i % 4 === 3)
    return [row.findIndex((a) => a > 127), row.findLastIndex((a) => a > 127)]
  }
  expect(edges(72)).toEqual([100, 1099])
  const [hinge, back] = edges(h - 34)
  const [left, right] = edges(h - 10)
  expect(hinge).toBeCloseTo(100, -1)
  expect(back).toBeCloseTo(1099, -1)
  expect(left).toBeGreaterThan(60)
  expect(left).toBeLessThan(80)
  expect(left + right).toBe(1199)
})

it.each([-20, 20])('la jonction plateau–flanc est opaque à 3×, sans ombre, en vue %d°', (rotateY) => {
  const { dx, dy } = project({ rotateX: -16, rotateY, rotateZ: 0 })
  const ctx = createCanvas(12, 72).getContext('2d')
  // Petite fenêtre sur la ligne de jonction, à mi-chemin entre les prises et le coin avant.
  ctx.scale(3, 3)
  ctx.translate(rotateY > 0 ? -143 : -853, -777)
  laptop(ctx as unknown as CanvasRenderingContext2D, 689.5, METALS.silver, 3, 0, dx * 12, dy * 12)
  const strip = ctx.getImageData(0, 0, 12, 72).data
  expect(Math.min(...strip.filter((_, i) => i % 4 === 3))).toBe(255)
})

it.each([-20, 20])('la jonction des deux tranches se ferme sous le coin avant à %d°', (rotateY) => {
  const { dx, dy } = project({ rotateX: -16, rotateY, rotateZ: 0 })
  const ctx = createCanvas(9, 6).getContext('2d')
  ctx.scale(3, 3)
  ctx.translate(rotateY > 0 ? -247 : -750, -902)
  laptop(ctx as unknown as CanvasRenderingContext2D, 689.5, METALS.silver, 3, 0, dx * 12, dy * 12)
  const strip = ctx.getImageData(0, 0, 9, 6).data
  expect(Math.min(...strip.filter((_, i) => i % 4 === 3))).toBe(255)
})

it('en vue haute, le capot cache sa tranche supérieure et la base masque les patins', () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'macbook-pro' as const, rotateX: -38, shadow: 0 }
  const { window: box, width, height } = computeGeometry(1440, 900, settings)
  const ctx = createCanvas(width, height).getContext('2d')
  ctx.transform(...windowMatrix(box))
  renderMockup(ctx as unknown as CanvasRenderingContext2D, box, settings.frame, settings, () => {})
  const silhouette = (at: number) => {
    const x = Math.round(box.x + at * box.width)
    return ctx.getImageData(x, 0, 1, height).data.filter((_, i) => i % 4 === 3)
  }
  const middle = silhouette(0.5)
  const top = applyMatrix(windowMatrix(box), { x: width / 2, y: box.y }).y
  expect(top - middle.findIndex((a) => a > 127)).toBeLessThan(box.width * 0.005)
  for (const x of [0.1, 0.9]) {
    expect(silhouette(x).findLastIndex((a) => a > 127)).toBe(middle.findLastIndex((a) => a > 127))
  }
})

it.each(['duet', 'tandem'] as const)('isole la capture iPhone et son masque dans %s', async frame => {
  const settings = { ...DEFAULT_SETTINGS, frame, format: 'png' as const }
  const main = plain()
  const mobile = createCanvas(720, 1280)
  const ink = mobile.getContext('2d')
  ink.fillStyle = '#00e810'
  ink.fillRect(0, 0, mobile.width, mobile.height)
  const input = mobile.toBuffer('image/png')
  const { phone } = await inspect(input, settings)
  if (!phone) throw new Error('Repère iPhone absent')
  const { screen } = phone
  const rect = { x: screen.x + screen.w * .4, y: screen.y + screen.h * .4, w: screen.w * .2, h: screen.h * .2 }
  const layers = [{ kind: 'redaction', redaction: 'solid', rect }]
  const result = await render({ shots: [{ input: main }, { input, layers }], settings, scale: 1 })
  const ctx = createCanvas(result.width, result.height).getContext('2d')
  ctx.drawImage(await loadImage(result.buffer), 0, 0)
  const { windows } = computeGeometry(540, 920, settings)
  const pixel = (slot: number, x: number) => {
    const box = windows[slot]!
    const point = applyMatrix(windowMatrix(box), {
      x: box.x + box.width * (screen.x + screen.w * x),
      y: box.y + box.width * (screen.y + screen.h / 2),
    })
    return ctx.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data
  }
  expect(pixel(0, .5)[0]).toBeGreaterThan(200)
  expect(pixel(1, .5)[1]).toBeLessThan(80)
  expect(pixel(1, .7)[1]).toBeGreaterThan(200)
  expect(pixel(1, .7)[0]).toBeLessThan(110)
  await expect(render({ settings, input })).rejects.toThrow('two shots')
  await expect(render({ settings, shots: [{ input }, { input }, { input }] })).rejects.toThrow('two shots')
})

it.each(['patio', 'canopy', 'signal'] as const)('projette chaque source et ses masques dans %s', async frame => {
  const settings = { ...DEFAULT_SETTINGS, frame, format: 'png' as const }
  const sources = ['#ff0000', '#00ff00', '#0000ff'].map(color => {
    const canvas = createCanvas(700, 900)
    const ink = canvas.getContext('2d')
    ink.fillStyle = color
    ink.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toBuffer('image/png')
  })
  const info = await inspect(sources[0], settings)
  if (!info.tablet || !info.phone) throw new Error('Repères incomplets')
  const screens = [info.screen, info.tablet.screen, info.phone.screen]
  const shots = screens.map((screen, slot) => {
    const rect = { x: screen.x + screen.w * .4, y: screen.y + screen.h * .4, w: screen.w * .2, h: screen.h * .2 }
    return { input: sources[slot]!, layers: [{ kind: 'redaction', redaction: 'solid', rect }] }
  })
  const result = await render({ settings, shots, scale: 1 })
  const ctx = createCanvas(result.width, result.height).getContext('2d')
  ctx.drawImage(await loadImage(result.buffer), 0, 0)
  const { windows } = computeGeometry(700, 900, settings)
  for (const [slot, box] of windows.entries()) {
    const screen = screens[slot]!
    const pixel = (x: number) => {
      const point = applyMatrix(windowMatrix(box), {
        x: box.x + box.width * (screen.x + screen.w * x),
        y: box.y + box.width * (screen.y + screen.h / 2),
      })
      return ctx.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data
    }
    expect(pixel(.5)[slot]).toBeLessThan(80)
    expect(pixel(.7)[slot]).toBeGreaterThan(200)
    expect(pixel(.7)[(slot + 1) % 3]).toBeLessThan(110)
  }
  await expect(render({ settings, shots: shots.slice(1) })).rejects.toThrow('three shots')
  await expect(render({ settings, shots: [...shots, shots[0]!] })).rejects.toThrow('three shots')
})

it('inspect et le rendu appliquent les trois cadrages du même studio', async () => {
  const settings = { ...DEFAULT_SETTINGS, frame: 'patio' as const, format: 'png' as const }
  const canvas = createCanvas(1600, 1000)
  const ink = canvas.getContext('2d')
  for (const [i, color] of ['#ff0000', '#00ff00', '#0000ff'].entries()) {
    ink.fillStyle = color
    ink.fillRect(i * 534, 0, 534, 1000)
  }
  const input = canvas.toBuffer('image/png')
  const left = { zoom: 2, x: 0, y: .5 }
  const middle = { fit: 'contain' as const, zoom: 2, x: 0, y: 0 }
  const right = { zoom: 3, x: 1, y: .5 }
  const main = await inspect(input, settings, left)
  const { tablet } = await inspect(input, settings, middle)
  const { phone } = await inspect(input, settings, right)
  if (!tablet || !phone) throw new Error('Repères absents')
  expect(main.source.w).toBeCloseTo(800)
  expect(tablet.source.w).toBeCloseTo(1600)
  expect(phone.source.x + phone.source.w).toBeCloseTo(1600)
  expect(phone.source.w).toBeCloseTo(1000 * (9 / 19.5) / 3)
  const shots = [left, middle, right].map(pan => ({ input, pan }))
  const result = await render({ settings, shots, scale: 1 })
  const ctx = createCanvas(result.width, result.height).getContext('2d')
  ctx.drawImage(await loadImage(result.buffer), 0, 0)
  const { windows } = computeGeometry(1600, 1000, settings)
  for (const [i, { screen }] of [main, tablet, phone].entries()) {
    const box = windows[i]!
    const point = applyMatrix(windowMatrix(box), {
      x: box.x + box.width * (screen.x + screen.w / 2),
      y: box.y + box.width * (screen.y + screen.h / 2),
    })
    const pixel = ctx.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data
    expect(pixel[i]).toBeGreaterThan(200)
    expect(pixel[(i + 1) % 3]).toBeLessThan(110)
  }
})
