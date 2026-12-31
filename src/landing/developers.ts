import { m } from '../lib/i18n/index.ts'
import { reduced } from './motion.ts'

type Api = 'cli' | 'mcp' | 'api'

// Après dlx, pnpm 10 interprète --package comme le nom du paquet à installer.
const connection = `{
  "mcpServers": {
    "screenmat": {
      "command": "pnpm",
      "args": ["--package=screenmat", "dlx", "screenmat-mcp"]
    }
  }
}`

function sample(api: Api, frame: string, connecting: boolean) {
  if (api === 'cli') return 'pnpm dlx screenmat pavot.webp \\\n  --frame '+frame+' --ratio 16:9 \\\n  --seed 3 --scale 1'
  if (api === 'api') return [
    "import { render } from 'screenmat/node'",
    "import { writeFile } from 'node:fs/promises'",
    'const { buffer, format } = await render({',
    "  input: 'pavot.webp', scale: 1,",
    "  settings: { frame: '"+frame+"', ratio: '16:9', seed: 3 }",
    '})',
    "await writeFile('pavot-screenmat.' + format, buffer)",
  ].join('\n')
  if (connecting) return connection
  return ['{','  "shots": [{ "input": "pavot.webp" }],','  "scale": 1,','  "settings": {',
    '    "frame": "' + frame + '", "ratio": "16:9", "seed": 3','  }','}'].join('\n')
}

function highlight(code: HTMLElement, snippet: string) {
  const tokens = snippet.split(/(--[\w-]+|"[^"]*"|'[^']*'|\b(?:await|import|from|const)\b)/g)
  code.replaceChildren(...tokens.map((part,index) => {
    if (index % 2 === 0) return part
    const mark = document.createElement('span')
    mark.className = /^['"]/.test(part) ? 'string' : 'flag'
    mark.textContent = part
    return mark
  }))
}

function setupCopy(copy: HTMLElement, code: HTMLElement) {
  const original = copy.textContent
  let timer = 0
  copy.addEventListener('click', async () => {
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(code.textContent!)
      copy.textContent = m.landing.dev.copied
    } catch (error) {
      console.warn('Copie manuelle requise', error)
      getSelection()?.selectAllChildren(code)
      copy.textContent = m.landing.dev.manual
    }
    timer = setTimeout(() => { copy.textContent = original }, 2300)
  })
}

function showFrame(image: HTMLImageElement, download: HTMLAnchorElement, button: HTMLButtonElement) {
  const frame = button.dataset.frame!
  image.src = '/landing/cli-' + frame + '.webp'
  image.alt = m.landing.flowers[0] + ' · ' + button.textContent + ' · 1 600 × 900'
  download.href = image.src
  if (!reduced.matches) image.animate([
    { opacity: .55, transform: 'scale(.985)' },
    { opacity: 1, transform: 'none' },
  ], { duration: 360 })
  return frame
}

export function developers() {
  const section = document.getElementById('dev')!
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => section.querySelector<T>(selector)!
  const code = find('code')
  const copy = find('#copy-code')
  const setup = find('#setup')
  const guide = find<HTMLAnchorElement>('#reference')
  const image = find<HTMLImageElement>('.machine-print img')
  const download = find<HTMLAnchorElement>('.output a')
  const original = copy.textContent
  const config = setup.textContent
  const copyText = m.landing.dev
  let frame = 'browser'
  let api: Api = 'cli'
  let connecting = false
  const help = {
    cli: ['CLI', 'Terminal', find('#usage').textContent!],
    mcp: ['MCP', 'screenmat_render', copyText.mcp],
    api: ['Node.js', 'JavaScript', copyText.node],
  }
  function update() {
    const [label, syntax, description] = help[api]
    find('#usage').textContent = connecting ? copyText.setup : description
    find('#syntax').textContent = connecting ? copyText.json : syntax
    guide.href = '/docs/' + api + '/'
    guide.querySelector('span')!.textContent = copyText.guide(label)
    setup.hidden = api !== 'mcp'
    setup.textContent = connecting ? copyText.call : config
    copy.textContent = original
    highlight(code, sample(api, frame, connecting))
  }

  for (const name of ['api', 'frame']) {
    const choices = section.querySelectorAll<HTMLButtonElement>('[data-' + name + ']')
    for (const button of choices) button.addEventListener('click', () => {
      choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
      connecting = false
      if (name === 'api') api = button.dataset.api as Api
      else frame = showFrame(image, download, button)
      update()
    })
  }
  setup.addEventListener('click', () => {
    connecting = !connecting
    update()
  })
  setupCopy(copy, code)
  update()
}
