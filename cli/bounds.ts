import { sceneGeometry } from '../src/lib/render.ts'
import { flatten } from '../src/lib/tree.ts'
import type { Format, Scene } from '../src/types.ts'

export function checkCanvas(width: number, height: number, format: Format = 'png') {
  if (format === 'webp' && Math.max(width, height) > 16383) {
    throw new Error('WebP canvas exceeds 16383 pixels per side. Use PNG or reduce scale.')
  }
  const valid = (value: number) => Number.isSafeInteger(value) && value > 0 && value <= 32767
  if (!valid(width) || !valid(height) || width * height > 100_000_000) {
    throw new Error('Output canvas exceeds 100 MP or 32767 pixels per side. Reduce scale or change the layout.')
  }
}

/** Valider avant l'allocation native, dans le repère du rendu final. */
export function checkGeometry(scene: Scene, scale: number) {
  const { width, height, windows } = sceneGeometry(scene, scale)
  checkCanvas(width, height, scene.settings.format)
  for (const box of windows) {
    const shot = scene.shots[box.shot]!
    for (const layer of flatten(shot.layers, { skipHidden: true })) {
      if (layer.kind !== 'redaction') continue
      const { w, h } = layer.rect
      if (Math.min(Math.abs(w), Math.abs(h)) * box.width < 1) {
        throw new Error('A redaction is smaller than one pixel at this scale')
      }
    }
  }
}
