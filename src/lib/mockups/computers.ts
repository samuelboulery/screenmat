import { curvedBase, keyboard, plate } from './keyboard.ts'
import { BASE_HEIGHT, DECK_LENGTH, deckEdge, keyboardOffset } from './projection.ts'
import { contact, lens, linear, panel, shadow, type Context, type Metal } from './materials.ts'
import { MODELS, UNIT } from './geometry.ts'

/** Face usinée. Les deux arêtes polies renvoient la lumière à des angles
 *  différents. Le centre de la tranche reste satiné. */
function aluminium(ctx: Context, m: Metal, x: number, width: number) {
  return linear(ctx, x, 0, width, 0, [
    [0, m[1]], [0.004, m[4]], [0.01, m[5]], [0.021, m[2]], [0.065, m[4]],
    [0.24, m[3]], [0.57, m[4]], [0.87, m[3]], [0.959, m[2]], [0.983, m[4]],
    [0.992, m[2]], [1, m[0]],
  ])
}

/** Semelle du portable, du joint de charnière aux patins en caoutchouc. */
function keyboardBase(ctx: Context, h: number, m: Metal) {
  const y = h - BASE_HEIGHT
  for (const x of [65, 860]) {
    panel(ctx, '#19191a', x, h - 6, 75, 6, 3)
    panel(ctx, '#3c3b39', x + 5, h - 3, 63, 1)
  }

  panel(ctx, m[0], 0, y, UNIT, 29, [1.5, 1.5, 22, 22])
  panel(ctx, aluminium(ctx, m, 0, UNIT), 0, y, UNIT, 28.5, [1.5, 1.5, 22, 22])
  const curvature = linear(ctx, 0, y, 0, 28.5, [
    [0, '#ffffffbb'], [0.085, '#ffffff26'], [0.24, '#ffffff00'], [0.46, '#04020b0c'],
    [0.61, '#04020b22'], [0.9, '#04020b99'], [1, '#04020bea'],
  ])
  panel(ctx, curvature, 0, y, UNIT, 28.5, [1.5, 1.5, 22, 22])

  // Évidement de la prise de doigt, fraisé au milieu de l'arête avant.
  const recess = linear(ctx, 421, 0, 158, 0, [
    [0, m[3]], [0.035, m[0]], [0.1, m[2]], [0.84, m[2]], [0.97, m[1]], [1, m[4]],
  ])
  panel(ctx, m[5], 421, y, 158, 8.5, [0, 0, 8, 8])
  panel(ctx, recess, 421, y, 158, 7.7, [0, 0, 8, 8])
  panel(ctx, linear(ctx, 0, y, 0, 7.7, [[0, '#0000009c'], [1, '#00000000']]), 421, y, 158, 7.7, [0, 0, 8, 8])
}

export function laptop(ctx: Context, h: number, m: Metal, k: number, shade: number,
  dx: number, dy: number, opening = 0) {
  const lid = h - BASE_HEIGHT + 1
  const deck = keyboardOffset(dx, dy, h, opening)
  shadow(ctx, k, shade * 0.25, 30, 17, () => panel(ctx, '#131315', 0, 0, UNIT, lid, 18))
  panel(ctx, aluminium(ctx, m, 0, UNIT), dx, dy, UNIT, lid, [20, 20, 5, 5])
  panel(ctx, m[1], 0, 0, UNIT, lid, [20, 20, 5, 5])
  panel(ctx, linear(ctx, 0, 0, UNIT, lid, [
    [0, m[5]], [0.18, m[3]], [0.52, m[4]], [0.8, m[2]], [1, m[4]],
  ]), 0.6, 0.6, UNIT - 1.2, lid - 1, [19.4, 19.4, 4, 4])
  panel(ctx, '#020203', 2.4, 2.4, UNIT - 4.8, lid - 3, [17.6, 17.6, 3, 3])
  panel(ctx, '#0c0c0e', 3.8, 4, UNIT - 7.6, lid - 8, [16, 16, 2, 2])
  panel(ctx, '#141416', 3.8, lid - 12, UNIT - 7.6, 10)
  const y = h - BASE_HEIGHT
  const front = () => {
    ctx.translate(UNIT / 2 + deck.x, y + deck.y)
    ctx.scale(deck.scale, deck.scale)
    ctx.translate(-UNIT / 2, -y)
  }
  ctx.save()
  front()
  contact(ctx, 1090, y + deck.rim, 54, shade * 0.46)
  contact(ctx, 1010, y + deck.rim - 2, 15, shade)
  ctx.restore()
  shadow(ctx, k, shade * 0.47, 21, 14, () => plate(ctx, deck, y, m[1]))
  if (opening) curvedBase(ctx, m, y, deck)
  const side = deckEdge(deck, deck.x > 0 ? -1 : 1)
  if (side * deck.x > 0 && !opening) flank(ctx, m, y, side, deck.y)
  keyboard(ctx, m, y, deck)
  if (opening) return
  ctx.save()
  front()
  keyboardBase(ctx, h, m)
  ctx.restore()
}

/** La tranche est verticale. Les connecteurs suivent la profondeur de la
 *  machine et conservent leur position quand la caméra change de côté. */
function flank(ctx: Context, m: Metal, y: number, x: number, length: number) {
  // Congé qui joint l'arrondi du bord avant à la face latérale.
  const corner = x > 0 ? x : x + UNIT
  const front = y + length
  const sign = Math.sign(x)
  ctx.beginPath()
  ctx.moveTo(corner - x * 0.07, front + 27 - length * 0.07)
  ctx.lineTo(corner, front)
  ctx.lineTo(corner + sign * 22, front + 29)
  ctx.quadraticCurveTo(corner - sign * 3, front + 30, corner - x * 0.07, front + 27 - length * 0.07)
  ctx.closePath()
  ctx.fillStyle = linear(ctx, corner, front + 6, 0, 23, [[0, m[2]], [0.61, m[1]], [1, m[0]]])
  ctx.fill()
  ctx.save()
  ctx.transform(x / DECK_LENGTH, length / DECK_LENGTH, 0, 1, x > 0 ? 0 : UNIT, y)
  const side = linear(ctx, 0, 0, 0, 28, [
    [0, m[4]], [0.09, m[2]], [0.65, m[1]], [1, m[0]],
  ])
  // Recouvrir le dessous du plateau : ses deux extrémités débordent
  // légèrement et l'anticrénelage de deux arêtes jointives laisse un filet.
  panel(ctx, side, 0, -2.5, DECK_LENGTH, 29.5, [1, 1, 12, 4])
  for (const [at, width] of x > 0 ? [[61, 43], [131, 30], [175, 30], [236, 12]] : [[64, 46], [144, 30], [215, 83]]) {
    panel(ctx, m[3], at, 6, width, 13, 6)
    panel(ctx, '#0f0f11', at, 6, width, 11, 5)
    if (width === 30) panel(ctx, m[2], at + 6, 11, width - 12, 2, 1)
  }
  ctx.restore()
}

export function notch(ctx: Context) {
  const y = MODELS['macbook-pro'].y
  ctx.fillStyle = '#0c0c0e'
  ctx.beginPath()
  ctx.moveTo(449, y - 1)
  ctx.quadraticCurveTo(454, y, 454, y + 4)
  ctx.lineTo(454, y + 11)
  ctx.quadraticCurveTo(454, y + 17, 460, y + 17)
  ctx.lineTo(540, y + 17)
  ctx.quadraticCurveTo(546, y + 17, 546, y + 11)
  ctx.lineTo(546, y + 4)
  ctx.quadraticCurveTo(546, y, 551, y - 1)
  ctx.fill()
  lens(ctx, 500, y + 4.5, 4.1)
  panel(ctx, '#151517', 478, y + 3.5, 5, 2, 1)
}

function stand(ctx: Context, h: number, m: Metal) {
  const y = h - MODELS.studio.bottom
  // Pied en L, le coude reçoit la lumière réfléchie par le plateau.
  const stem = linear(ctx, 0, y, 0, h - y, [
    [0, m[0]], [0.15, m[1]], [0.38, m[2]], [0.66, m[3]],
    [0.75, m[4]], [0.8, m[3]], [0.83, m[2]], [0.9, m[4]], [1, m[5]],
  ])
  panel(ctx, m[1], 407, y, 186, h - y - 26)
  panel(ctx, stem, 408, y, 184, h - y - 26)
  panel(ctx, '#ffffff59', 408, y, 1.2, h - y - 26)
  ctx.beginPath()
  ctx.moveTo(407, h - 32)
  ctx.lineTo(593, h - 32)
  ctx.lineTo(609, h - 7)
  ctx.lineTo(391, h - 7)
  ctx.closePath()
  ctx.fillStyle = linear(ctx, 0, h - 32, 0, 25, [[0, m[2]], [0.41, m[3]], [1, m[4]]])
  ctx.fill()
  panel(ctx, m[0], 391, h - 8, 218, 8, [0, 0, 4, 4])
  panel(ctx, aluminium(ctx, m, 391, 218), 391, h - 8, 218, 7.2, [0, 0, 3.5, 3.5])
  panel(ctx, m[5], 392, h - 8, 216, 1)
}

export function display(ctx: Context, h: number, m: Metal, k: number, shade: number, dx: number, dy: number) {
  const body = h - MODELS.studio.bottom + MODELS.studio.x
  contact(ctx, 780, h - 9, 100, 0.32 * shade)
  contact(ctx, 510, h, 47, 0.54 * shade)
  contact(ctx, 285, h, 16, shade)
  shadow(ctx, k, shade * 0.66, 6, 3, () => panel(ctx, '#090809', 393, h - 7, 214, 7, 2))
  stand(ctx, h, m)
  shadow(ctx, k, shade * 0.24, 35, 18, () => panel(ctx, '#101012', 0, 0, UNIT, body, 15))
  const edge = linear(ctx, 0, 0, 0, body, [
    [0, m[5]], [0.04, m[3]], [0.42, m[2]], [0.91, m[3]], [0.98, m[2]], [1, m[0]],
  ])
  panel(ctx, edge, dx, dy, UNIT, body, 15)
  panel(ctx, m[1], 0, 0, UNIT, body, 15)
  panel(ctx, aluminium(ctx, m, 0, UNIT), 0.7, 0.7, 998.6, body - 1.4, 14.3)
  panel(ctx, '#020203', 2.6, 2.6, 994.8, body - 5.2, 12.4)
  panel(ctx, linear(ctx, 0, 0, 0, body, [[0, '#151516'], [0.62, '#08080a'], [1, '#111113']]),
    3.7, 3.7, 992.6, body - 7.4, 11.3)
  lens(ctx, 500, MODELS.studio.y / 2, 4.2)
}
