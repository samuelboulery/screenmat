import { MOCKUPS, PHONES, type FrameStyle, type Mockup, type Phone, type Settings } from '../../types.ts'
import type { WindowBox } from '../render.ts'
import type { ImageSize, ScreenRect } from '../screen.ts'

export function isMockup(frame: FrameStyle): frame is Mockup {
  return MOCKUPS.some((item) => item === frame)
}

export function isPhone(frame: FrameStyle): frame is Phone {
  return PHONES.some((item) => item === frame)
}

export function isPaper(frame: FrameStyle): frame is 'print' | 'gallery' | 'poster' {
  return frame === 'print' || frame === 'gallery' || frame === 'poster'
}

export function isHandheld(frame: FrameStyle): frame is Phone | 'ipad' {
  return frame === 'ipad' || isPhone(frame)
}

/** Cotes en millièmes de largeur hors tout, téléphone debout. Les boutons,
 *  le pied et la pince font partie de la boîte que centre la composition. */
export const UNIT = 1000
export const NOTCH_CLEARANCE = 18
export const MODELS = {
  'macbook-pro': { x: 14, y: 14, bottom: 68, ratio: 16 / 10, radius: 9 },
  studio: { x: 24, y: 24, bottom: 175, ratio: 16 / 9, radius: 1 },
  'iphone-pro': { x: 41, y: 34, bottom: 34, ratio: 9 / 19.5, radius: 131 },
  pixel: { x: 44, y: 37, bottom: 37, ratio: 9 / 20, radius: 87 },
  'iphone-se': { x: 68, y: 199, bottom: 199, ratio: 9 / 16, radius: 2 },
  ipad: { x: 52, y: 46, bottom: 46, ratio: 3 / 4, radius: 32 },
  poster: { x: 0, y: 0, bottom: 0, ratio: null, radius: 0 },
  gallery: { x: 94, y: 94, bottom: 101, ratio: null, radius: 0 },
  print: { x: 65, y: 149, bottom: 84, ratio: null, radius: 0 },
} as const

export function landscapeOf(orientation: Settings['orientation'], landscape: boolean) {
  return orientation === 'auto' ? landscape : orientation === 'landscape'
}

export function mockupAspect(frame: Mockup, natural: number, orientation: Settings['orientation']): number {
  const { x, y, bottom, ratio } = MODELS[frame]
  const height = y + (UNIT - 2 * x) * (ratio ? 1 / ratio : natural) + bottom
  return isHandheld(frame) && landscapeOf(orientation, natural < 1) ? UNIT / height : height / UNIT
}

export function mockupUnit(frame: Mockup, box: WindowBox): number {
  return (isHandheld(frame) ? Math.min(box.width, box.height) : box.width) / UNIT
}

export function aperture(frame: Mockup, box: WindowBox): ScreenRect {
  const { x, y, bottom } = MODELS[frame]
  const k = mockupUnit(frame, box)
  const sideways = isHandheld(frame) && box.width > box.height
  return {
    x: box.x + (sideways ? y : x) * k,
    y: box.y + (sideways ? x : y) * k,
    width: box.width - (sideways ? y + bottom : 2 * x) * k,
    height: box.height - (sideways ? 2 * x : y + bottom) * k,
  }
}

/** En mode Ajuster, laisser les capteurs et les coins de verre hors de
 *  l'image. Le retrait est symétrique pour qu'inverser le téléphone en
 *  paysage ne déplace ni la capture ni ses calques. */
export function mockupScreen(frame: Mockup, box: WindowBox, image: ImageSize, fit: Settings['mockupFit']): ScreenRect {
  const panel = aperture(frame, box)
  if (fit === 'cover' || isPaper(frame)) return panel

  const sideways = isHandheld(frame) && box.width > box.height
  const safe = (frame === 'macbook-pro' ? NOTCH_CLEARANCE : MODELS[frame].radius) * mockupUnit(frame, box)
  const w = panel.width - (sideways ? 2 * safe : 0)
  const h = panel.height - (sideways ? 0 : 2 * safe)
  const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  return {
    x: panel.x + (panel.width - width) / 2,
    y: panel.y + (panel.height - height) / 2,
    width,
    height,
  }
}
