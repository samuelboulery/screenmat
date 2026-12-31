/**
 * Construit le paquet npm : vide `dist-npm/`, compile la porte machine, copie les
 * polices et décors chargés depuis `../public/`. Seul le paquet en a
 * besoin — dans le dépôt, `cli/` tourne tel quel.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'

import { STAGES } from '../src/types.ts'
import { PHOTOS } from '../src/lib/wallpapers.ts'

// Un fichier d'un build précédent partirait sinon dans le tarball.
rmSync('dist-npm', { recursive: true, force: true })
execFileSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.publish.json'], { stdio: 'inherit' })
// Seuls les originaux et les familles enregistrées par le moteur sont utiles.
function copyAssets(folder: string, names: string[]) {
  mkdirSync(`dist-npm/public/${folder}`, { recursive: true })
  for (const name of names) {
    copyFileSync(`public/${folder}/${name}`, `dist-npm/public/${folder}/${name}`)
  }
}
copyAssets('scenes', [...STAGES, ...PHOTOS].map(name => name + '.webp'))
copyAssets('fonts', ['space-grotesk', 'jetbrains-mono'].flatMap(family => [
  family + '-latin.woff2', family + '-latin-ext.woff2', family + '-OFL.txt',
]))
