import { expect, it } from 'vitest'
import { browse, choices, initialChoice } from '../mockups/catalog.ts'
import { DUOS, MOCKUPS, STAGES, TRIOS } from '../../types.ts'

it('ouvre le cadre actif, sinon une suggestion qui exploite les captures présentes', () => {
  expect(initialChoice('browser', 1)).toBe('arcade')
  expect(initialChoice('none', 2)).toBe('duet')
  expect(initialChoice('iphone', 4)).toBe('patio')
  for (const frame of [...STAGES, ...MOCKUPS]) expect(initialChoice(frame, 1)).toBe(frame)
})

it('croise nombre d’écrans et support, y compris les écrans secondaires', () => {
  expect(choices('studios', 'phone', 'trio')).toEqual(TRIOS)
  expect(choices('studios', 'phone', 'duo')).toEqual(DUOS)
  expect(choices('studios', 'computer', 'duo')).toEqual(['duet'])
  expect(choices('studios', 'tablet', 'duo')).toEqual(['tandem'])
  expect(choices('studios', 'phone', 'all')).toHaveLength(8)
  expect(choices('models', 'computer', 'all')).toEqual(['macbook-pro', 'studio'])
})

it('ne laisse jamais une sélection invisible ni une galerie vide', () => {
  const start = { section: 'studios', medium: 'all', count: 'all', frame: 'patio' } as const
  const trio = browse(start, { count: 'trio' })
  const paper = browse(trio, { medium: 'print' })
  expect(paper.count).toBe('all')
  expect(paper.frame).toBe('parvis')
  expect(browse(paper, { count: 'duo' }).medium).toBe('all')
  expect(browse(trio, { section: 'models' }).count).toBe('all')
  expect(browse({ ...trio, frame: 'signal' }, { medium: 'tablet' }).frame).toBe('signal')
})
