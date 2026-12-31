// Lancer après pnpm build et pnpm preview. Profil de test sans données
// personnelles, aucune autorisation de presse-papiers ni appel à Cloudflare.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4173')
if (!['127.0.0.1','localhost'].includes(base.hostname)) throw new Error('Serveur local requis')
const browser = await chromium.launch({headless:true})
const errors = []
const page = await browser.newPage({viewport:{width:1360,height:850},locale:'fr-FR',reducedMotion:'reduce'})
page.setDefaultTimeout(7500)
const find = selector => page.locator(selector)
const click = selector => find(selector).click()
const drawing = 'canvas[role=application]'
const visit = path => page.goto(new URL(path,base).href)
page.on('pageerror', error => errors.push(error.message))
page.on('response', response => {
  if (response.status() >= 400) errors.push(response.url())
})
await page.route('**/*', route => {
  const url = new URL(route.request().url())
  if (url.hostname === 'static.cloudflareinsights.com') return route.fulfill({body:''})
  if (url.protocol.startsWith('http') && url.origin !== base.origin) {
    errors.push(url.origin)
    return route.abort()
  }
  return route.continue()
})

async function download(selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), click(selector)])
  assert.match(file.suggestedFilename(), /\.webp$/i)
  const data = await readFile(await file.path())
  assert.equal(data.toString('ascii', 8, 12), 'WEBP')
}


async function languages() {
  await visit('/')
  assert.equal(await find('[data-step] svg.lucide').count(),2)
  assert.equal(await find('summary svg.lucide').count(),5)
  assert.equal(await find('[data-icon]').count(),0)
  await click('[data-theme-toggle]')
  await click('[data-lang-switch]')
  await page.waitForURL('**/fr/')
  assert.equal(await find('[data-replay] svg.lucide').count(),1)
  assert.equal(await find('a[download] svg.lucide').count(),6)
  assert.equal(await find('html').getAttribute('data-theme'),'dark')
  await click('[data-theme-toggle]')
  await click('[data-lang-switch]')
  await page.waitForURL(base.href)
  await click('header .action')
  await page.waitForSelector('.welcome')
  assert.equal(await find('html').getAttribute('lang'),'en')
  assert.equal(await find('html').getAttribute('data-theme'),'light')
  await click('.language')
  assert.equal(await find('.wordmark').getAttribute('href'),'/fr/')
  await click('.wordmark')
  await page.waitForURL('**/fr/')
  console.log('Langues, thème, navigation et choix persistant')
}

async function flower() {
  await visit('/fr/')
  await click('.compare')
  assert.ok((await find('.download').getAttribute('href')).endsWith('/source.webp'))
  await click('[data-color=blue]')
  await page.waitForSelector('[data-color=blue][aria-pressed=true]')
  await download('.download')
  await click('[data-demo]')
  await page.waitForSelector(drawing)
  assert.equal(await find('.tones button').nth(1).getAttribute('aria-pressed'), 'true')
  await click('.steps [aria-label="Annuler"]')
  await page.getByRole('button', {name:'Rétablir'}).click()
  await page.waitForSelector(drawing)
  await find('.strip select').selectOption('1:1')
  await click('.language')
  assert.equal(await find('.strip select').inputValue(), '1:1')
  assert.equal(await find('html').getAttribute('lang'),'en')
  await click('.language')
  console.log('Pigment, téléchargement, annuler/rétablir et changement de langue en cours d’édition')
}

async function notes() {
  await page.goto(new URL('/fr/#edition', base).href)
  await page.waitForSelector('#edition canvas')
  await find('#legend').fill('Test Flora')
  await click('[data-layer="0"]')
  await click('.edit-notes')
  await page.waitForSelector(drawing)
  assert.ok(!page.url().includes('Test'))
  assert.equal(await find('.stack [draggable]').count(), 4)
  assert.equal(await find('.stack [aria-label=Afficher]').count(), 1)
  await page.getByText('Légende',{exact:true}).first().click()
  assert.equal(await find('.preferences textarea').inputValue(), 'Test Flora')
  await click('.focus-work')
  assert.equal(await find('.documents').count(),0)
  await click('.focus-work')
  await page.waitForSelector('.photo .censored')
  await find('input[multiple]').setInputFiles(fileURLToPath(new URL('../public/landing/demo.webp', import.meta.url)))
  await page.waitForSelector('.documents li:nth-child(2)')
  assert.equal(await find('.documents li').count(),2)
  assert.equal(await find('.documents li .censored').count(),1)
  console.log('Fiche · légende, masques, mode sans panneaux, protection des vignettes')
}

async function album() {
  await page.goto(new URL('/fr/#serie', base).href)
  await find('#album').press('ArrowRight')
  await page.getByText('· Iris',{exact:true}).waitFor()
  await click('.edit-gallery')
  await page.waitForSelector(drawing)
  assert.equal(await find('.documents li').count(), 3)
  assert.equal(await find('.documents li [aria-current=true]').textContent(), 'Iris')
  await click('.controls [aria-label="Options d’export"]')
  const [file] = await Promise.all([
    page.waitForEvent('download', {timeout:30000}),
    page.getByRole('button',{name:/Exporter 3 fichiers/}).click(),
  ])
  const data = await readFile(await file.path())
  assert.equal(data.toString('ascii', 0, 2), 'PK')
  assert.equal(data.readUInt16LE(data.length - 12), 3)
  console.log('Série · clavier, reprise sur l’iris, ZIP à trois entrées')
}


async function drawingTools() {
  await page.goto(new URL('app/?demo=1',base).href)
  await page.waitForSelector(drawing)
  await click('.first-layer button:first-of-type')
  const rect = await find(drawing).boundingBox()
  await page.mouse.click(rect.x + rect.width * .38,rect.y + rect.height * .69)
  await page.keyboard.type('Flora')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.stack [draggable]')
  for (const tool of ['Flèche','Floutage']) {
    await click('.instruments [aria-label="' + tool + '"]')
    const y = tool === 'Flèche' ? .4 : .56
    await page.mouse.move(rect.x + rect.width * .31, rect.y + rect.height * y)
    await page.mouse.down()
    await page.mouse.move(rect.x + rect.width * .49, rect.y + rect.height * (y+.09), {steps:5})
    await page.mouse.up()
    await find('.stack [draggable]').nth(tool === 'Flèche' ? 1 : 2).waitFor()
  }
  assert.equal(await find('.stack [draggable]').count(),3)
  await page.context().setOffline(true)
  try {
    await download('.controls .items-stretch > button')
    await click('.controls [aria-label=Historique]')
    await page.waitForSelector('dialog[open] button[title="Flora"] img')
    assert.equal(await find('[role=alert]').first().textContent(),'')
  } finally { await page.context().setOffline(false) }
  console.log('Studio · création de texte, flèche, floutage et export WebP')
}

async function developer() {
  await visit('/fr/#dev')
  await click('[data-frame=macbook]')
  assert.match(await find('#sample-code').textContent(),/--frame macbook/)
  await click('[data-api=mcp]')
  assert.equal(JSON.parse(await find('#sample-code').textContent()).settings.frame,'macbook')
  await click('#setup')
  assert.equal(JSON.parse(await find('#sample-code').textContent()).mcpServers.screenmat.command,'pnpm')
  await click('#reference')
  await page.waitForURL('**/docs/mcp/')
  assert.match(await find('#doc h1').textContent(),/MCP server/)
  await visit('/app/?demo=notes')
  await page.waitForSelector(drawing)
  await click('.dev-trigger')
  const [file] = await Promise.all([page.waitForEvent('download'),click('.recipe-actions button:first-child')])
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(data.kind,'screenmat-style')
  assert.equal(data.style.settings.grain,.19)
  assert.deepEqual(Object.keys(data.style).sort(),['id','name','settings'])
  await click('.methods button:last-child')
  assert.equal(JSON.parse(await find('.recipe code').textContent()).style,'empreinte')
  console.log('CLI, MCP, documentation et enregistrement du style')
}

async function studioRecipe() {
  await visit('/app/?demo=gallery')
  await click('.preferences button[aria-haspopup="dialog"]:has(canvas)')
  const dialog = page.getByRole('dialog', { name: 'Mockups' })
  await dialog.getByRole('radio', { name: 'Patio', exact: true }).locator('..').click()
  await dialog.getByRole('button', { name: 'Appliquer', exact: true }).click()
  await click('.dev-trigger')
  const files = ['macbook-pro.png', 'ipad.png', 'iphone-pro.png']
  assert.ok((await find('.recipe code').textContent()).includes(files.join(' ')))
  await click('.methods button:last-child')
  const recipe = JSON.parse(await find('.recipe code').textContent())
  assert.deepEqual(recipe.shots.map(shot => shot.input), files)
  console.log('Patio · une entrée par écran dans les exemples CLI et MCP')
}

async function framing() {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await visit('/fr/#how')
  const strips = '[data-hero-marks] i'
  const print = find('.hero-frame canvas[role=img]')
  await page.waitForSelector('[data-hero-keys][data-ready=true]')
  await page.waitForSelector(strips, {state:'detached'})
  assert.match(await print.getAttribute('aria-label'), /iris/)
  assert.ok(await find('[data-undo]').isDisabled())
  assert.equal(await find('[data-key] svg.lucide').count(), 4)
  await click('[data-replay]')
  await page.waitForSelector(strips)
  await click('[data-key=b]')
  assert.equal(await find(strips).count(), 0)
  const masked = await print.evaluate(canvas => canvas.toDataURL())
  await click('[data-replay]')
  await page.waitForSelector(strips)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForSelector(strips, {state:'detached'})
  assert.ok(await print.evaluate((canvas, expected) => canvas.toDataURL() === expected, masked))
  await find('[data-undo]').press('Enter')
  assert.ok(await find('[data-undo]').isDisabled())
  assert.ok(await find('[data-hero-frame]').evaluate(frame => frame === document.activeElement))
  await page.keyboard.press('t')
  await click('[data-hero-continue]')
  await page.waitForSelector(drawing)
  assert.equal(await find('.stack [draggable]').count(), 1)
  console.log('Iris · éventail, interruption, rejeu, flou préservé et reprise dans l’éditeur')
}

async function personal() {
  await page.setViewportSize({width:390,height:844})
  await visit('/fr/')
  await page.waitForSelector('[data-hero][data-bound=true]')
  await find('#how input[type=file]').setInputFiles({
    name:'illisible.png', mimeType:'image/png', buffer:Buffer.from('test'),
  })
  await page.waitForSelector('[data-hero-keys][data-ready=true]')
  assert.match(await find('[data-hero-hint]').textContent(), /décoder/)
  assert.equal(await find('[data-hero-marks] i').count(), 0)
  await page.evaluate(async () => {
    const blob = await (await fetch('/landing/demo.webp')).blob()
    const clipboardData = new DataTransfer()
    clipboardData.items.add(new File([blob], 'Mon image.webp', {type:'image/webp'}))
    document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData, bubbles:true}))
  })

  await page.waitForSelector('.hero-frame canvas[aria-label="Mon image.webp"]')
  for (const key of ['t','a','r','Backspace','b']) await find('[data-hero-frame]').press(key)
  await click('[data-hero-continue]')
  await page.waitForSelector(drawing)
  await click('.enlarge [aria-label="Réglages"]')
  await page.waitForSelector('dialog[open] .preferences')
  await page.keyboard.press('Escape')
  await click('.steps [aria-label="Images et calques"]')
  await page.waitForSelector('dialog[open] .photo[title="Mon image"]')
  assert.equal(await find('dialog[open] .stack [draggable]').count(),3)
  await page.waitForSelector('dialog[open] .photo .censored')
  console.log('Collage, outils de la démo, transfert local et panneaux mobiles')
}

try {
  await languages()
  await flower()
  await notes()
  await album()
  await drawingTools()
  await developer()
  await studioRecipe()
  await framing()
  await personal()
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
