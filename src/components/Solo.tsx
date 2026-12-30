import { AddIcon, CaptureTabIcon, NewSessionIcon, TOOL_ICON } from './icons.tsx'
import LayersPanel, { type LayersPanelProps } from './LayersPanel.tsx'
import { IconButton, Panel } from './ui.tsx'
import { m } from '../lib/i18n/index.ts'
import { MAC, keyLabel } from '../lib/keys.ts'
import { TOOL_KEYS, type Tool } from '../lib/tools.ts'
import ShotThumbnail from './ShotThumbnail.tsx'
import type { Shot } from '../types.ts'

type Props = {
  layers: LayersPanelProps
  shot: Shot
  tool: Tool
  onPick: (tool: Tool) => void
  onNew: () => void
  onAdd: () => void
  onCapture?: () => void
}

function FirstLayer({tool, onPick}: Pick<Props, 'tool' | 'onPick'>) {
  const t = m.editor
  return (
    <section className="first-layer">
      <h2>{t.annotate}</h2>
      {(['TXT', 'ARR', 'RDC'] as const).map(key => {
        const Icon = TOOL_ICON[key]
        return <button type="button" key={key} aria-pressed={key === tool}
          onClick={() => onPick(key === tool ? 'SEL' : key)}>
          <Icon /><span>{t.actions[key]}</span><kbd>{TOOL_KEYS[key]}</kbd>
        </button>
      })}
    </section>
  )
}

// Un masque posé sur l’image ne doit pas laisser son original lisible dans la vignette.
export default function Solo({shot, layers, tool, onNew, onAdd, onPick, onCapture}: Props) {
  const t = m.editor
  const images = m.workspace.images
  return (
    <Panel className="solo">
      <div className="photo-actions">
        <h2>{t.image}</h2>
        {onCapture && <IconButton icon={CaptureTabIcon} label={images.captureTab} onClick={onCapture} />}
        <IconButton icon={AddIcon} label={keyLabel(images.add, MAC)} onClick={onAdd} />
      </div>
      <ul><li>
        <button type="button" className="photo" aria-label={t.source + ' · ' + shot.name}
          title={shot.name} onClick={() => { layers.onSelect([], false, false); onPick('SEL') }}>
          <ShotThumbnail shot={shot} />
          <span>{shot.name}<small>{shot.image.naturalWidth} × {shot.image.naturalHeight}</small></span>
        </button>
      </li></ul>
      <div className="stack">
        {shot.layers.length ? <LayersPanel {...layers} /> : <FirstLayer tool={tool} onPick={onPick} />}
      </div>
      <button type="button" className="fresh" onClick={onNew}><NewSessionIcon />{t.fresh}</button>
    </Panel>
  )
}
