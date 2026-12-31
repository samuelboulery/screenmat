import { m } from './i18n/index.ts'
import { ImageCache } from './image-cache.ts'
import { STAGES, type Stage } from '../types.ts'
import { isPhoto, isStage, PHOTOS, wallpaperPath, type Wallpaper } from './wallpapers.ts'

/** Types acceptés à l'import. Le presse-papier de macOS produit du PNG, les
 *  captures partagées arrivent souvent en JPEG ou WebP. */
const ACCEPTED = /^image\/(png|jpeg|webp|gif|avif)$/

/** Le watermark accepte en plus le SVG : c'est un logo, pas un screenshot. */
const ACCEPTED_MARK = /^image\/(png|jpeg|webp|svg\+xml)$/

export function isSupportedImage(blob: Blob): boolean {
  return ACCEPTED.test(blob.type)
}

export function isSupportedMark(blob: Blob): boolean {
  return ACCEPTED_MARK.test(blob.type)
}

/**
 * Charge un blob en HTMLImageElement. L'URL objet n'est révoquée que dans le
 * chemin d'erreur : les vignettes de l'interface réutilisent `image.src`, et la
 * révoquer casserait leur affichage.
 */
export function loadImage(blob: Blob): Promise<HTMLImageElement> {
  if (!isSupportedImage(blob) && !isSupportedMark(blob)) {
    return Promise.reject(new Error(m.messages.image.unsupportedFormat(blob.type)))
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()

    image.onload = () => {
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        URL.revokeObjectURL(url)
        reject(new Error(m.messages.image.empty))
        return
      }
      resolve(image)
    }

    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(m.messages.image.decodeFailed))
    }

    image.src = url
  })
}

// Les vignettes restent indépendantes des originaux que l'éditeur et la
// galerie se partagent. Les images évincées peuvent être redécodées hors ligne.
const originals = new ImageCache<string, HTMLImageElement>()
const thumbs = new ImageCache<string, HTMLImageElement>()
const compressed = new Map<string, Promise<Blob>>()

type Size = 'full' | 'thumb'
const cache = (size: Size) => size === 'full' ? originals : thumbs

export function loadedWallpaper(kind: Wallpaper | Stage, size: Size): HTMLImageElement | undefined {
  return cache(size).get(wallpaperPath(kind, size))
}

function sceneBytes(kind: Wallpaper | Stage, priority: 'auto' | 'low') {
  const path = wallpaperPath(kind, 'full')
  const known = compressed.get(path)
  if (known) return known
  const blob = fetch('/' + path, { priority, mode: 'same-origin' }).then(response => {
    if (!response.ok) throw new Error(m.messages.image.wallpaperFailed(kind))
    return response.blob()
  }).catch((error: unknown) => {
    compressed.delete(path)
    throw error
  })
  compressed.set(path, blob)
  return blob
}

export function loadWallpaper(kind: Wallpaper | Stage, size: Size): Promise<HTMLImageElement> {
  const path = wallpaperPath(kind, size)
  return cache(size).load(path, async () => {
    if (size === 'full' && (isPhoto(kind) || isStage(kind))) {
      try {
        const image = await loadImage(await sceneBytes(kind, 'auto'))
        // Les décors ne sont peints que dans un canvas. Leur src ne sert plus.
        URL.revokeObjectURL(image.src)
        return image
      } catch {
        compressed.delete(path)
        throw new Error(m.messages.image.wallpaperFailed(kind))
      }
    }
    return new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error(m.messages.image.wallpaperFailed(kind)))
      image.src = '/' + path
    })
  })
}

/** Au premier accès à la galerie, conserver les WebP compressés pour la
 *  session, deux transferts à la fois. Un échec est retenté à la réouverture. */
let warming: Promise<void[]> | undefined
export function warmScenes() {
  if (warming) return
  const scenes = [...STAGES, ...PHOTOS]
  const warn = (error: unknown) => console.warn('[screenmat]', error)
  for (const kind of scenes) void loadWallpaper(kind, 'thumb').catch(warn)
  const pending = scenes.values()
  async function next() {
    for (const kind of pending) await sceneBytes(kind, 'low').catch(warn)
  }
  warming = Promise.all([next(), next()]).finally(() => { warming = undefined })
}

/** Charge une dataURL (watermark stocké dans un style). */
export function loadDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(m.messages.image.watermarkUnreadable))
    image.src = dataUrl
  })
}

export function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error(m.messages.image.readFailed))
    reader.readAsDataURL(blob)
  })
}

/** Vignette JPEG légère pour l'historique : la grille en affiche des dizaines,
 *  il ne faut surtout pas y charger le rendu plein format. 240 px couvre la
 *  tuile de 208 px de la grille, y compris sur un écran dense. */
export function makeThumbnail(source: CanvasImageSource, width = 240): string {
  const canvas = document.createElement('canvas')
  const ratio = sourceHeight(source) / sourceWidth(source)
  canvas.width = width
  canvas.height = Math.max(1, Math.round(width * ratio))

  const context = canvas.getContext('2d')
  if (!context) return ''

  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.7)
}

function sourceWidth(source: CanvasImageSource): number {
  if (source instanceof HTMLImageElement) return source.naturalWidth
  if (source instanceof HTMLCanvasElement) return source.width
  return 1
}

function sourceHeight(source: CanvasImageSource): number {
  if (source instanceof HTMLImageElement) return source.naturalHeight
  if (source instanceof HTMLCanvasElement) return source.height
  return 1
}

/** Tous les fichiers image d'un DataTransfer (drop ou paste). */
export function pickImages(items: DataTransferItemList | FileList | null): File[] {
  if (!items) return []

  const files: File[] = []
  for (const item of Array.from(items as ArrayLike<DataTransferItem | File>)) {
    const file = item instanceof File ? item : item.getAsFile()
    if (file && isSupportedImage(file)) files.push(file)
  }
  return files
}

/** Premier fichier image seulement — pour le watermark et le fond. */
export function pickImage(items: DataTransferItemList | FileList | null): File | null {
  return pickImages(items)[0] ?? null
}
