import { useRef, useState, type DragEvent, type PointerEvent } from 'react'
import { panStart, type Drag } from '../lib/gesture.ts'
import { inWindow, screenBoxAt, type Target } from '../lib/hit.ts'
import type { Geometry, WindowBox } from '../lib/render.ts'
import { panTo } from '../lib/screen.ts'
import { isMultiStage } from '../lib/wallpapers.ts'
import type { Pan, Scene } from '../types.ts'
import type { GalleryDraft } from './useGalleryDraft.ts'

export const SOURCE_TYPE = 'application/x-screenmat-shot'
export type GalleryInteraction = {
  draft: GalleryDraft
  editing: boolean
  focus: (id: string) => void
}

type Gesture = {
  pointer: number
  startX: number
  startY: number
  target: Target
  pan?: Extract<Drag, { mode: 'pan' }>
  previous?: Pan
  moved: boolean
  cropped: boolean
}
type Pointer = PointerEvent<HTMLDivElement>
type Drop = DragEvent<HTMLDivElement>

const slotOf = (box: WindowBox) => box.slot ?? box.shot

/** Les bandes autour de la scène en object-contain sont hors du décor. */
function point(event: Pointer | Drop, geometry: Geometry) {
  const box = event.currentTarget.getBoundingClientRect()
  const scale = Math.min(box.width / geometry.width, box.height / geometry.height)
  return {
    x: geometry.width / 2 + (event.clientX - box.left - box.width / 2) / scale,
    y: geometry.height / 2 + (event.clientY - box.top - box.height / 2) / scale,
  }
}

function hit(scene: Scene, geometry: Geometry, event: Pointer | Drop) {
  const p = point(event, geometry)
  if (p.x < 0 || p.y < 0 || p.x > geometry.width || p.y > geometry.height) return null
  return screenBoxAt(scene, geometry, p)
}

function startGesture(event: Pointer, g: Geometry, interaction: GalleryInteraction) {
  const { draft, editing } = interaction
  const box = hit(draft.preview, g, event)
  if (!box || draft.loading || !event.isPrimary || event.button !== 0) return
  const shot = draft.preview.shots[box.shot]
  if (!shot) {
    if (!(event.target instanceof Element && event.target.closest('button'))) draft.picker.open(slotOf(box))
    return
  }
  const target = { shotId: shot.id, box }
  if (editing) interaction.focus(shot.id)
  const pan = editing ? panStart(draft.preview, g, target, point(event, g)) : null
  event.currentTarget.setPointerCapture(event.pointerId)
  return {
    pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
    target, pan: pan?.mode === 'pan' ? pan : undefined,
    previous: draft.trial.pans.get(shot.id), moved: false, cropped: false,
  }
}

function restore(gesture: Gesture, draft: GalleryDraft) {
  if (gesture.cropped) draft.crop(gesture.target.shotId, gesture.previous)
  gesture.cropped = false
}

function shift(gesture: Gesture, draft: GalleryDraft, g: Geometry, event: Pointer) {
  if (!gesture.pan) return
  const { target: { box }, from, origin, travel, shotId } = gesture.pan
  const a = inWindow(box, from)
  const b = inWindow(box, point(event, g))
  const delta = { x: (b.x - a.x) / box.width, y: (b.y - a.y) / box.width }
  gesture.cropped = true
  draft.crop(shotId, panTo(origin, delta, travel))
}

type Highlight = (slot: number | null) => void

/** Les fichiers du système et les vignettes de la galerie suivent les
 *  mêmes vitres que le pointeur. Le dépôt reste dans le brouillon. */
function dropEvents(draft: GalleryDraft, g: Geometry, highlight: Highlight) {
  const scene = draft.preview
  const multi = isMultiStage(scene.settings.frame)
  const destination = (event: Drop) => {
    event.preventDefault()
    event.stopPropagation()
    if (draft.loading || (!multi && scene.composition.layout !== 'single')) return null
    const types = event.dataTransfer.types
    if (!types.includes('Files') && !types.includes(SOURCE_TYPE)) return null
    const box = hit(scene, g, event)
    return box ? slotOf(box) : null
  }
  return {
    onDragOver(event: Drop) {
      const slot = destination(event)
      highlight(slot)
      event.dataTransfer.dropEffect = slot === null ? 'none' : event.dataTransfer.types.includes(SOURCE_TYPE) ? 'move' : 'copy'
    },
    onDragLeave(event: Drop) {
      if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) highlight(null)
    },
    onDrop(event: Drop) {
      const slot = destination(event)
      highlight(null)
      if (slot === null) return
      const id = event.dataTransfer.getData(SOURCE_TYPE)
      if (id && draft.trial.order.some(shot => shot.id === id)) draft.assign(slot, id)
      else if (event.dataTransfer.files.length) void draft.add(Array.from(event.dataTransfer.files), slot)
    },
  }
}

/** À l'intérieur d'une vitre on recadre. Dès qu'on en sort vers une
 *  autre, la capture retrouve son cadrage d'avant le geste. */
export function useGalleryPan(g: Geometry | null, interaction?: GalleryInteraction) {
  const drag = useRef<Gesture | undefined>(undefined)
  const [hover, highlight] = useState<number | null>(null)
  const [source, setSource] = useState<string | null>(null)
  if (!interaction || !g) return { hover, source }
  const { draft, focus } = interaction
  const multi = isMultiStage(draft.preview.settings.frame)
  const down = (event: Pointer) => {
    if (!drag.current) drag.current = startGesture(event, g, interaction)
    setSource(drag.current?.target.shotId ?? null)
  }
  const move = (event: Pointer) => {
    const gesture = drag.current
    if (!gesture || event.pointerId !== gesture.pointer) return
    if (!gesture.moved && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 4) return
    gesture.moved = true
    const box = hit(draft.preview, g, event)
    if (multi && box?.shot !== gesture.target.box.shot) {
      restore(gesture, draft)
      highlight(box ? slotOf(box) : null)
    } else {
      highlight(null)
      shift(gesture, draft, g, event)
    }
  }
  const stop = (event: Pointer) => {
    const gesture = drag.current
    if (!gesture || event.pointerId !== gesture.pointer) return
    drag.current = undefined
    setSource(null)
    highlight(null)
    if (event.type !== 'pointerup') return restore(gesture, draft)
    const { target } = gesture
    const box = hit(draft.preview, g, event)
    if (multi && box?.shot !== target.box.shot) {
      restore(gesture, draft)
      if (box) draft.assign(slotOf(box), target.shotId)
    } else if (!gesture.moved && box) focus(target.shotId)
  }
  const events = {
    onPointerDown: down, onPointerMove: move, onPointerUp: stop,
    onLostPointerCapture: stop, onPointerCancel: stop,
    ...dropEvents(draft, g, highlight),
  }
  return { events, hover, source: source ?? draft.dragged }
}
