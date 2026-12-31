import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { isMultiStage, studioGroup } from '../lib/wallpapers.ts'
import { studioSlots } from '../lib/mockups/slots.ts'
import MockupGallery from './MockupGallery.tsx'
import type { Snapshot } from '../lib/history.ts'
import Workspace from './Workspace.tsx'
import Solo from './Solo.tsx'
import type { LayersPanelProps } from './LayersPanel.tsx'
import ImagesPanel from './ImagesPanel.tsx'
import Inspector from './Inspector.tsx'
import Preview, { type Editing } from './Preview.tsx'
import type { Point } from '../lib/annotate.ts'
import { rememberToolStyle } from '../lib/tool-style.ts'
import { toolForKey, type Tool } from '../lib/tools.ts'
import { displayOrder, findAnnotation } from '../lib/tree.ts'
import type { NodePatch } from '../hooks/useShots.ts'
import type {
  Annotation,
  AnnotationKind,
  Composition,
  FractionRect,
  OutputMode,
  Pan,
  Placement,
  QueueItem,
  Scene,
  Settings,
  Shot,
} from '../types.ts'

const ANNOTATION_KIND: Record<Tool, AnnotationKind | 'select'> = {
  SEL: 'select',
  TXT: 'text',
  NUM: 'badge',
  ARR: 'arrow',
  LIN: 'line',
  BOX: 'box',
  ELL: 'ellipse',
  RDC: 'redaction',
}

export type EditorScreenProps = {
  scene: Scene
  shots: readonly Shot[]
  activeShotId: string
  /** Membres de la composition, en mode combiné. */
  members: readonly string[]
  mode: OutputMode
  /** État de chaque image dans le lot en cours d'export. */
  queue: readonly QueueItem[]
  selectedLayerIds: readonly string[]
  /** La section « Style » de l'inspecteur, quand un style est appliqué. */
  style: ReactNode
  /** Vrai sous 1000 px : l'inspecteur se replie en feuille. */
  narrow: boolean
  /** Dimensions de sortie, affichées sous le canvas. */
  output: { width: number; height: number } | null
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onNewSession: () => void
  /** Touches nues de l'édition, à poser sur le canvas — voir `useShortcuts`. */
  onKeys: (event: React.KeyboardEvent) => void
  onAcceptGallery: (snapshot: Snapshot) => void
  onChange: (patch: Partial<Settings>) => void
  onCompose: (patch: Partial<Composition>) => void
  onPlace: (shotId: string, patch: Partial<Placement>) => void
  onPan: (shotId: string, pan: Pan, travel: Point) => void
  onMode: (mode: OutputMode) => void
  onActivate: (id: string) => void
  onToggleMember: (id: string) => void
  onReorderShots: (from: number, to: number) => void
  onAddShot: () => void
  onCaptureTab?: () => void
  onPickBackgroundImage: () => void
  onCreateAnnotation: (shotId: string, kind: AnnotationKind, rect: FractionRect) => string
  onPatchAnnotation: (shotId: string, id: string, patch: Partial<Annotation>) => void
  onPatchNode: (shotId: string, id: string, patch: NodePatch) => void
  onTranslateLayers: (shotId: string, ids: readonly string[], dx: number, dy: number) => void
  onDuplicateLayers: (shotId: string, ids: readonly string[], offset?: number) => string[]
  onDeleteLayers: (shotId: string, ids: readonly string[]) => void
  onMoveLayer: (shotId: string, id: string, direction: 'up' | 'down') => void
  onMoveLayers: (shotId: string, ids: readonly string[], parentId: string | null, index: number) => void
  onGroupLayers: (shotId: string, ids: readonly string[]) => void
  onUngroupLayer: (shotId: string, groupId: string) => void
  onSelectLayers: (shotId: string | null, ids: readonly string[], additive: boolean) => void
}

/**
 * L'espace de travail unique : les images et leurs calques à gauche, le canvas
 * au centre avec ses outils au-dessus, l'inspecteur à droite. Séparé ou
 * combiné, une image ou vingt, c'est le même écran.
 */
export default function EditorScreen(props: EditorScreenProps) {
  const { scene, shots } = props
  const { frame } = scene.settings
  const [galleryOpen, setGalleryOpen] = useState(false)
  /** L'outil reste en main après un tracé : `Escape` ou `V` le rendent. */
  const [tool, setTool] = useState<Tool>('SEL')
  const [editing, setEditing] = useState<Editing | null>(null)
  /** Point d'ancrage d'une sélection de plage (⇧-clic dans le panneau). */
  const anchor = useRef<string | null>(null)

  /* Le chrome d'annotation — cadres, poignées, caret — ne se dessine que quand
     il a quelque chose à dire : un calque sélectionné, ou un instrument de tracé
     en main. Avec `SEL` et rien de sélectionné, l'état par défaut, le canvas
     montre exactement ce que l'export produira — ce que garantissait l'ancien
     mode Compose — et `Escape` y ramène en un geste. Le `Preview` tient déjà
     cette règle : sans `selectedIds`, il n'affiche ni cadre ni poignée. */

  // Largeur d'une fenêtre à l'échelle 1 : l'inspecteur en a besoin pour
  // afficher l'élévation en pixels plutôt qu'en fraction abstraite.
  const windowWidth = useMemo(() => scene.shots[0]?.image.naturalWidth ?? 0, [scene.shots])
  // L'image de tête donne son rapport à la fenêtre : paysage, elle couche un iPhone.
  const lead = scene.shots[0]?.image
  const landscape = lead ? lead.naturalWidth > lead.naturalHeight : false

  const activeShot = shots.find((shot) => shot.id === props.activeShotId) ?? shots[0] ?? null

  const { onCreateAnnotation, onDeleteLayers, onPatchAnnotation, onSelectLayers, onKeys } = props

  /** Un réglage fait à l'inspecteur devient le style de son outil : le prochain
   *  calque du même type le reprend. Les poignées du canvas n'y écrivent pas —
   *  étirer un groupe change des tailles qu'on n'a pas choisies. */
  const patchAnnotation = useCallback(
    (shotId: string, id: string, patch: Partial<Annotation>) => {
      const shot = shots.find((item) => item.id === shotId)
      const annotation = shot ? findAnnotation(shot.layers, id) : null
      if (annotation) rememberToolStyle(annotation.kind, patch)
      onPatchAnnotation(shotId, id, patch)
    },
    [shots, onPatchAnnotation],
  )

  /** Touches nues propres à l'éditeur, avant celles de l'app : le choix d'un
   *  outil, et le dernier cran d'`Escape` — sortir de la saisie (géré par le
   *  champ), puis désélectionner (l'app), puis revenir à la sélection. */
  const keys = useCallback(
    (event: React.KeyboardEvent) => {
      const bare = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
      const picked = bare ? toolForKey(event.key) : null
      if (picked) {
        event.preventDefault()
        setTool(picked)
        return
      }
      if (event.key === 'Escape' && props.selectedLayerIds.length === 0 && tool !== 'SEL') {
        event.preventDefault()
        setTool('SEL')
        return
      }
      onKeys(event)
    },
    [onKeys, props.selectedLayerIds.length, tool],
  )

  /** Fin de saisie : un label resté vide ne laisse pas de calque fantôme. */
  const closeEdit = useCallback(
    (next: Editing | null) => {
      const previous = editing
      setEditing(next)
      if (!previous || previous.id === next?.id) return
      const shot = shots.find((item) => item.id === previous.shotId)
      const annotation = shot ? findAnnotation(shot.layers, previous.id) : null
      if (annotation && !annotation.text.trim()) onDeleteLayers(previous.shotId, [previous.id])
    },
    [editing, shots, onDeleteLayers],
  )

  const createAnnotation = useCallback(
    (shotId: string, kind: AnnotationKind, rect: FractionRect) => {
      const id = onCreateAnnotation(shotId, kind, rect)
      if (kind === 'text') setEditing({ shotId, id, caret: 0 })
      return id
    },
    [onCreateAnnotation],
  )

  /** ⇧-clic dans le panneau : la plage se lit dans l'ordre affiché, que seul
   *  l'arbre connaît. */
  const selectLayers = useCallback(
    (ids: string[], additive: boolean, range: boolean) => {
      const shotId = activeShot?.id ?? null
      const start = anchor.current

      if (range && start && activeShot) {
        const order = displayOrder(activeShot.layers)
        const from = order.indexOf(start)
        const to = order.indexOf(ids[0])
        if (from >= 0 && to >= 0) {
          onSelectLayers(shotId, order.slice(Math.min(from, to), Math.max(from, to) + 1), false)
          return
        }
      }

      anchor.current = ids[0] ?? null
      onSelectLayers(shotId, ids, additive)
    },
    [activeShot, onSelectLayers],
  )

  const layers: LayersPanelProps = {
    shot: activeShot,
    selectedIds: props.selectedLayerIds,
    onSelect: selectLayers,
    onPatch: (id, patch) => activeShot && props.onPatchNode(activeShot.id, id, patch),
    onMove: (ids, parentId, index) =>
      activeShot && props.onMoveLayers(activeShot.id, ids, parentId, index),
  }
  const images = (pick: (next: Tool) => void) => {
    if (shots.length === 1 && activeShot && !isMultiStage(frame)) {
      return <Solo shot={activeShot} layers={layers} tool={tool} onPick={pick}
        onNew={props.onNewSession} onAdd={props.onAddShot} onCapture={props.onCaptureTab} />
    }
    return (
      <ImagesPanel
        studio={isMultiStage(frame) ? {
          frame,
          inputs: studioSlots(scene.shots, frame, scene.composition.screens),
          assign: (ids) => props.onCompose({ screens: { ...scene.composition.screens, [studioGroup(frame)]: ids } }),
        } : undefined}
        shots={shots}
        activeId={props.activeShotId}
        members={props.members}
        mode={props.mode}
        queue={props.queue}
        onMode={props.onMode}
        onActivate={props.onActivate}
        onToggleMember={props.onToggleMember}
        onReorder={props.onReorderShots}
        onAdd={props.onAddShot}
        onCaptureTab={props.onCaptureTab}
        onNewSession={props.onNewSession}
        layers={layers}
      />
    )
  }
  const preferences = (
    <Inspector
      onDeselect={() => props.onSelectLayers(null, [], false)}
      style={props.style}
      layer={
        props.selectedLayerIds.length > 0
          ? {
              shot: activeShot,
              selectedIds: props.selectedLayerIds,
              onPatch: patchAnnotation,
              onDelete: props.onDeleteLayers,
              onMove: props.onMoveLayer,
              onGroup: props.onGroupLayers,
              onUngroup: props.onUngroupLayer,
            }
          : null
      }
      document={{
        settings: scene.settings,
        composition: scene.composition,
        palette: scene.palette,
        windowWidth,
        landscape,
        combined: props.mode === 'combined',
        activeShot,
        onChange: props.onChange,
        onCompose: props.onCompose,
        onPlace: props.onPlace,
        onBrowse: () => setGalleryOpen(true),
        onPickBackgroundImage: props.onPickBackgroundImage,
      }}
    />
  )

  return (
    <Workspace editor={props} tool={tool} onPick={setTool} images={images} preferences={preferences}>
      <Preview
        scene={scene}
        onKeys={keys}
        tool={ANNOTATION_KIND[tool]}
        selectedIds={props.selectedLayerIds}
        selectedShotId={props.activeShotId}
        editing={editing}
        onCreate={createAnnotation}
        onSelect={(shotId, ids, additive) => {
          anchor.current = ids[0] ?? null
          props.onSelectLayers(shotId, ids, additive)
        }}
        onTranslate={props.onTranslateLayers}
        onDuplicate={(shotId, ids) => props.onDuplicateLayers(shotId, ids, 0)}
        onPlace={props.onPlace}
        onPan={props.onPan}
        onPatch={onPatchAnnotation}
        onEdit={closeEdit}
        onEditText={(shotId, id, text) => onPatchAnnotation(shotId, id, { text })}
      />
      {galleryOpen && activeShot && (
        <MockupGallery scene={scene} order={shots} members={props.members} active={activeShot}
          onAccept={props.onAcceptGallery} onClose={() => setGalleryOpen(false)} />
      )}
    </Workspace>
  )
}
