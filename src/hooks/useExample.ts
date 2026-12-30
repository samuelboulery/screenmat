import { useCallback, useEffect, useRef } from 'react'
import { m } from '../lib/i18n/index.ts'
import type { Example } from '../lib/examples.ts'
import type { useDocument } from './useDocument.ts'
import type { ShotsState } from './useShots.ts'
import { incomingCapture } from './useImageInput.ts'

// Une importation en cours ou la capture collée sur la page priment sur l’exemple.
export function useExample(shots: ShotsState, doc: ReturnType<typeof useDocument>, fail: (message: string | null) => void) {
  const generation = useRef(0)
  const { restore, focusShot } = shots
  const { setSettings, setComposition } = doc
  const load = useCallback(async (variant: Example, params: URLSearchParams) => {
    const id = ++generation.current
    fail(null)
    try {
      const { example } = await import('../lib/examples.ts')
      const scene = await example(variant, params)
      if (id !== generation.current) return
      restore(scene.shots, scene.shots.map(shot => shot.id))
      const active = scene.shots[Number(params.get('slide'))]
      if (variant === 'gallery' && active) focusShot(active.id)
      setSettings(scene.settings)
      setComposition(scene.composition)
    } catch (error) {
      console.error('Flora', error)
      if (id === generation.current) fail(m.messages.input.openFailed)
    }
  }, [fail, restore, focusShot, setSettings, setComposition])

  useEffect(() => { generation.current++ }, [shots.shots.length])
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const key = params.get('demo')
    if (key !== '1' && key !== 'gallery' && key !== 'notes') return
    const before = generation.current
    void incomingCapture().catch(error => console.warn('Transfert indisponible', error)).then(found => {
      if (!found && before === generation.current) void load(key === '1' ? 'scene' : key, params)
    })
    return () => { generation.current++ }
  }, [load])

  return () => load('scene', new URLSearchParams())
}
