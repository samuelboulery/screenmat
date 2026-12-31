import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { loadImage, type Image } from '@napi-rs/canvas'
import type { ImageSource } from '../src/lib/spec.ts'

export const imageBudget = () => ({ bytes: 128 * 1024 * 1024, pixels: 100_000_000 })

async function read(source: ImageSource, budget: ReturnType<typeof imageBudget>): Promise<Uint8Array> {
  const limit = new Error('Scene exceeds the input bytes limit')
  if (typeof source !== 'string') {
    if (source.byteLength > budget.bytes) throw limit
    budget.bytes -= source.byteLength
    return source
  }
  const file = await open(source, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const info = await file.stat()
    if (!info.isFile()) throw new Error('Expected a regular file')
    if (info.size > budget.bytes) throw limit
    budget.bytes -= info.size
    // Lire au plus la taille vérifiée même si le fichier grossit entre-temps.
    const data = Buffer.alloc(info.size)
    let offset = 0
    while (offset < data.length) {
      const { bytesRead } = await file.read(data, offset, data.length - offset)
      if (!bytesRead) throw new Error('Incomplete file')
      offset += bytesRead
    }
    return data
  } finally {
    await file.close()
  }
}

function message(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export async function decode(source: ImageSource, budget = imageBudget()): Promise<Image> {
  const where = typeof source === 'string' ? source : 'le buffer fourni'
  let data: Uint8Array
  try {
    data = await read(source, budget)
  } catch (error) {
    throw new Error(`Impossible de lire ${where} : ${message(error)}`)
  }
  try {
    // La taille IHDR des captures PNG est disponible avant l'allocation native.
    const header = Buffer.from(data.buffer, data.byteOffset, Math.min(24, data.byteLength))
    if (header.length === 24 && header.toString('hex', 0, 8) === '89504e470d0a1a0a'
      && header.readUInt32BE(16) * header.readUInt32BE(20) > budget.pixels) {
      throw new Error('Scene exceeds the decoded pixels limit')
    }
    const image = await loadImage(data)
    budget.pixels -= image.naturalWidth * image.naturalHeight
    if (budget.pixels < 0) throw new Error('Scene exceeds the decoded pixels limit')
    return image
  } catch (error) {
    throw new Error(`Impossible de décoder ${where} : ${message(error)}`)
  }
}

/** Deux décodages simultanés au plus. Les captures conservent leur ordre. */
export async function decodeShots(inputs: ImageSource[], budget = imageBudget()): Promise<Image[]> {
  const images: Image[] = []
  for (let i = 0; i < inputs.length; i += 2) {
    const pair = await Promise.all(inputs.slice(i, i + 2).map(input => decode(input, budget)))
    images.push(...pair)
  }
  return images
}
