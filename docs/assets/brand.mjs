// Régénérer les deux formats de la marque depuis la racine du dépôt.
// Aucun serveur ni téléchargement. Le tirage du pavot vient de Screenmat.
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

async function local(path, type) {
  const file = await readFile(new URL('../../public/' + path, import.meta.url))
  return 'data:' + type + ';base64,' + file.toString('base64')
}

const sign = await local('brand/plein.svg','image/svg+xml')
const font = await local('fonts/newsreader.woff2','font/woff2')
const print = await local('landing/red.webp','image/webp')
const browser = await chromium.launch({headless:true})
try {
  const page = await browser.newPage({viewport:{width:1200,height:675}})
  await page.setContent(`<!doctype html>
    <style>
      @font-face { font-family:Newsreader; src:url(${font}); font-weight:200 800 }
      body { margin:0; color:#251e1a; background:#fffefa }
      main { height:675px; display:flex; align-items:center; justify-content:space-between; padding:0 66px }
      h1 { margin:16px 0 0; font:500 76px/1 Newsreader; letter-spacing:-.061em; font-variation-settings:"opsz" 60 }
      .mark { width:82px; margin-left:-3px }
      section { position:relative }
      section img { display:block; width:662px }
      i { width:12px; height:12px; position:absolute; color:#938c84;
        background:linear-gradient(currentColor 0 0) center/100% 1px no-repeat,linear-gradient(currentColor 0 0) center/1px 100% no-repeat }
      .icon { width:180px; height:180px; display:grid; place-items:center }
    </style>
    <main>
      <div><img class="mark" src="${sign}"><h1>Screenmat</h1></div>
      <section>
        <img src="${print}">
        <i style="left:-22px;top:-22px"></i><i style="right:-22px;top:-22px"></i>
        <i style="left:-22px;bottom:-22px"></i><i style="right:-22px;bottom:-22px"></i>
      </section>
    </main>
    <div class="icon"><img width="132" src="${sign}"></div>`)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('main').screenshot({path:'public/og.jpg',type:'jpeg',quality:94})
  await page.locator('.icon').screenshot({path:'public/apple-touch-icon.png'})
} finally {
  await browser.close()
}
