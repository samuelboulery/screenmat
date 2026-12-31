import { lstat, open, stat } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import type { RenderResult } from './api.ts'

/** Toutes les entrées locales du document restent protégées, y compris les
 *  captures secondaires, le fond et le filigrane. */
export function specInputs(spec: Record<string, unknown>): string[] {
  const shots = Array.isArray(spec.shots) ? spec.shots : []
  const watermark = spec.watermark as { path?: unknown } | undefined
  return [...shots.map((shot: { input?: unknown } | null) => shot?.input), spec.input, spec.background, watermark?.path]
    .filter((path): path is string => typeof path === 'string' && path.trim().length > 0)
    .map(path => path.trim())
}

async function existing(path: string, follow = false) {
  try {
    return await (follow ? stat : lstat)(path, { bigint: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** Le CLI accepte de remplacer ses exports. Comparer les identités avant
 *  toute troncature protège aussi les entrées désignées par un autre nom. */
export async function writeOutput(path: string, result: RenderResult, inputs: string[]) {
  const extension = extname(path).toLowerCase()
  if (extension && extension !== '.' + result.format) {
    throw new Error(`Output extension must match the encoded format (.${result.format}). Check --format.`)
  }
  const conflict = new Error('Output would overwrite an input')
  if (inputs.some(input => resolve(input) === resolve(path))) throw conflict
  const target = await existing(path)
  if (target) {
    if (!target.isFile()) throw new Error('Output must be a regular file')
    for (const input of inputs) {
      const source = await existing(input, true)
      if (source && target.dev === source.dev && target.ino === source.ino) throw conflict
    }
  }

  const file = await open(path, target ? 'r+' : 'wx', 0o600)
  try {
    if (target) {
      const current = await file.stat({ bigint: true })
      if (current.dev !== target.dev || current.ino !== target.ino) throw conflict
      await file.truncate(0)
    }
    await file.writeFile(result.buffer)
  } finally {
    await file.close()
  }
}
