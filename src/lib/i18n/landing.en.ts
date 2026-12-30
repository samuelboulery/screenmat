/* Ce que la vitrine de la landing dit en cours de route. Le texte statique de
   la page, lui, est dans `index.html` (et `src/landing/html.fr.ts`). */

export const landingEn = {
  flowers: ['Poppy', 'Iris', 'Cosmos'],
  layers: ['Location', 'Address', 'Pointer', 'Caption'],
  stamens: 'Stamens',
  plate: 'Poppy specimen',
  compare: 'Show frame',
  unavailable: 'This print is unavailable.',
  dev: {
    mcp: 'Connect your agent to the MCP server. Call screenmat_render with these arguments from the folder that contains the image.',
    setup: 'Add this entry to your MCP client’s JSON configuration. The local server communicates over standard input and output.',
    node: 'Install screenmat with pnpm add screenmat, then run this example in an .mjs file with Node.js 24 or later.',
    json: 'JSON configuration',
    call: 'Show call',
    copied: 'Copied',
    manual: 'Copy the selection',
    guide: (label: string) => label + ' guide',
  },
  toLight: 'Switch to light theme',
  toDark: 'Switch to dark theme',
  keys: { t: 'Text', a: 'Arrow', r: 'Box', b: 'Blur' },
  /** Les textes posés par `T` : sur la démo, puis sur une capture collée. */
  texts: {
    demo: ['Iris centre', 'Garden iris', 'The petal'],
    user: ['Look here', 'New', 'Ship it'],
  },
  added: (name: string, baked: boolean, touch: boolean) => {
    if (baked) return 'Area blurred in the image.'
    return touch ? `${name} layer added.` : `${name} · ⌫ to undo`
  },
  undone: 'Last annotation removed.',
  yours: 'Your screenshot stays in this browser.',
  unreadable: 'That file could not be read as an image.',
  demoUnavailable: (status: number) => `Demo capture unavailable (${status})`,
  demoFailed: 'The demo could not load.',
  noImage: 'No image in there. Paste a screenshot, or drop a PNG, JPEG or WebP.',
  handoffFailed: 'Could not hand the screenshot to the editor.',
}
