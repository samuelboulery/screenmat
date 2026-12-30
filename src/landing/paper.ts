import { hexToRgb, luminance } from '../lib/color.ts'
import type { Palette } from '../types.ts'

export function pigments(palette: Palette) {
  // Le papier d’une page crème peut être à la fois le fond et le premier accent.
  const base = hexToRgb(palette.base)
  const accents = palette.accents.filter(hex =>
    hexToRgb(hex).some((channel, i) => Math.abs(channel - base[i]) >= 24))
  const colors = [...accents.slice(0, 3), palette.base]
  return colors.sort((a, b) => luminance(hexToRgb(a)) - luminance(hexToRgb(b)))
}

// Zéro et un sont des positions de repos, avec une vitesse nulle aux deux bouts.
export function ease(t: number) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

/** Une feuille par teinte. Les bords de l’éventail partent légèrement
 * avant le centre. À plat, les feuilles se joignent sans intervalle. */
export function paperPose(time: number, index: number, count: number) {
  const side = count === 1 ? 0 : (2 * index) / (count - 1) - 1
  const delay = .1 * (1 - Math.abs(side))
  const open = ease((time - delay) / .48)
  const settle = ease((time - .42 - delay) / .4)
  const lifted = open * (1 - settle)
  return {
    x: (open - .095 * lifted) * (index - (count - 1) / 2),
    y: lifted * (.064 * Math.abs(side) - .074),
    angle: side * lifted * 12,
    height: open - lifted * .075,
  }
}
