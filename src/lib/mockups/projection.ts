import type { FrameStyle, Settings } from '../../types.ts'
import { isHandheld, isMockup, UNIT } from './geometry.ts'

export type Angles = { rotateX: number; rotateY: number; rotateZ: number }

// Ouverture du capot au-delà de l'angle droit. La scène ne stocke que
// l'angle de prise de vue, comme dans les styles déjà enregistrés.
export type Camera = Angles & { opening?: number }

export const FRONT = { rotateX: 0, rotateY: 0, rotateZ: 0 }
export const PRINT_LIMIT = 18

/** La convergence d'une composition ne doit jamais incliner un support fixe.
 *  Garder les angles bruts dans le style permet de revenir au téléphone. */
export function canConverge(frame: FrameStyle) {
  return !isMockup(frame) || isHandheld(frame)
}

export function cameraAngles(settings: Settings, extraY = 0): Camera {
  const { frame, rotateX, rotateY, rotateZ } = settings
  if (canConverge(frame)) return { rotateX, rotateY: rotateY + extraY, rotateZ }
  if (frame === 'print') return { ...FRONT, rotateZ: Math.max(-PRINT_LIMIT, Math.min(PRINT_LIMIT, rotateZ)) }
  if (frame !== 'macbook-pro') return FRONT

  // Une vue latérale se prend au-dessus de la table. Le seuil évite de
  // voir la semelle par en dessous, même pour un ancien style importé.
  const yaw = Math.max(-22, Math.min(22, rotateY))
  const pitch = Math.max(-40, Math.min(-Math.abs(yaw) * 0.5, rotateX))
  const angles = { rotateX: pitch || 0, rotateY: yaw, rotateZ: 0 }
  // En plongée dans l'axe, ouvrir le capot pour garder une incidence de
  // 16° sur la dalle. Les profils et leurs connecteurs restent inchangés.
  const opening = yaw === 0 ? Math.max(0, -pitch - 16) : 0
  return opening ? { ...angles, opening } : angles
}

const radians = (degrees: number) => degrees * Math.PI / 180

/** Projection orthographique Rz · Rx · Ry. Les colonnes X et Y donnent la
 *  matrice de la vitre. Le vecteur de profondeur vers le dos est ramené
 *  dans son repère pour dessiner les tranches sous la même transformation.
 *  Les bornes des curseurs gardent cos(X) et cos(Y) strictement positifs. */
export function project({ rotateX, rotateY, rotateZ, opening = 0 }: Camera) {
  // Dans l'axe, la charnière et le basculement de la caméra partagent X.
  const x = radians(rotateX + opening)
  const y = radians(rotateY)
  const z = radians(rotateZ)
  const cx = Math.cos(x), sx = Math.sin(x)
  const cy = Math.cos(y), sy = Math.sin(y)
  const cz = Math.cos(z), sz = Math.sin(z)
  const a = cz * cy - sz * sx * sy, b = sz * cy + cz * sx * sy
  const c = -sz * cx, d = cz * cx
  const dx = -Math.tan(y), dy = Math.tan(x) / cy
  return { a, b, c, d, dx, dy }
}

/** Épaisseur hors tout en millièmes de largeur, appareil tenu debout. */
export const DEPTH = {
  'iphone-pro': 99, 'iphone-se': 95, pixel: 104, ipad: 29,
  'macbook-pro': 12, studio: 32, gallery: 48, print: 0, poster: 0,
}

// Châssis de 312,6 × 221,2 mm, profondeur mesurée depuis la charnière.
export const DECK_LENGTH = 696
export const BASE_HEIGHT = 34

export type Deck = { x: number; y: number; scale: number; rim: number; curve: number }

/** Perspective du plateau dans le repère du capot. Le point principal est
 *  au milieu de l'écran. De face, la charnière est sous cet axe : on voit
 *  donc un peu du clavier. La vue haute rapproche la caméra de la charnière. */
export function keyboardOffset(dx: number, dy: number, height: number, opening = 0): Deck {
  const u = -dx / DEPTH['macbook-pro'], v = -dy / DEPTH['macbook-pro']
  const cos = Math.cos(radians(opening)), sin = Math.sin(radians(opening))
  // La base reste sur la table même quand l'écran s'incline.
  const vertical = cos - v * sin
  const cosine = vertical / Math.hypot(u, v, 1)
  const curve = Math.min(1, opening / 22)
  const distance = (11500 + (1 - cosine) * 125000) * (1 - curve) + 9700 * curve
  const scale = distance / (distance - DECK_LENGTH * cosine)
  const x = DECK_LENGTH * u * scale
  const y = DECK_LENGTH * (v * cos + sin) * scale + (height / 2 - BASE_HEIGHT) * (scale - 1)
  // Le dessous arrondi se dérobe progressivement derrière le bord du plateau.
  const rim = BASE_HEIGHT * vertical * (1 - 0.53 * curve)
  return { x, y, scale, rim, curve }
}

export function deckEdge(deck: Deck, side: -1 | 1) {
  return deck.x + side * (deck.scale - 1) * UNIT / 2
}

/** Encombrement de la vitre, du dos et du bord avant du clavier en unités
 *  de largeur de fenêtre. La charnière rend le portable asymétrique. */
export function projectedSize(settings: Settings, aspect: number, extraY = 0) {
  const frame = settings.frame
  if (!isMockup(frame)) return { width: 1, height: aspect, cx: 0, cy: 0 }
  const camera = cameraAngles(settings, extraY)
  const { a, b, c, d, dx, dy } = project(camera)
  const depth = DEPTH[frame] / UNIT * (isHandheld(frame) ? Math.min(1, aspect) : 1)
  const w = Math.abs(a) + Math.abs(c) * aspect + 2 * depth * Math.abs(a * dx + c * dy)
  const h = Math.abs(b) + Math.abs(d) * aspect + 2 * depth * Math.abs(b * dx + d * dy)
  if (frame !== 'macbook-pro') return { width: w, height: h, cx: 0, cy: 0 }

  const deck = keyboardOffset(dx * DEPTH[frame], dy * DEPTH[frame], aspect * UNIT, camera.opening)
  const x = deck.x / UNIT
  const y = aspect / 2 + (deck.y - BASE_HEIGHT + deck.scale * deck.rim / 2) / UNIT
  const edge = (u: number, v: number, span: number) => {
    const middle = x * u + y * v
    const half = deck.scale * (Math.abs(u) + Math.abs(v) * deck.rim / UNIT) / 2
    const min = Math.min(-span / 2, middle - half)
    const max = Math.max(span / 2, middle + half)
    return { span: max - min, center: (min + max) / 2 }
  }
  const horizontal = edge(a, c, w)
  const vertical = edge(b, d, h)
  return { width: horizontal.span, height: vertical.span, cx: horizontal.center, cy: vertical.center }
}
