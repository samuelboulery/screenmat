import { useCallback, useEffect, useRef, useState } from 'react'
import { nextId } from '../lib/annotate.ts'
import { copyScene, exportScene, humanSize, renderedThumbnail, sceneFilename } from '../lib/export.ts'
import { m } from '../lib/i18n/index.ts'
import { isStage } from '../lib/wallpapers.ts'
import { isMockup } from '../lib/mockups/geometry.ts'
import { loadImage, makeThumbnail } from '../lib/image.ts'
import type { HistoryEntry, Scene } from '../types.ts'

/** Durée de l'état « Copied » sur le bouton, avant retour à l'état initial. */
const COPIED_MS = 1400

export type ExportState = {
  /** Nom de fichier et poids du dernier export réussi. */
  status: string | null
  error: string | null
  copied: boolean
  exportScene: (scene: Scene, scale: number) => Promise<void>
  copyScene: (scene: Scene, scale: number) => Promise<void>
  fail: (message: string) => void
}

/**
 * Export et copie. Chaque export réussi laisse une trace dans l'historique :
 * on y stocke aussi le screenshot d'origine, sans quoi « réouvrir » ne
 * rouvrirait qu'une image plate.
 */
export function useExport(
  remember: (entry: HistoryEntry) => Promise<void>,
  styleId: string | null,
): ExportState {
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  // Deux copies rapprochées armaient deux minuteurs concurrents, et le dernier
  // survivait au démontage.
  const statusTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(statusTimer.current), [])
  const copiedTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  const run = useCallback(
    async (scene: Scene, scale: number) => {
      setError(null)
      try {
        const blob = await exportScene(scene, scale)
        // Le nom affiché doit être celui du fichier réellement écrit.
        const name = sceneFilename(scene, scale)
        setStatus(`${name} — ${humanSize(blob.size)}`)
        window.clearTimeout(statusTimer.current)
        statusTimer.current = window.setTimeout(() => setStatus(null), 3500)
        await archive(scene, scale, blob, styleId, remember)
      } catch (cause: unknown) {
        setStatus(null)
        setError(
          cause instanceof Error
            ? cause.message
            : m.messages.export.failed,
        )
      }
    },
    [remember, styleId],
  )

  const copy = useCallback(async (scene: Scene, scale: number) => {
    setError(null)
    try {
      await copyScene(scene, scale)
      setCopied(true)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS)
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : m.messages.export.copyFailed,
      )
    }
  }, [])

  return { status, error, copied, exportScene: run, copyScene: copy, fail: setError }
}

/** Construire la miniature à partir de l’export pour conserver tous les masques. */
async function thumbnail(blob: Blob): Promise<string> {
  const print = await loadImage(blob)
  try {
    return makeThumbnail(print)
  } finally {
    URL.revokeObjectURL(print.src)
  }
}

export async function archive(
  scene: Scene,
  scale: number,
  blob: Blob,
  styleId: string | null,
  remember: (entry: HistoryEntry) => Promise<void>,
): Promise<void> {
  const shot = scene.shots[0]
  if (!shot) return

  // L'image est déjà en mémoire derrière une URL objet : la relire ne coûte
  // aucun accès réseau, c'est le blob local qui revient.
  const source = await fetch(shot.image.src).then((response) => response.blob())

  const studio = isStage(scene.settings.frame) || isMockup(scene.settings.frame) ? {
    composition: { ...scene.composition, screens: undefined },
    others: await Promise.all(scene.shots.slice(1).map(item => fetch(item.image.src).then(response => response.blob()))),
    shots: scene.shots.map(({ name, layers, pan, placement }) => ({ name, layers, pan, placement })),
  } : undefined
  await remember({
    id: nextId('export'),
    createdAt: Date.now(),
    name: shot.name,
    ratio: scene.settings.ratio,
    scale,
    bytes: blob.size,
    storedBytes: blob.size + source.size + (studio?.others.reduce((sum, item) => sum + item.size, 0) ?? 0),
    settings: scene.settings,
    styleId: styleId ?? undefined,
    thumbnail: renderedThumbnail(blob) ?? await thumbnail(blob),
    studio,
    blob,
    source,
  })
}
