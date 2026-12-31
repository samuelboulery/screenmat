import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CancelIcon, CloseSheetIcon, ImageIcon, LAYOUT_ICON, OpenSheetIcon, UndoIcon, RedoIcon, VisibleIcon } from './icons.tsx'
import { IconButton, Slider } from './ui.tsx'
import FirstTips from './FirstTips.tsx'
import Preview from './Preview.tsx'
import ToolRail from './ToolRail.tsx'
import type { EditorScreenProps } from './EditorScreen.tsx'
import { m } from '../lib/i18n/index.ts'
import { fillsCanvas, isMultiStage } from '../lib/wallpapers.ts'
import { seriesOf } from '../lib/series.ts'
import type { Tool } from '../lib/tools.ts'
import type { Ratio } from '../types.ts'

const ratios: Ratio[] = ['auto', '4:3', '1:1', '16:9', '9:16']

function Strip({ scene, output, onChange }: EditorScreenProps) {
  const { settings } = scene
  return (
    <div className="strip">
      <select aria-label={m.inspector.canvas.title} value={settings.ratio} onChange={event => {
        const ratio = ratios.find(ratio => event.currentTarget.value === ratio)
        if (ratio) onChange({ ratio })
      }}>
        {ratios.map(ratio => <option key={ratio}>{ratio}</option>)}
      </select>
      {!fillsCanvas(settings, scene.composition.layout) && <Slider label={m.inspector.common.padding} value={settings.padding}
        display={Math.round(settings.padding * 100) + ' %'} step={0.005} min={0} max={0.2}
        onInput={padding => onChange({ padding })} />}
      {output && <output>{output.width} × {output.height}</output>}
    </div>
  )
}

function Palette({ mode, scene, onCompose, onChange }: EditorScreenProps) {
  if (isMultiStage(scene.settings.frame) || fillsCanvas(scene.settings, scene.composition.layout)) return null
  if (mode === 'combined') {
    return (
      <div className="pigments">
        <h2>{m.inspector.composition.title}</h2>
        <div className="placements">
          {(['stack', 'side', 'tilt3d'] as const).map(layout => {
            const Icon = LAYOUT_ICON[layout]
            const name = m.inspector.composition.layouts[layout]
            return <button type="button" key={layout} aria-pressed={scene.composition.layout === layout}
              onClick={() => onCompose({ layout })} title={name}>
              <Icon /><span>{layout === 'tilt3d' ? m.editor.tilt : name}</span>
            </button>
          })}
        </div>
      </div>
    )
  }
  const series = seriesOf(scene.settings.background)
  const { base, accents } = scene.palette
  if ((series !== 'screenshot' && series !== 'dither') || scene.settings.background === 'solid' || !accents.length) return null
  return (
    <div className="pigments">
      <h2>{m.editor.palette}</h2>
      <div className="tones">
        {accents.map((color, i) =>
          <button type="button" key={i} style={{ backgroundColor: color }} title={color}
            aria-label={m.inspector.palette.accent(i + 1) + ' ' + color}
            aria-pressed={(scene.settings.palette ?? scene.palette).accents[0] === color}
            onClick={() => onChange({ palette: i ? { base, accents: [color, ...accents.filter((_, n) => n !== i)] } : undefined })} />)}
      </div>
    </div>
  )
}

type Sheet = 'images' | 'settings' | 'preview'
type Props = {
  editor: EditorScreenProps
  children: ReactNode
  images: (pick: (tool: Tool) => void) => ReactNode
  preferences: ReactNode
  tool: Tool
  onPick: (tool: Tool) => void
}

type InstrumentsProps = Pick<Props, 'editor' | 'tool' | 'onPick'> & {
  focus: boolean
  open: (sheet: Sheet) => void
  toggle: () => void
}

function Instruments({ editor, focus, tool, open, toggle, onPick }: InstrumentsProps) {
  const t = m.editor
  return (
    <div className="instruments">
      <div className="steps">
        {editor.narrow && <IconButton icon={ImageIcon} label={t.images} onClick={() => open('images')} />}
        <IconButton icon={UndoIcon} label={m.core.shortcuts.undo} shortcut="⌘Z" disabled={!editor.canUndo} onClick={editor.onUndo} />
        <IconButton icon={RedoIcon} label={m.core.shortcuts.redo} shortcut="⇧⌘Z" disabled={!editor.canRedo} onClick={editor.onRedo} />
      </div>
      <ToolRail active={tool} onPick={onPick} />
      <div className="enlarge">
        <IconButton icon={VisibleIcon} label={t.preview} onClick={() => open('preview')} />
        {editor.narrow
          ? <IconButton icon={OpenSheetIcon} label={t.settings} onClick={() => open('settings')} />
          : <IconButton className="focus-work" icon={focus ? OpenSheetIcon : CloseSheetIcon}
              label={focus ? t.restore : t.panels} onClick={toggle} />}
      </div>
    </div>
  )
}

/** Le canvas reste monté en changeant de largeur ou en masquant les deux panneaux.
 *  Sur petit écran, un seul panneau à la fois prend le focus dans une feuille. */
export default function Workspace({ editor, tool, onPick, images, preferences, children }: Props) {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [full, setFull] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const focus = full && !editor.narrow
  const sidebars = !editor.narrow && !focus
  const pick = (next: Tool) => { dialog.current?.close(); onPick(next) }
  const docs = <div className="documents">{images(pick)}<Palette {...editor} /></div>
  const prefs = <div className="preferences">{preferences}</div>
  useEffect(() => {
    if (sheet && (editor.narrow || sheet === 'preview')) dialog.current?.showModal()
    else dialog.current?.close()
  }, [sheet, editor.narrow])
  return (
    <main className="workspace" data-focus={focus}>
      {sidebars && docs}
      <section className="worktable">
        <Instruments editor={editor} focus={focus} tool={tool} open={setSheet}
          toggle={() => setFull(value => !value)} onPick={pick} />
        <div className="paper">{children}</div>
        <FirstTips />
        {tool !== 'SEL' && !editor.selectedLayerIds.length
          ? <div className="strip gesture" role="status">{m.editor.gestures[tool]}</div>
          : <Strip {...editor} />}
      </section>
      {sidebars && prefs}
      <dialog className="sheet" ref={dialog} data-screen={sheet} onClose={() => setSheet(null)}
        aria-label={m.editor[sheet ?? 'preview']}>
        <IconButton icon={CancelIcon} label={m.editor.close} onClick={() => dialog.current?.close()} />
        {sheet && (sheet === 'preview' ? <div className="proof"><Preview scene={editor.scene} /></div> : sheet === 'images' ? docs : prefs)}
      </dialog>
    </main>
  )
}
