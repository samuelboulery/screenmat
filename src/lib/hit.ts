/** Ce que le pointeur désigne : quelle fenêtre, quel calque. Logique pure —
 *  aucune dépendance à React ni à un contexte canvas, et donc testable telle
 *  quelle. La preview s'en sert pour router un geste ; le rendu ne la connaît
 *  pas. */
import { hitTest, type Point } from './annotate.ts'
import { applyMatrix, invertMatrix, windowMatrix } from './frame.ts'
import { BASE_HEIGHT, deckEdge, DEPTH, keyboardOffset, project } from './mockups/projection.ts'
import { isMultiStage } from './wallpapers.ts'
import { surface } from './mockups/stages.ts'
import { aperture, isMockup, UNIT } from './mockups/geometry.ts'
import { flatten } from './tree.ts'
import type { Geometry, WindowBox } from './render.ts'
import type { Annotation, Scene } from '../types.ts'

/** La fenêtre visée par un geste, capturée à son début : le brouillon en a
 *  besoin pendant le rendu, où la géométrie de la frame courante n'existe pas
 *  encore. Elle ne bouge pas en cours de geste. */
export type Target = { shotId: string; box: WindowBox }

/** Le point ramené dans l'espace non tourné d'une fenêtre. `windowMatrix` est
 *  la seule description de cette rotation : on l'inverse plutôt que de reposer
 *  une trigonométrie parallèle. */
export function inWindow(box: WindowBox, point: Point): Point {
  return applyMatrix(invertMatrix(windowMatrix(box)), point)
}

/** Le shot dessiné dans la n-ième fenêtre. */
function shotAt(scene: Scene, geometry: Geometry, index: number) {
  return scene.shots[geometry.windows[index]?.shot ?? 0] ?? null
}

function onKeyboard(box: WindowBox, point: Point) {
  if (!box.pose) return false
  const { dx, dy } = project({ ...box.pose, rotateY: box.rotateY })
  const depth = DEPTH['macbook-pro']
  const k = box.width / UNIT
  const deck = keyboardOffset(dx * depth, dy * depth, box.height / k, box.pose.opening)
  const y = (point.y - box.y - box.height) / k + BASE_HEIGHT
  if (y < 0 || y > deck.y + deck.rim * deck.scale) return false
  // À cette hauteur, la tranche s'étend du bord supérieur à son congé.
  const top = Math.min(1, y / deck.y)
  const bottom = Math.max(0, (y - BASE_HEIGHT) / (deck.y + deck.rim * deck.scale - BASE_HEIGHT))
  const left = deckEdge(deck, -1), right = deckEdge(deck, 1)
  const x = (point.x - box.x) / k
  return x >= Math.min(left * top, left * bottom) && x <= UNIT + Math.max(right * top, right * bottom)
}

function contains(box: Pick<WindowBox, 'x' | 'y' | 'width' | 'height'>, local: Point): boolean {
  return (
    local.x >= box.x &&
    local.x <= box.x + box.width &&
    local.y >= box.y &&
    local.y <= box.y + box.height
  )
}

/** Dans la galerie, seule une vitre (ou le papier) est interactive.
 *  Le décor et le clavier ne désignent jamais une capture par défaut. */
export function screenBoxAt(scene: Scene, geometry: Geometry, point: Point): WindowBox | null {
  const { frame } = scene.settings
  for (let i = geometry.windows.length - 1; i >= 0; i--) {
    const box = geometry.windows[i]
    const area = box.stage ? surface(box, box.stage) : isMockup(frame) ? aperture(frame, box) : null
    if (!area || !contains(area, inWindow(box, point))) continue
    return box
  }
  return null
}

export function screenAt(scene: Scene, geometry: Geometry, point: Point): Target | null {
  const box = screenBoxAt(scene, geometry, point)
  const shot = box && scene.shots[box.shot]
  return box && shot ? { shotId: shot.id, box } : null
}

/**
 * Fenêtre visée par un tracé : celle qui contient le point, la plus en avant
 * d'abord ; à défaut celle du shot sélectionné. Le repli compte — un tracé
 * commencé dans le vide doit atterrir quelque part, sinon le geste se perd.
 */
export function windowAt(
  scene: Scene,
  geometry: Geometry | null,
  point: Point,
  selectedShotId?: string | null,
): Target | null {
  if (!geometry) return null

  for (let index = geometry.windows.length - 1; index >= 0; index -= 1) {
    const box = geometry.windows[index]
    const local = inWindow(box, point)
    if (box.stage && isMultiStage(box.stage)) {
      if (!contains(surface(box, box.stage), local)) continue
      const shot = shotAt(scene, geometry, index)
      return shot ? { shotId: shot.id, box } : null
    }
    if (contains(box, box.stage ? point : local) || (scene.settings.frame === 'macbook-pro' && onKeyboard(box, local))) {
      const shot = shotAt(scene, geometry, index)
      if (shot) return { shotId: shot.id, box }
    }
  }

  const fallback = geometry.windows.findIndex(
    (box) => scene.shots[box.shot]?.id === (selectedShotId ?? scene.shots[0]?.id),
  )
  const index = fallback >= 0 ? fallback : 0
  const shot = shotAt(scene, geometry, index)
  return shot ? { shotId: shot.id, box: geometry.windows[index] } : null
}

/**
 * Le calque sous le pointeur, toutes fenêtres confondues. Masqués et
 * verrouillés sont hors d'atteinte : c'est tout l'intérêt du cadenas.
 */
export function layerAt(
  scene: Scene,
  geometry: Geometry | null,
  point: Point,
): { annotation: Annotation; target: Target } | null {
  if (!geometry) return null

  for (let index = geometry.windows.length - 1; index >= 0; index -= 1) {
    const box = geometry.windows[index]
    const shot = shotAt(scene, geometry, index)
    if (!shot) continue
    const reachable = flatten(shot.layers, { skipHidden: true, skipLocked: true })
    const local = inWindow(box, point)
    // Seuls les masques sont découpés par la vitre. Une flèche ou un texte
    // peuvent en sortir, mais le masque rogné ne doit pas viser l'autre écran.
    const outside = box.stage && isMultiStage(box.stage) && !contains(surface(box, box.stage), local)
    const visible = outside ? reachable.filter(layer => layer.kind !== 'redaction') : reachable
    const hit = hitTest(visible, local, box)
    if (hit) return { annotation: hit, target: { shotId: shot.id, box } }
  }
  return null
}
