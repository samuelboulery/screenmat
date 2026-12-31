import { dot, linear, panel, type Context, type Metal } from './materials.ts'
import { UNIT } from './geometry.ts'
import { DECK_LENGTH, deckEdge, type Deck } from './projection.ts'

/** Enfoncement du clavier, six rangs de touches avec barre d'espace. Le marquage suit la même échelle que la dalle. */
function keys(ctx: Context, scale: number) {
  const rows = [
    'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ●',
    '± 1 2 3 4 5 6 7 8 9 0 - = del',
    'tab Q W E R T Y U I O P [ ] \\',
    'caps A S D F G H J K L : ” return',
    '⇧ Z X C V B N M , . / ⇧',
    'fn ctrl alt cmd _ cmd alt ◀ ▲ ▶',
  ]
  const widths = [[1, 1], [1, 1.5], [1.5, 1], [1.8, 1.7], [2.4, 2.1], [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1]]
  surface(ctx, '#0f1012', scale, 133, 16, 734, 231, 10)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  rows.forEach((text, i) => {
    const labels = text.split(' ')
    const sizes = labels.map((_, j) => i === 5 || !j ? widths[i][j] : j === labels.length - 1 ? widths[i][1] : 1)
    const pitch = 724 / sizes.reduce((n, size) => n + size, 0)
    const y = 21 + i * 37
    ctx.save()
    ctx.translate(500, 0)
    ctx.scale(factor(scale, y + 17), 1)
    ctx.translate(-500, 0)
    let x = 138
    labels.forEach((key, j) => {
      const w = sizes[j] * pitch - 3
      panel(ctx, '#020203', x, y, w, 35, 4)
      panel(ctx, '#46474b', x, y, w, 32, 4)
      panel(ctx, '#232427', x + 0.9, y + 1, w - 1.8, 31, 3.2)
      if (key === '●') {
        dot(ctx, '#0f1011', x + w / 2, y + 16, 13)
        dot(ctx, '#242528', x + w / 2, y + 16, 11)
      } else if (key !== '_') {
        ctx.fillStyle = '#d7d7d8'
        ctx.font = `${key.length > 1 || i === 5 ? 8 : 11}px sans-serif`
        ctx.fillText(key, x + w / 2, y + 16)
      }
      x += sizes[j] * pitch
    })
    ctx.restore()
  })
}

// Dans le plan du clavier, chaque rangée s'élargit vers l'avant.
const factor = (scale: number, y: number) => 1 + (scale - 1) * y / 452

function surface(ctx: Context, paint: string | CanvasGradient, scale: number,
  x: number, y: number, w: number, h: number, r: number) {
  const pos = (u: number, v: number) => 500 + (u - 500) * factor(scale, v)
  const l = pos(x, y), b = pos(x, y + h)
  const right = pos(x + w, y), bottom = pos(x + w, y + h)
  ctx.beginPath()
  ctx.moveTo(l + r, y)
  ctx.lineTo(right - r, y)
  ctx.quadraticCurveTo(right, y, right, y + r)
  ctx.lineTo(bottom, y + h - r)
  ctx.quadraticCurveTo(bottom, y + h, bottom - r, y + h)
  ctx.lineTo(b + r, y + h)
  ctx.quadraticCurveTo(b, y + h, b, y + h - r)
  ctx.lineTo(l, y + r)
  ctx.quadraticCurveTo(l, y, l + r, y)
  ctx.fillStyle = paint
  ctx.fill()
}

export function plate(ctx: Context, deck: Deck, y: number, paint: string | CanvasGradient) {
  ctx.beginPath()
  ctx.moveTo(0, y - 1)
  ctx.lineTo(UNIT, y - 1)
  const left = deckEdge(deck, -1), right = deckEdge(deck, 1)
  const front = y + deck.y + (deck.curve ? 0 : 0.6)
  const radius = 34 * deck.curve
  const t = radius / DECK_LENGTH
  ctx.lineTo(UNIT + right * (1 - t), front - t * deck.y)
  ctx.quadraticCurveTo(UNIT + right, front, UNIT + right - radius, front)
  ctx.lineTo(left + radius, front)
  ctx.quadraticCurveTo(left, front, left * (1 - t), front - t * deck.y)
  ctx.closePath()
  ctx.fillStyle = paint
  ctx.fill()
}

// En plongée, les patins sont derrière le congé inférieur de la coque.
// La même découpe arrondie dessine la face supérieure et son bord visible.
export function curvedBase(ctx: Context, m: Metal, y: number, deck: Deck) {
  const rim = deck.rim * deck.scale
  const front = y + deck.y
  const gloss = linear(ctx, deckEdge(deck, -1), 0, UNIT * deck.scale, 0, [
    [0, m[1]], [0.01, m[3]], [0.022, m[4]], [0.056, m[2]], [0.17, m[3]],
    [0.67, m[3]], [0.946, m[2]], [0.972, m[3]], [1, m[1]],
  ])
  plate(ctx, deck, y + rim, gloss)
  plate(ctx, deck, y + rim, linear(ctx, 0, front, 0, rim, [
    [0, '#10101909'], [0.39, '#09091330'],
    [0.8, '#08081291'], [1, '#040408e6'],
  ]))
  // Le filet de lumière épouse aussi les arrondis aux deux extrémités.
  plate(ctx, deck, y + 1.15, linear(ctx, 0, front, UNIT, 0, [
    [0, '#ffffffbc'], [0.08, '#ffffffcb'], [0.58, '#ffffff75'], [1, '#ffffff9c'],
  ]))
}

function speakers(ctx: Context, scale: number, curve: number) {
  // Une seule empreinte pour les deux grilles de haut-parleurs.
  ctx.beginPath()
  const spacing = 2.5 - 1.17 * curve
  for (const edge of [58, 939 - 22 * spacing]) {
    for (let row = 0; row < 87; row++) {
      for (let col = 0; col < 23; col++) {
        const y = 22 + row * 2.5
        const hole = edge + col * spacing
        const x = 500 + (hole - 500) * factor(scale, y)
        ctx.moveTo(x + 0.76, y)
        ctx.arc(x, y, 0.76, 0, 2 * Math.PI)
      }
    }
  }
  ctx.fillStyle = curve ? '#09090a53' : '#09090a96'
  ctx.fill()
}

/** Le contour rejoint la charnière et les deux coins de la tranche avant.
 *  Le clavier utilise une grille de 1 000 × 452 unités dans ce trapèze. */
export function keyboard(ctx: Context, m: Metal, y: number, deck: Deck) {
  const { x, y: length, scale } = deck
  plate(ctx, deck, y, linear(ctx, 0, y, x * 0.08, length, [
    [0, m[1]], [0.09, m[2]], [0.42, m[3]], [0.91, m[4]], [1, m[3]],
  ]))
  ctx.save()
  ctx.transform(1.1, 0, x / 452, length / 452, -50, y)
  panel(ctx, '#0f0f10', 95, 0, 810, 6, 2)
  speakers(ctx, scale, deck.curve)
  ctx.save()
  const keySpan = 1 + 0.081 * deck.curve
  ctx.translate(500 * (1 - keySpan), 0)
  ctx.scale(keySpan, 1)
  keys(ctx, scale)
  ctx.restore()
  surface(ctx, m[4], scale, 303, 265, 394, 168, 10)
  surface(ctx, m[1], scale, 303, 264, 394, 167, 10)
  surface(ctx, linear(ctx, 300, 263, 29, 160, [
    [0, m[3]], [1, m[4]],
  ]), scale, 304, 265, 392, 165, 9)
  ctx.restore()
  if (deck.curve) {
    plate(ctx, deck, y, linear(ctx, 0, y, 0, length, [
      [0, '#0505089c'], [0.07, '#10101842'], [0.23, '#0f101512'], [0.65, '#18161c00'],
      [0.96, '#16213509'], [1, '#00000011'],
    ]))
    // Défonce pour le pouce, à cheval sur le repose-poignet et le chant.
    const bevel = y + length
    const width = 158 * scale
    const start = 500 + x - width / 2
    panel(ctx, m[4], start, bevel - 4, width, 11, [4, 4, 6, 6])
    panel(ctx, linear(ctx, start, bevel - 3, 0, 9, [
      [0, m[3]], [0.4, m[2]], [0.7, m[1]], [1, m[0]],
    ]), start + 1, bevel - 3, width - 2, 9, [3, 3, 6, 6])
  }
  plate(ctx, deck, y, linear(ctx, 0, y, 780, 32, [
    [0, '#ffffff15'], [0.65, '#e1e8fa02'], [1, '#10111c17'],
  ]))
}
