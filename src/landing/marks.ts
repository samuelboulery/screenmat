import type { Geometry } from '../lib/render.ts'
import type { Palette } from '../types.ts'
import { paperPose, pigments } from './paper.ts'

/** Les feuilles de couleur n’existent que le temps du geste. Leur position
 * initiale tient dans la capture, même pour un téléphone au format portrait. */
export function createFan(host: HTMLElement, palette: Palette, geometry: Geometry) {
  const colors = pigments(palette)
  const width = 100 / colors.length
  const leaves = colors.map(color => {
    const leaf = document.createElement('i')
    leaf.style.width = width + '%'
    leaf.style.left = (100 - width) / 2 + '%'
    leaf.style.backgroundColor = color
    return leaf
  })
  host.replaceChildren(...leaves)
  const startX = Math.min(1, .9 * geometry.window.width * leaves.length / geometry.width)
  const startY = .9 * geometry.window.height / geometry.height
  return (time: number) => {
    leaves.forEach((leaf, index) => {
      const pose = paperPose(time, index, leaves.length)
      const sx = startX + (1 - startX) * pose.height
      const sy = startY + (1 - startY) * pose.height
      leaf.style.transform = `translate(${pose.x * 100}%,${pose.y * 100}%) rotate(${pose.angle}deg) scale(${sx},${sy})`
    })
  }
}
