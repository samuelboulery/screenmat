import { describe, expect, it } from 'vitest'
import { paperPose, pigments } from '../paper.ts'
import { heroLayer } from '../scene.ts'

describe('Éventail de la démo', () => {
  it('garde la teinte du papier une seule fois et ordonne les couleurs sans modifier la palette', () => {
    const accents = ['#f4ebcb', '#524ea2', '#302a70', '#959533']
    expect(pigments({ base: '#f5efcd', accents })).toEqual(['#302a70', '#524ea2', '#959533', '#f5efcd'])
    expect(accents[0]).toBe('#f4ebcb')
    expect(pigments({ base: '#383838', accents: [] })).toEqual(['#383838'])
  })

  it('part du centre puis couvre le cadre, de la capture monochrome aux quatre couleurs', () => {
    for (const count of [1, 2, 3, 4]) {
      for (let i = 0; i < count; i++) {
        const start = paperPose(0, i, count)
        const end = paperPose(1, i, count)
        expect(Math.abs(start.x) + Math.abs(start.angle) + start.height).toBe(0)
        expect(Math.abs(end.angle) + Math.abs(end.y)).toBe(0)
        expect(end.height).toBe(1)
        expect(end.x).toBe(i - (count - 1) / 2)
      }
    }
  })

  it('ouvre les feuilles extérieures en miroir autour de la capture', () => {
    const left = paperPose(.5, 0, 4)
    const right = paperPose(.5, 3, 4)
    expect(left.angle).toBeLessThan(0)
    expect(left.angle).toBeCloseTo(-right.angle)
    expect(left.x).toBeCloseTo(-right.x)
  })

  it('repose le même calque après annulation, sans partager les positions entre outils', () => {
    const layer = heroLayer('t', [], .6, true)
    const arrow = heroLayer('a', [layer], .6, true)
    expect(heroLayer('t', [arrow], .6, true).rect).toEqual(layer.rect)
    expect(heroLayer('t', [layer, arrow], .6, true).rect).not.toEqual(layer.rect)
    expect(heroLayer('b', [], .6, true).redaction).toBe('blur')
  })
})
