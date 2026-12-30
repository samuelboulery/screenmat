// Prérequis : pnpm exec playwright-core install --only-shell chromium
// Avec pnpm dev, lancer node docs/assets/screenshots.mjs [URL locale].
import { writeFile } from 'node:fs/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { chromium } from 'playwright-core'

const demo = new URL('/app/?demo=notes', process.argv[2] ?? 'http://localhost:5173')
if (!['localhost', '127.0.0.1'].includes(demo.hostname)) throw new Error('Serveur local requis')

const browser = await chromium.launch()
try {
  for (const locale of ['en-US', 'fr-FR']) {
    const page = await browser.newPage({
      locale, viewport: { width: 1360, height: 850 }, deviceScaleFactor: 1.5,
      colorScheme: 'light', reducedMotion: 'reduce',
    })
    await page.route('https://static.cloudflareinsights.com/**', route => route.fulfill({ body: '' }))
    await page.addInitScript(() => localStorage.setItem('sm-tips-seen', '1'))
    await page.goto(demo.href)
    await page.waitForSelector('canvas[role=application]')
    await page.locator('.stack [draggable]').nth(3).waitFor()
    await page.evaluate(() => document.fonts.ready)
    const image = await loadImage(await page.screenshot({ animations: 'disabled' }))
    const canvas = createCanvas(image.width, image.height)
    canvas.getContext('2d').drawImage(image, 0, 0)
    const file = locale === 'fr-FR' ? 'editor.fr.webp' : 'editor.webp'
    await writeFile(new URL(file, import.meta.url), await canvas.encode('webp', 92))
    await page.close()
  }
} finally {
  await browser.close()
}
