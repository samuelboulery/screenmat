/** Après sets.py, architecture.py et spaces.py dans le même dossier de travail :
 *    pnpm exec node docs/assets/sets.ts /tmp 3200
 *    pnpm exec node docs/assets/sets.ts /tmp 2400 desk loft stone slate
 *  Conserver ensemble les prises de vue et les cotes de leur caméra. */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'

type Plane = [number, number, number, number, number, number]
type Camera = [number, number, number, Plane, ...[number, number, Plane][]]
const [, , source, width, ...names] = process.argv
const sets: Record<string, Plane> = JSON.parse(await readFile(join(source, 'sets.json'), 'utf8'))
const spaces: Record<string, Camera> = JSON.parse(await readFile(join(source, 'spaces.json'), 'utf8'))
const cameras = [...Object.keys(sets), ...Object.keys(spaces)]
for (const name of names.length ? names : cameras) {
  const shot = await loadImage(join(source, name + '-' + width + '.png'))
  if (shot.width !== Number(width) || shot.height * 4 !== shot.width * 3) throw new Error(name)
  const thumb = cameras.includes(name) ? 320 : 192
  for (const size of [shot.width, thumb]) {
    const canvas = createCanvas(size, size * 0.75)
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(shot, 0, 0, canvas.width, canvas.height)
    const path = join('public/scenes', size === thumb ? 'thumbs' : '', name + '.webp')
    await writeFile(path, canvas.encodeSync('webp', size === thumb ? 87 : 95))
  }
}

const lines = ['// Généré par docs/assets/sets.ts depuis la caméra de chaque scène Blender.', 'export const SHOTS = {']
for (const [name, [span, pitch, roll, w, h, x]] of Object.entries(sets)) {
  lines.push(`  ${name}: { span: ${span}, pitch: ${pitch}, roll: ${roll}, w: ${w}, h: ${h}, x: ${x} },`)
}
for (const [name, [span, w, h, axes, ...others]] of Object.entries(spaces)) {
  const planes = others.map(([width, height, basis]) =>
    `{ w: ${width}, h: ${height}, x: 0, axes: [${basis.join(', ')}] }`)
  const secondary = planes.length ? `, others: [\n    ${planes.join(',\n    ')},\n  ]` : ''
  lines.push(`  ${name}: { span: ${span}, w: ${w}, h: ${h}, x: 0, axes: [${axes.join(', ')}]${secondary} },`)
}
lines.push('} as const', '')
await writeFile('src/lib/mockups/calibration.ts', lines.join('\n'))
