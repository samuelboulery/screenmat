/**
 * La garde d'écriture du serveur MCP. Elle vit à part parce qu'elle porte une
 * décision, et que `mcp.ts` ne doit rester qu'une enveloppe.
 *
 * Le CLI et le serveur MCP ne sont pas la même frontière : `--out` écrit là où
 * l'utilisateur le dit — c'est le contrat de n'importe quel outil en ligne de
 * commande. Côté MCP, c'est un modèle distant qui choisit le chemin, et une
 * erreur de sa part écraserait un fichier que personne ne lui a désigné.
 */
import { realpath, writeFile } from 'node:fs/promises'
import { basename, dirname, relative, resolve, sep } from 'node:path'

/**
 * Le dossier sous lequel le serveur accepte d'écrire. Par défaut celui du
 * screenshot fourni : « screenmat écrit à côté de la capture qu'on lui a
 * donnée ». Sans screenshot — une capture d'URL —, le dossier courant du
 * serveur. `SCREENMAT_OUT` le déplace, comme `SCREENMAT_STYLES` le fait pour
 * les styles.
 */
export function writeRoot(input?: string): string {
  const fallback = input === undefined ? process.cwd() : dirname(resolve(input))
  return resolve(process.env.SCREENMAT_OUT ?? fallback)
}

/**
 * Résout le chemin demandé sous `root`, ou jette. Un chemin absolu comme un
 * `../..` sortent tous deux de la racine, et `resolve` les ramène à une forme
 * normalisée avant la comparaison — c'est ce qui permet de la faire par
 * préfixe sans se faire contourner par un `..` au milieu.
 */
export function resolveUnder(root: string, wanted: string): string {
  const target = resolve(root, wanted)
  // `/` finit déjà par le séparateur : `root + sep` donnerait `//`.
  const prefix = root.endsWith(sep) ? root : root + sep
  if (target !== root && !target.startsWith(prefix)) {
    throw new Error(
      `\`output\` doit rester sous ${root} — reçu ${target}. Passer un chemin relatif, ou élargir avec SCREENMAT_OUT.`,
    )
  }
  return target
}

/**
 * Valide le `output` d'un modèle et en force l'extension sur le format produit.
 * Aucun segment ne commence par un point (`.git/hooks/x`, `a\\.cache.png`,
 * `..`), `\` valant séparateur comme `/` : un chemin caché ou un hook ne
 * s'écrit pas, quelle que soit l'extension demandée.
 */
export function checkedOutput(wanted: string, extension: string): string {
  if (wanted.split(/[/\\]/).some((segment) => segment !== '.' && segment.startsWith('.'))) {
    throw new Error(`\`output\` ne doit contenir aucun segment commençant par un point — reçu ${wanted}.`)
  }
  return `${wanted.replace(/\.[^./\\]*$/, '')}.${extension}`
}

/** Nombre de suffixes tentés avant d'abandonner.
 *  ponytail: plafond fixe et boucle qui retente. Un compteur persisté irait
 *  plus vite au 100ᵉ rendu du même screenshot — cas qui n'arrive pas. */
export const MAX_SUFFIX = 100

/**
 * Écrit sans jamais écraser : `wx` échoue si le fichier existe, on suffixe
 * alors `-2`, `-3`… Renvoie le chemin réellement écrit — re-rendre deux fois le
 * même screenshot reste un geste normal, et le modèle apprend le vrai chemin
 * par la valeur de retour.
 */
export async function writeNew(path: string, data: Uint8Array): Promise<string> {
  const dot = path.lastIndexOf('.')
  const hasExtension = dot > path.lastIndexOf(sep)
  const stem = hasExtension ? path.slice(0, dot) : path
  const extension = hasExtension ? path.slice(dot) : ''

  for (let n = 1; n <= MAX_SUFFIX; n++) {
    const candidate = n === 1 ? path : `${stem}-${n}${extension}`
    try {
      await writeFile(candidate, data, { flag: 'wx', mode: 0o600 })
      return candidate
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') throw cause
    }
  }

  throw new Error(`${MAX_SUFFIX} fichiers existent déjà sous ${path} — en supprimer, ou passer un autre \`output\`.`)
}

/** Refuser un sous-dossier redirigé par lien symbolique. La racine elle-même
 *  peut être un alias système, comme /var sur macOS. */
export async function writeUnder(root: string, wanted: string, data: Uint8Array): Promise<string> {
  const target = resolveUnder(root, wanted)
  const parent = dirname(target)
  const [base, directory] = await Promise.all([realpath(root), realpath(parent)])
  if (directory !== resolveUnder(base, relative(root, parent))) {
    throw new Error('Output directory must not contain a symbolic link')
  }
  const created = await writeNew(resolve(directory, basename(target)), data)
  return resolve(parent, basename(created))
}
