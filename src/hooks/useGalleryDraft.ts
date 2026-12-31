import { useEffect, useMemo, useRef, useState } from 'react'
import { isSupportedImage, loadImage } from '../lib/image.ts'
import { m } from '../lib/i18n/index.ts'
import { isMultiStage, studioGroup } from '../lib/wallpapers.ts'
import type { Snapshot } from '../lib/history.ts'
import type { Choice } from '../lib/mockups/catalog.ts'
import { assignSource, insertSources, studioSlots } from '../lib/mockups/slots.ts'
import { galleryScene, gallerySnapshot, type Trial } from '../lib/mockups/trial.ts'
import type { Pan, Shot, StudioSources } from '../types.ts'
import { buildShots } from './useShots.ts'

/** Les imports restent provisoires jusqu'à la validation. Le document reprend
 *  alors la propriété des URL, y compris pour les annulations ultérieures. */
function usePendingShots() {
  const [added, setAdded] = useState<Shot[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const urls = useRef(new Set<string>())
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    const pending = urls.current
    return () => {
      mounted.current = false
      pending.forEach(url => URL.revokeObjectURL(url))
    }
  }, [])

  const add = async (files: File[]) => {
    if (!files.length || loading) return
    setLoading(true)
    setError('')
    const images: HTMLImageElement[] = []
    try {
      for (const file of files) {
        if (!isSupportedImage(file)) throw new Error(m.messages.image.unsupportedFormat(file.type))
        images.push(await loadImage(file))
        if (!mounted.current) return
      }
      const shots = buildShots(images, files.map(file => file.name.replace(/\.[a-z0-9]+$/i, '')))
      for (const image of images) urls.current.add(image.src)
      setAdded(current => [...current, ...shots])
      return shots
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : m.messages.input.openFailed)
    } finally {
      for (const image of images) if (!urls.current.has(image.src)) URL.revokeObjectURL(image.src)
      if (mounted.current) setLoading(false)
    }
  }
  return { added, loading, error, add, keep: () => urls.current.clear() }
}

function useGalleryPicker(add: (files: File[], slot?: number) => Promise<void>) {
  const file = useRef<HTMLInputElement>(null)
  const target = useRef<number | undefined>(undefined)
  const open = (slot?: number) => {
    if (!file.current) return
    target.current = slot
    file.current.multiple = slot === undefined
    file.current.click()
  }
  const onChange = () => {
    if (!file.current) return
    void add(Array.from(file.current.files ?? []), target.current)
    file.current.value = ''
  }
  return { open, file, onChange }
}

function useCrops() {
  const [pans, setPans] = useState<ReadonlyMap<string, Pan>>(new Map())
  const crop = (id: string, pan?: Pan) => setPans(current => {
    const next = new Map(current)
    if (pan) next.set(id, pan)
    else next.delete(id)
    return next
  })
  return { pans, crop }
}

export function useGalleryDraft(base: Trial, frame: Choice, onAccept: (snapshot: Snapshot) => void) {
  const uploads = usePendingShots()
  const { pans, crop } = useCrops()
  const [screens, setScreens] = useState<StudioSources>({})
  const [solo, setSolo] = useState(base.active.id)
  const [focus, setFocus] = useState(base.active.id)
  const [dragged, setDragged] = useState<string | null>(null)
  const order = useMemo(() => [...base.order, ...uploads.added], [base.order, uploads.added])
  const active = order.find(shot => shot.id === solo) ?? base.active
  const { scene } = base
  const members = useMemo(() => [...base.members, ...uploads.added.map(shot => shot.id)], [base.members, uploads.added])
  const trial = useMemo(() => ({ scene, members, order, active, screens, pans }), [scene, members, order, active, screens, pans])
  const preview = useMemo(() => galleryScene(trial, frame), [trial, frame])
  const inputs = preview.shots
  const slots = isMultiStage(frame) ? studioSlots(inputs, frame, preview.composition.screens) : inputs
  const selected = inputs.find(shot => shot.id === focus) ?? inputs[0]
  const assign = (slot: number, id: string) => {
    if (uploads.loading) return
    if (isMultiStage(frame)) {
      setScreens(current => ({ ...current, [studioGroup(frame)]: assignSource(slots, slot, id) }))
    } else setSolo(id)
    setFocus(id)
  }
  const add = async (files: File[], slot?: number) => {
    const fresh = await uploads.add(files)
    if (!fresh) return
    if (isMultiStage(frame) && slot !== undefined) {
      setScreens(current => ({ ...current, [studioGroup(frame)]: insertSources(slots, slot, fresh) }))
    }
    if (!isMultiStage(frame) && scene.composition.layout === 'single') setSolo(fresh[0].id)
    setFocus(fresh[0].id)
  }
  const picker = useGalleryPicker(add)
  const accept = () => {
    if (uploads.loading) return
    const changed = frame !== scene.settings.frame || uploads.added.length || inputs.some(shot => pans.has(shot.id))
    const initial = isMultiStage(frame) ? studioSlots(scene.shots, frame, scene.composition.screens) : scene.shots
    const reassigned = slots.some((shot, i) => shot?.id !== initial[i]?.id)
    if (changed || reassigned) {
      const snapshot = gallerySnapshot(trial, frame)
      onAccept({ ...snapshot, gallery: { from: base.active.id, to: selected.id } })
      uploads.keep()
    }
  }
  return { trial, preview, slots, selected, assign, add, picker, crop, accept, setFocus,
    dragged, setDragged, loading: uploads.loading, error: uploads.error }
}

export type GalleryDraft = ReturnType<typeof useGalleryDraft>
