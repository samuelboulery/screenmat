import type { Annotation, HistoryEntry, Style } from '../types.ts'
import { m } from './i18n/index.ts'
import { isRecord } from './parse.ts'
import { parseAnnotation } from './spec.ts'

const DB_NAME = 'screenmat'
const DB_VERSION = 2

const STYLES = 'styles'
/** Métadonnées + vignette : ce que la grille d'historique affiche. */
const HISTORY = 'history'
/** Rendu final + screenshot source : lourd, chargé à la demande seulement. */
const BLOBS = 'history-blobs'
/** La capture passée de la landing à l'éditeur : une seule, lue une fois. */
const HANDOFF = 'handoff'
const HANDOFF_ID = 'pending'

/** Au-delà, on prévient et on propose une purge des plus anciens. */
export const QUOTA_WARNING_BYTES = 500 * 1024 * 1024

/** Seule la réouverture charge les images et les calques du studio. */
export type HistoryBlobs = Pick<HistoryEntry, 'blob' | 'source' | 'studio'>
export type HistoryMeta = Omit<HistoryEntry, keyof HistoryBlobs>

let connection: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (connection) return connection

  connection = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error(m.messages.storage.noIndexedDb))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STYLES)) db.createObjectStore(STYLES, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(HISTORY)) {
        db.createObjectStore(HISTORY, { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      }
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(HANDOFF)) db.createObjectStore(HANDOFF, { keyPath: 'id' })
    }

    // Un onglet encore ouvert sur l'ancienne version bloque la mise à niveau :
    // sans ce rejet, tout appel attendrait pour toujours.
    request.onblocked = () => reject(new Error(m.messages.storage.blocked))
    request.onsuccess = () => {
      const db = request.result
      // À la prochaine montée de version, céder la place plutôt que la bloquer.
      db.onversionchange = () => {
        db.close()
        connection = null
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error ?? new Error(m.messages.storage.openFailed))
  })
  // Un échec ne se met pas en cache : l'appel suivant retente.
  connection.catch(() => (connection = null))

  return connection
}

function run<T>(
  store: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode)
        const request = action(transaction.objectStore(store))
        // Une écriture n'est acquise qu'au commit : quitter la page juste après
        // un `onsuccess` pourrait l'annuler (le passage vers `/app/`).
        if (mode === 'readwrite') transaction.oncomplete = () => resolve(request.result)
        else request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error(m.messages.storage.failed(store)))
        transaction.onabort = () => reject(transaction.error ?? new Error(m.messages.storage.failed(store)))
      }),
  )
}

/* --- Styles ------------------------------------------------------------- */

export function listStyles(): Promise<Style[]> {
  return run<Style[]>(STYLES, 'readonly', (store) => store.getAll())
}

export function putStyle(style: Style): Promise<unknown> {
  return run(STYLES, 'readwrite', (store) => store.put(style))
}

export function deleteStyle(id: string): Promise<unknown> {
  return run(STYLES, 'readwrite', (store) => store.delete(id))
}

/* --- Historique --------------------------------------------------------- */

/** Les `count` entrées les plus récentes, sans les blobs. */
export async function listHistory(count = 40, before?: number): Promise<HistoryMeta[]> {
  const db = await openDb()

  return new Promise((resolve, reject) => {
    const index = db.transaction(HISTORY, 'readonly').objectStore(HISTORY).index('createdAt')
    const range = before === undefined ? null : IDBKeyRange.upperBound(before, true)
    const request = index.openCursor(range, 'prev')
    const page: HistoryMeta[] = []

    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor || page.length >= count) {
        resolve(page)
        return
      }
      page.push(cursor.value as HistoryMeta)
      cursor.continue()
    }
    request.onerror = () => reject(request.error ?? new Error(m.messages.storage.historyFailed))
  })
}

export async function getHistoryBlobs(id: string): Promise<HistoryBlobs | undefined> {
  // Les premiers duos rangeaient la seconde source dans « duo.phone ».
  type Legacy = { phone: Blob; shots: NonNullable<HistoryBlobs['studio']>['shots'] }
  const data = await run<(HistoryBlobs & { duo?: Legacy }) | undefined>(BLOBS, 'readonly', store => store.get(id))
  if (!data?.duo || data.studio) return data
  return { ...data, studio: { others: [data.duo.phone], shots: data.duo.shots } }
}

/** En cas de quota dépassé, la fiche et toutes ses sources restent solidaires. */
async function updateHistory(write: (meta: IDBObjectStore, blobs: IDBObjectStore) => void): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction([HISTORY, BLOBS], 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error(m.messages.storage.failed(HISTORY)))
    try {
      write(tx.objectStore(HISTORY), tx.objectStore(BLOBS))
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}

export function putHistory(entry: HistoryEntry): Promise<void> {
  const { blob, source, studio, ...meta } = entry
  return updateHistory((history, blobs) => {
    history.put(meta)
    blobs.put({ id: entry.id, blob, source, studio })
  })
}

export function deleteHistory(id: string): Promise<void> {
  return updateHistory((history, blobs) => {
    history.delete(id)
    blobs.delete(id)
  })
}

/** Poids des rendus et sources. Les anciens exports ne comptent que le rendu. Suffisant pour l'avertissement de quota.
 *
 *  ponytail: `getAll()` désérialise aussi les vignettes, qui vivent dans la même
 *  fiche — quelques mégaoctets de base64 pour faire une somme. IndexedDB ne sait
 *  pas projeter un champ : sortir les vignettes vers `BLOBS` s'il faut y gagner,
 *  ce qui est une migration de schéma, pas un réglage. */
export async function historyBytes(): Promise<number> {
  const all = await run<HistoryMeta[]>(HISTORY, 'readonly', (store) => store.getAll())
  return all.reduce((total, entry) => total + (entry.storedBytes ?? entry.bytes), 0)
}

export async function countHistory(): Promise<number> {
  return run<number>(HISTORY, 'readonly', (store) => store.count())
}

/** Supprime les entrées les plus anciennes jusqu'à repasser sous la cible. */
export async function purgeOldest(targetBytes = QUOTA_WARNING_BYTES): Promise<number> {
  const all = await run<HistoryMeta[]>(HISTORY, 'readonly', (store) => store.getAll())
  const sorted = [...all].sort((a, b) => a.createdAt - b.createdAt)

  let total = sorted.reduce((sum, entry) => sum + (entry.storedBytes ?? entry.bytes), 0)
  let removed = 0

  for (const entry of sorted) {
    if (total <= targetBytes) break
    await deleteHistory(entry.id)
    total -= (entry.storedBytes ?? entry.bytes)
    removed += 1
  }

  return removed
}

/* --- Passage landing → éditeur ------------------------------------------ */

export type Handoff = { blob: Blob; name: string; layers?: Annotation[] }

/** Au-delà, une capture jamais reprise n'est plus attendue : pas de surprise
 *  des jours plus tard. */
const HANDOFF_TTL = 5 * 60 * 1000

/** Dépose la capture collée sur la landing, pour `/app/`. Par IndexedDB, jamais
 *  par le réseau ni par l'URL : l'image ne quitte pas le navigateur. */
export function putHandoff(handoff: Handoff): Promise<unknown> {
  return run(HANDOFF, 'readwrite', (store) => store.put({ id: HANDOFF_ID, at: Date.now(), ...handoff }))
}

/** La reprend et l'efface : un rechargement de l'éditeur ne la rouvre pas. */
export async function takeHandoff(): Promise<Handoff | undefined> {
  // Lire et effacer dans la même transaction : deux onglets ne la reçoivent pas tous deux.
  const db = await openDb()
  const found = await new Promise<(Handoff & { at: number }) | undefined>((resolve, reject) => {
    const transaction = db.transaction(HANDOFF, 'readwrite')
    const store = transaction.objectStore(HANDOFF)
    const request = store.get(HANDOFF_ID)
    request.onsuccess = () => {
      if (request.result) store.delete(HANDOFF_ID)
    }
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error ?? new Error(m.messages.storage.handoffFailed))
  })
  if (!found || Date.now() - found.at > HANDOFF_TTL) return undefined
  // Les dépôts antérieurs à Empreinte ne contiennent que l’image.
  const layers = Array.isArray(found.layers) ? found.layers.filter(isRecord).map(layer => parseAnnotation(layer)) : []
  return { blob: found.blob, name: found.name, layers }
}
