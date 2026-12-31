#!/usr/bin/env node
/**
 * Serveur MCP — la porte des IA qui n'ont pas de shell. Zéro logique : chaque
 * outil appelle `render()` ou `inspect()`.
 *
 * Le point délicat n'est pas le code, c'est la prose : **la description des
 * outils est la seule documentation que le modèle lira**. Le repère des calques
 * y est décrit en entier, avec un exemple — c'est là que se joue la justesse
 * des annotations produites, pas dans le moteur.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { readFileSync } from 'node:fs'
import { findPackageJSON } from 'node:module'
import { basename } from 'node:path'
import { inspect, render } from './api.ts'
import { addressText, capture, captureName, captureTarget, privateHostWarning } from './capture.ts'
import { checkedOutput, resolveUnder, writeUnder, writeRoot } from './write-guard.ts'
import { STYLES_DIR, assertStyleName, listStyles } from './styles-dir.ts'
import { ANNOTATION_LIMITS } from '../src/lib/annotate.ts'
import { SCREEN_RATIOS } from '../src/lib/screen.ts'
import { SERIES } from '../src/lib/series.ts'
import { FINISHES, FRAME_STYLES, LIGHTS, MAX_ZOOM, MOCKUP_FITS, ORIENTATIONS, type BackgroundKind } from '../src/types.ts'

const REPERE = `Repère des calques — à lire avant de placer quoi que ce soit.
Un rect est en fractions de la LARGEUR DE LA FENÊTRE (le cadre dessiné autour du
screenshot), origine à son coin haut-gauche. \`y\` est divisé par la largeur lui
aussi, jamais par la hauteur : un screenshot 16:9 occupe donc y de 0 à 0.5625.
\`w\` et \`h\` sont signés — une flèche va de (x, y) vers (x+w, y+h), ce qui lui
permet de pointer dans les quatre directions.
Appeler d'abord screenmat_inspect : il renvoie \`screen\`, le rectangle qu'occupe
le screenshot dans ce repère (décalé de la barre de titre ou du bezel), et
\`source\`, la part de l'image qui s'y voit, en pixels. Pour convertir un point lu
en pixels sur l'image, avec k = screen.w / source.w :
x = screen.x + (px − source.x) × k, y = screen.y + (py − source.y) × k.
Une longueur en pixels se multiplie par k.`

const rect = z
  .object({
    x: z.number(),
    y: z.number(),
    w: z.number().default(0),
    h: z.number().default(0),
  })
  .describe('Rect en fractions de la largeur de la fenêtre. w/h signés.')

const layer = z.object({
  kind: z.enum(['text', 'badge', 'arrow', 'line', 'box', 'ellipse', 'redaction']),
  rect,
  text: z.string().max(280).optional().describe('kind=text only. \\n breaks lines; rect.w > 0 wraps at that width.'),
  font: z.enum(['sans', 'mono']).optional(),
  weight: z.number().min(400).max(700).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  background: z
    .object({
      on: z.boolean().optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      opacity: z.number().min(0).max(1).optional(),
    })
    .optional()
    .describe('Plate behind a text. Default: on, #000000 at 0.85.'),
  shadow: z.number().min(0).max(1).optional().describe('Drop shadow. Text defaults to 0.4, shapes to 0.'),
  redaction: z
    .enum(['blur', 'pixel', 'solid'])
    .optional()
    .describe('Use a solid rectangle for private text and verify coverage in the export.'),
  redactionShape: z.enum(['rect', 'ellipse']).optional().describe('kind=redaction. ellipse is inscribed in rect.'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Hex à six chiffres, ex. #FFD479.'),
  size: z.number().min(ANNOTATION_LIMITS.size.min).max(ANNOTATION_LIMITS.size.max).optional(),
  strokeWidth: z
    .number()
    .min(ANNOTATION_LIMITS.strokeWidth.min)
    .max(ANNOTATION_LIMITS.strokeWidth.max)
    .optional(),
  fill: z.number().min(0).max(1).optional().describe('Opacité du remplissage. 0 = contour seul.'),
  fillColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('box/ellipse fill colour. Default: color.'),
  stroke: z.boolean().optional().describe('box/ellipse outline. false needs fill > 0.'),
  strokeOpacity: z.number().min(0).max(1).optional().describe('box/ellipse outline opacity. Default 1.'),
  opacity: z.number().min(0.1).max(1).optional(),
})

/** Ce qui déplace le screenshot dans sa fenêtre, et rien d'autre : c'est tout ce
 *  dont `screenmat_inspect` a besoin. Lui exposer le reste coûterait des tokens
 *  à chaque tour et laisserait croire que la graine ou le grain changent sa
 *  réponse. */
const geometrySettings = z.object({
  frame: z.enum(FRAME_STYLES).optional().describe(
    'duet and tandem take two shots (MacBook or iPad, iPhone). patio, canopy and signal take three (MacBook, iPad, iPhone). Inspect each source using screen/source for the first, tablet.screen/source for the middle and phone.screen/source for the last.',
  ),
  orientation: z.enum(ORIENTATIONS).optional().describe('Phone and tablet mockups. Auto follows the first screenshot.'),
  mockupFit: z.enum(MOCKUP_FITS).optional().describe('Device mockups: cover (default) crops to the display, contain fits the whole image.'),
  ratio: z.enum(['auto', '4:3', '1:1', '16:9', '9:16']).optional(),
  padding: z.number().min(0).max(0.3).optional(),
  radius: z.number().min(0).max(0.08).optional(),
  rotateX: z.number().min(-55).max(55).optional().describe('Phones and tablets. Laptop camera limited to -40 through 0.'),
  rotateZ: z.number().min(-180).max(180).optional().describe('Phones and tablets. Print limited to ±18 degrees.'),
  rotateY: z.number().min(-24).max(24).optional().describe('Classic frames, phones and tablets. Laptop limited to ±22 degrees.'),
  titleBar: z.boolean().optional(),
  deviceRatio: z.boolean().optional().describe('macbook|iphone: lock the screen to the device ratio; the screenshot is cropped to fill it.'),
  screenRatio: z.enum(SCREEN_RATIOS).optional().describe('browser|none: screen ratio; the screenshot is cropped to fill it.'),
})

/** Part visible d'un screenshot rogné par un ratio verrouillé. */
const pan = z
  .object({
    x: z.number().min(0).max(1).optional(), y: z.number().min(0).max(1).optional(),
    zoom: z.number().min(1).max(MAX_ZOOM).optional(), fit: z.enum(MOCKUP_FITS).optional(),
  })
  .optional()
  .describe('Which part of a cropped screenshot shows, per axis: 0 start, 0.5 centre (default), 1 end. Mockups also support per-shot fit and zoom (1–3 in cover mode).')

const settings = geometrySettings
  .extend({
    // Lu dans `SERIES`, jamais recopié : `image` n'y est pas, il demande un
    // fichier que cet outil ne reçoit pas.
    background: z
      .enum(Object.values(SERIES).flat() as [BackgroundKind, ...BackgroundKind[]])
      .optional()
      .describe(`${SERIES.photo.join('|')} are photo sets. mesh|gradient|solid follow the screenshot colours; tahoe-dark|sonoma-light|big-sur-day|… are the real macOS wallpapers; windows-11-light|windows-11-dark|windows-10|windows-8|windows-7|windows-xp the Windows ones; bayer|halftone|scanlines|atkinson|stipple|crosshatch|contours|ridgelines|riso|glyphs|truchet are two-tone dithered patterns.`),
    lighting: z.enum(LIGHTS).optional(),
    finish: z.enum(FINISHES).optional().describe('Metal finish. Cobalt, sage, orange and lilac are for phones and tablets. Default silver.'),
    islandSide: z.enum(['left', 'right']).optional().describe('Camera side on landscape phones. Default left.'),
    theme: z.enum(['auto', 'light', 'dark']).optional(),
    url: z.string().max(200).optional().describe('Texte de la barre d’adresse, pour frame=browser.'),
    shadow: z.number().min(0).max(2).optional(),
    grain: z.number().min(0).max(1).optional(),
    seed: z.number().int().optional().describe('Même graine ⇒ même fond, à l’identique.'),
    format: z.enum(['png', 'webp']).optional(),
  })
  .optional()

// Le manifeste est à la racine, que le serveur tourne depuis cli/ ou dist-npm/cli/.
const manifest = findPackageJSON(import.meta.url)
if (!manifest) throw new Error('Manifeste de Screenmat introuvable')
const { name, version } = JSON.parse(readFileSync(manifest, 'utf8')) as { name: string; version: string }
const server = new McpServer({ name, version })

server.registerTool(
  'screenmat_render',
  {
    title: 'Embellir un screenshot',
    description: `Transforme un ou plusieurs screenshots en visuel prêt à partager : fenêtre
arrondie, fond génératif dérivé des couleurs dominantes de l'image, annotations,
floutage. Écrit un fichier et renvoie son chemin.

Appelé sans réglages, il produit déjà un bon résultat : ne rien passer est le cas
nominal. N'ajouter des calques que si l'utilisateur a demandé de désigner ou de
masquer quelque chose.

Avant de placer un calque, appeler screenmat_inspect : sa description porte le
repère de coordonnées, et sa réponse dit où le screenshot atterrit.`,
    inputSchema: z.strictObject({
      shots: z
        .array(
          z.object({
            input: z.string().trim().min(1).describe('Chemin du screenshot à embellir.'),
            layers: z.array(layer).max(64).optional(),
            placement: z
              .object({
                scale: z.number().min(0.2).max(3).optional(),
                dx: z.number().min(-3).max(3).optional(),
                dy: z.number().min(-3).max(3).optional(),
              })
              .optional()
              .describe('Retouche de cette fenêtre, en largeurs de fenêtre.'),
            pan,
          }),
        )
        .min(1)
        .max(24),
      output: z.string().optional().describe('Chemin du fichier à écrire. Défaut : <input>-screenmat.<format>.'),
      style: z.string().trim().min(1).optional().describe(`Nom d'un style enregistré, jamais un chemin (voir screenmat_list_styles).`),
      settings,
      composition: z
        .object({
          layout: z.enum(['single', 'stack', 'side', 'tilt3d']),
          spread: z.number().min(0).max(1).optional(),
          columns: z.number().int().min(0).max(8).optional().describe('Grille `side`. 0 = auto.'),
          offsetY: z.number().min(-0.5).max(0.5).optional(),
        })
        .optional()
        .describe('Disposition multi-shot. Sans effet à un seul shot.'),
      scale: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().describe('Défaut : 2.'),
    }),
  },
  async (args) => {
    // Un nom listé, jamais un chemin : voir `assertStyleName`.
    if (args.style !== undefined) await assertStyleName(args.style)
    const result = await render(args)
    const root = writeRoot(args.shots[0]!.input)
    // Sans `output`, le défaut se replie sur son seul nom de fichier : la
    // racine décide déjà du dossier, y compris quand SCREENMAT_OUT la déplace.
    const wanted = checkedOutput(args.output ?? basename(defaultOutput(args.shots[0]!.input, result.format)), result.format)
    const output = await writeUnder(root, wanted, result.buffer)

    // On renvoie un chemin, jamais l'image : une PNG en base64 coûterait des
    // milliers de tokens par appel pour une image que le modèle n'a pas besoin
    // de revoir. Ce chemin peut différer de celui demandé — voir `writeNew`.
    return json({ output, width: result.width, height: result.height, bytes: result.buffer.length })
  },
)

server.registerTool(
  'screenmat_inspect',
  {
    title: 'Repère de placement des calques',
    description: `Dit où le screenshot atterrit dans sa fenêtre. À appeler avant de placer une
annotation : sans lui, une position calculée depuis les pixels de l'image se
retrouve décalée de la hauteur de la barre de titre.

${REPERE}`,
    inputSchema: {
      input: z.string().trim().min(1).describe('Chemin du screenshot.'),
      style: z.string().trim().min(1).optional().describe('Style name from screenmat_list_styles.'),
      settings: geometrySettings.optional(),
      pan,
    },
  },
  async ({ input, settings: overrides, pan: position, style }) => {
    if (style !== undefined) await assertStyleName(style)
    return json(await inspect(input, overrides, position, style))
  },
)

server.registerTool(
  'screenmat_capture',
  {
    title: 'Capturer une page web',
    // Charge une page arbitraire du réseau : un client peut demander confirmation.
    annotations: { readOnlyHint: false, openWorldHint: true },
    description: `Ouvre une URL dans Chrome headless et écrit sa capture en PNG. Renvoie son
chemin et \`address\`, le texte à passer en settings.url à screenmat_render pour
que la barre du navigateur affiche la page capturée. Ce PNG est ensuite l'input
de screenmat_inspect et screenmat_render : capturer une fois, puis annoter et
rendre les mêmes pixels.
Private, loopback and link-local hosts can be reached; only capture URLs the user asked for.`,
    inputSchema: {
      url: z.string().max(2048).describe('URL http(s) à capturer. localhost accepté.'),
      width: z.number().int().optional().describe('Viewport en px CSS, 320–3840. Défaut : 1440.'),
      height: z.number().int().optional().describe('Viewport en px CSS, 240–2160. Défaut : 900.'),
      density: z.number().optional().describe('deviceScaleFactor, 1–3. Défaut : 2.'),
      fullPage: z.boolean().optional().describe('Toute la hauteur de la page.'),
      colorScheme: z.enum(['light', 'dark']).optional().describe('prefers-color-scheme de la page.'),
      waitFor: z
        .union([z.string(), z.number()])
        .optional()
        .describe('Sélecteur CSS à attendre, ou délai en ms (≤ 30000).'),
      output: z
        .string()
        .regex(/^([^./\\][^/\\]*[/\\])*[^./\\][^/\\]*\.png$/i, 'un nom en .png, sans point initial')
        .optional()
        .describe('Chemin du PNG, en .png. Défaut : <hôte-chemin>.png.'),
    },
  },
  async ({ url, output, ...options }) => {
    // URL et chemin validés avant de lancer un navigateur pour rien.
    const target = captureTarget(url)
    const root = writeRoot()
    const wanted = resolveUnder(root, checkedOutput(output ?? captureName(target), 'png'))
    const warning = privateHostWarning(target)
    const png = await capture(url, options)
    const path = await writeUnder(root, wanted, png)
    // Largeur et hauteur lues dans l'en-tête IHDR du PNG, sans le décoder.
    return json({ output: path, width: png.readUInt32BE(16), height: png.readUInt32BE(20), address: addressText(target), ...(warning ? { warning } : {}) })
  },
)

server.registerTool(
  'screenmat_list_styles',
  {
    title: 'Styles enregistrés',
    description: `Liste les styles réglés à la main dans l'app screenmat et déposés dans
${STYLES_DIR}. Un style se rappelle par son nom dans screenmat_render, et évite
d'avoir à repasser une dizaine de réglages.`,
    inputSchema: {},
  },
  async () => {
    const styles = await listStyles()
    return json({
      directory: STYLES_DIR,
      styles: styles.map(({ name, style }) => ({
        name,
        label: style.name,
        frame: style.settings.frame,
        background: style.settings.background,
        ratio: style.settings.ratio,
      })),
    })
  },
)

function defaultOutput(input: string, format: string): string {
  return input.replace(/\.[^./]+$/, '') + `-screenmat.${format}`
}

function json(payload: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(payload) }] }
}

await server.connect(new StdioServerTransport())
