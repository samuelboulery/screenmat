import { flatten } from '../lib/tree.ts'
import type { Shot } from '../types.ts'
import { LockedIcon } from './icons.tsx'

export function hasRedaction(shot: Shot) {
  return flatten(shot.layers, { skipHidden: true }).some(layer => layer.kind === 'redaction')
}

/** Ne jamais laisser un détail masqué visible dans la miniature de travail. */
export default function ShotThumbnail({ shot, className }: { shot: Shot; className?: string }) {
  return hasRedaction(shot)
    ? <span className={`censored ${className ?? ''}`} aria-hidden="true"><LockedIcon /></span>
    : <img src={shot.image.src} alt="" draggable={false} className={className ?? 'shrink-0 rounded-xs object-cover'} />
}
