import { it, expect } from 'vitest'
import { createCanvas } from '@napi-rs/canvas'
import { inspect, render } from '../api.ts'
import { parseScene } from '../../src/lib/spec.ts'
import { decodeShots } from '../images.ts'
import { ImageCache } from '../../src/lib/image-cache.ts'
import { checkCanvas } from '../bounds.ts'

const input = createCanvas(32, 32).toBuffer('image/png')
const mask = { kind: 'redaction', rect: { x: .1, y: 4, w: .2, h: .1 } }
const scene = (layers: unknown[]) => ({ shots: [{ input, layers }] })

it('conserve le masque d’une page longue et refuse un masque incomplet ou tronqué', () => {
  expect(parseScene(scene([mask])).shots[0].layers[0].rect).toEqual(mask.rect)
  expect(() => parseScene(scene([{ ...mask, rect: { ...mask.rect, h: 0 } }]))).toThrow(/redaction/)
  expect(() => parseScene(scene([...Array(64).fill({ kind: 'box' }), mask]))).toThrow(/64/)
  expect(() => parseScene(scene([{ ...mask, rect: { ...mask.rect, y: Infinity } }]))).toThrow(/redaction/)
})

it('ne perd pas les calques d’une scène ambiguë', async () => {
  await expect(render({ input, ...scene([mask]) })).rejects.toThrow(/shots/)
  await expect(render({ input, layers: [mask] })).rejects.toThrow(/shots/)
  await expect(render(scene([{ ...mask, rect: { ...mask.rect, y: .2, h: .000001 } }]))).rejects.toThrow(/redaction/)
})

it('refuse une sortie démesurée avant de créer le canvas', () => {
  expect(() => checkCanvas(4800, 30000)).toThrow(/canvas/i)
  expect(() => checkCanvas(1600, 32768)).toThrow(/canvas/i)
  expect(() => checkCanvas(1600, 16384, 'webp')).toThrow(/PNG/)
  expect(() => checkCanvas(1600, 16383, 'webp')).not.toThrow()
  expect(() => checkCanvas(4800, 6000)).not.toThrow()
})

it('limite les décodages de la scène, y compris les buffers', async () => {
  await expect(decodeShots([input, input], { bytes: input.length, pixels: 5000 })).rejects.toThrow(/bytes/)
  await expect(decodeShots([input, input], { bytes: 5000, pixels: 1400 })).rejects.toThrow(/pixels/)
  await expect(inspect('nonexistent.png')).rejects.toThrow(/lire/)
})

it('mutualise les décodages et évince les images anciennes par poids', async () => {
  const cache = new ImageCache<string, { naturalWidth: number; naturalHeight: number }>(32)
  let calls = 0
  const get = (key: string) => cache.load(key, async () => {
    calls++
    return { naturalWidth: 2, naturalHeight: 2 }
  })
  await Promise.all([get('a'), get('a'), get('b')])
  await get('a')
  await get('c')
  expect(calls).toBe(3)
  expect(cache.get('a')).toBeDefined()
  expect(cache.get('b')).toBeUndefined()
  await expect(cache.load('d', async () => { throw Error('decode') })).rejects.toThrow('decode')
  await get('d')
  expect(calls).toBe(4)
})
