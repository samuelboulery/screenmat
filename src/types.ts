import type { Dither } from './lib/dithered.ts'
import type { ScreenRatio } from './lib/screen.ts'
import type { Wallpaper } from './lib/wallpapers.ts'

export type Ratio = '4:3' | '1:1' | '16:9' | '9:16' | 'auto'

export type Format = 'png' | 'webp'

/** Style de fenêtre dessiné autour du screenshot. */
export const BASIC_FRAMES = ['none', 'browser', 'macbook', 'iphone'] as const
export const PHONES = ['iphone-pro', 'pixel', 'iphone-se'] as const
export const MOCKUPS = ['macbook-pro', 'studio', 'ipad', ...PHONES, 'print', 'poster', 'gallery'] as const
export const DUOS = ['duet', 'tandem'] as const
export const TRIOS = ['patio', 'canopy', 'signal'] as const
export type MultiStage = (typeof DUOS)[number] | (typeof TRIOS)[number]
export type StudioSources = Partial<Record<'duo' | 'trio', readonly string[]>>
export const STAGES = [
  ...TRIOS, ...DUOS,
  'arcade', 'nocturne', 'console',
  'rift', 'prism', 'podium', 'atelier', 'steps',
  'parvis', 'veil', 'portico', 'folio', 'cards', 'vinyl',
] as const
export type Stage = (typeof STAGES)[number]
export const FRAME_STYLES = [...BASIC_FRAMES, ...MOCKUPS, ...STAGES] as const
export const MOCKUP_FITS = ['cover', 'contain'] as const
export const ORIENTATIONS = ['auto', 'portrait', 'landscape'] as const
export const LIGHTS = ['neutral', 'sun', 'blinds', 'neon'] as const
export const BASE_FINISHES = ['silver', 'graphite', 'gold'] as const
export const FINISHES = [...BASE_FINISHES, 'cobalt', 'sage', 'orange', 'lilac'] as const

export type Mockup = (typeof MOCKUPS)[number]
export type Phone = (typeof PHONES)[number]
export type FrameStyle = (typeof FRAME_STYLES)[number]
export type Finish = (typeof FINISHES)[number]

/** Fonds générés, photos et fonds d’écran, plus
 *  l'image perso, fournie dans la `Scene`. La série se déduit du type (`SERIES`,
 *  `lib/series.ts`). */
export type BackgroundKind =
  | 'mesh'
  | 'gradient'
  | 'solid'
  | Wallpaper
  | Dither
  | 'image'

/** Disposition multi-shot. `single` n'affiche que le shot actif. */
export type LayoutKind = 'single' | 'stack' | 'side' | 'tilt3d'

/** Séparé : une image, un fichier (`layout === 'single'`). Combiné : les
 *  images cochées font une seule scène. Déduit du layout, jamais stocké. */
export type OutputMode = 'separate' | 'combined'

export type AnnotationKind =
  | 'text'
  | 'badge'
  | 'arrow'
  | 'line'
  | 'box'
  | 'ellipse'
  | 'redaction'

export type RedactionMode = 'blur' | 'pixel' | 'solid'

export type RedactionShape = 'rect' | 'ellipse'

export type IslandSide = 'left' | 'right'

export type TextFont = 'sans' | 'mono'

export type TextAlign = 'left' | 'center' | 'right'

/** Plaque derrière un texte. `padding` et `radius` sont en fractions de la
 *  taille de police : la plaque suit le texte quand on le grossit. */
export type TextBackground = {
  on: boolean
  color: string
  opacity: number
  padding: number
  radius: number
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

/** Réglages utilisateur. Toutes les valeurs de taille sont des fractions de la
 *  largeur du canvas ou de la fenêtre — jamais des pixels — pour que l'export
 *  3× soit l'exact homothétique de la preview. */
export type Settings = {
  /** Marge autour de la fenêtre, en fraction de la largeur du canvas. */
  padding: number
  ratio: Ratio
  /** Rayon des coins, en fraction de la largeur de la fenêtre. */
  radius: number
  titleBar: boolean
  theme: 'auto' | 'light' | 'dark'
  url: string
  /** Facteur de réduction du canvas de fond : plus il est grand, plus c'est flou. */
  blur: number
  shapes: number
  shapeOpacity: number
  /** Multiplicateur de la saturation des couleurs de fond. 1 ⇒ celle du
   *  screenshot, 0 ⇒ un fond neutre, 2 ⇒ franchement coloré. La teinte, elle, ne
   *  bouge jamais. */
  saturation: number
  /** Écartement des taches par rapport à l'aplat, qui lui ne bouge pas.
   *  1 ⇒ rendu d'origine, 0 ⇒ fond plat, 2 ⇒ creusé. */
  contrast: number
  grain: number
  /** Graine du PRNG : même graine ⇒ même fond, en preview comme à l'export. */
  seed: number
  /** Série tramée : taille d'une cellule, en fraction de la largeur du canvas. */
  ditherCell: number
  /** Série tramée : angle de la trame, en degrés (points et lignes). */
  ditherAngle: number
  /** Couleurs du fond figées à la main. Absent ⇒ celles de la capture. */
  palette?: Palette
  /** PNG : sans perte, mais le grain est du bruit et fait exploser le poids.
   *  WebP : le défaut, et 7 à 10× plus léger pour un résultat visuellement
   *  identique — mesuré à l'échelle 3, 11,5 Mo contre 1,5 Mo. */
  format: Format
  frame: FrameStyle
  /** Métal des maquettes d’appareils. */
  finish: Finish
  /** Remplir la dalle par recadrage ou loger l’image entière sous l’encoche. */
  mockupFit: (typeof MOCKUP_FITS)[number]
  orientation: (typeof ORIENTATIONS)[number]
  /** Cadres `macbook` et `iphone` : l'écran garde le ratio de l'appareil
   *  (16:10, 19,5:9 — couché si le screenshot est paysage) au lieu de suivre
   *  celui du screenshot, qui est alors rogné. */
  deviceRatio: boolean
  /** Cadres `browser` et `none` : ratio de l'écran. `auto` ⇒ celui du screenshot. */
  screenRatio: ScreenRatio
  /** Bord supérieur du téléphone en paysage. Ne déplace pas l’image. */
  islandSide: IslandSide
  background: BackgroundKind
  /** Pose des maquettes en degrés. Les cadres simples ne lisent que Y. */
  rotateX: number
  rotateZ: number
  lighting: (typeof LIGHTS)[number]
  rotateY: number
  /** Intensité de l'ombre portée, multiplicateur de `SHADOW_ALPHA`. */
  shadow: number
}

export type Palette = {
  /** Couleur dominante toutes teintes confondues — le plus souvent le fond de
   *  page du screenshot. Toujours définie (repli neutre si besoin). */
  base: string
  /** Couleurs franchement colorées, triées par population × saturation. Vide sur
   *  un screenshot entièrement neutre. */
  accents: string[]
}

/** Rectangle en fractions de la largeur de la FENÊTRE qu'il annote, origine au
 *  coin haut-gauche de cette fenêtre (`y` est divisé par la largeur, pas par la
 *  hauteur, pour rester homothétique). Une annotation appartient à son
 *  screenshot : elle le suit quand le padding, le ratio ou le layout changent.
 *
 *  `w` et `h` peuvent être négatifs — une flèche tracée vers le haut-gauche en
 *  dépend. Passer par `bounds()` pour obtenir un rectangle normalisé. */
export type FractionRect = {
  x: number
  y: number
  w: number
  h: number
}

export type Annotation = {
  id: string
  kind: AnnotationKind
  /** Un `text` y lit sa largeur de retour à la ligne : `w > 0` la fixe, `0`
   *  suit la ligne la plus longue. */
  rect: FractionRect
  /** Nom affiché dans la pile. Vide ⇒ dérivé du texte, puis du type. */
  name: string
  /** Retiré du rendu — donc aussi de l'export — et du hit-test. */
  hidden: boolean
  /** Plus attrapable au clic ni au rectangle de sélection ; le panneau, lui,
   *  le sélectionne toujours. */
  locked: boolean
  /** Texte, lignes séparées par `\n`. Ignoré hors `text`. */
  text: string
  /** Police, graisse et alignement d'un `text`. */
  font: TextFont
  weight: number
  align: TextAlign
  /** Plaque derrière un `text`. */
  background: TextBackground
  /** Inverse le contraste d'un badge : le disque devient un contour. */
  invert: boolean
  /** Taille de police, en fraction de la largeur de la fenêtre. */
  size: number
  /** Mode de floutage. Ignoré hors `redaction`. */
  redaction: RedactionMode
  /** Forme de la zone floutée, inscrite dans `rect`. Ignoré hors `redaction`. */
  redactionShape: RedactionShape
  /** Couleur du trait et du texte, en hexadécimal. */
  color: string
  /** Épaisseur du trait, en fraction de la largeur de la fenêtre. */
  strokeWidth: number
  /** Rayon des coins d'un `box`, en fraction de la largeur de la fenêtre. */
  radius: number
  /** Taille de la tête d'une `arrow`, en fraction de la largeur de la fenêtre. */
  arrowHead: number
  /** Opacité du remplissage d'un `box` ou d'une `ellipse`. 0 ⇒ contour seul. */
  fill: number
  /** Couleur du remplissage, distincte de celle du trait. */
  fillColor: string
  /** Contour d'un `box` ou d'une `ellipse`. Sans fond, il se trace quand même :
   *  une forme ne peut pas être invisible. */
  stroke: boolean
  /** Opacité du contour d'un `box` ou d'une `ellipse`, comme `fill` pour le fond. */
  strokeOpacity: number
  /** Opacité du calque entier. */
  opacity: number
  /** Ombre portée, 0 → 1. Sans effet sur un masquage, qui cache sans dessiner. */
  shadow: number
}

/** Regroupement de calques. `kind` discrimine un groupe d'une annotation dans
 *  un `LayerNode` — un groupe n'a pas de géométrie propre, il n'existe que dans
 *  la pile. */
export type LayerGroup = {
  id: string
  kind: 'group'
  name: string
  collapsed: boolean
  /** Masque ou verrouille tout le sous-arbre : un enfant hérite du plus
   *  restrictif de ses ancêtres. */
  hidden: boolean
  locked: boolean
  children: LayerNode[]
}

export type LayerNode = Annotation | LayerGroup

/** Retouche manuelle d'une fenêtre, appliquée par-dessus la disposition. Les
 *  décalages sont en largeurs de fenêtre — le repère de `layoutOffsets` — et
 *  `scale` multiplie la largeur commune que la composition a calculée. */
export type Placement = { scale: number; dx: number; dy: number }

export const DEFAULT_PLACEMENT: Placement = { scale: 1, dx: 0, dy: 0 }

/** Position du screenshot dans un écran plus petit que lui, à la manière
 *  d'`object-position` : par axe, la part du débord rognée avant. 0 montre le
 *  début de l'image, 1 la fin, 0,5 le milieu. Sans effet sur un axe qui tient. */
/** Le zoom et le mode de cadrage individuel ne concernent que les mockups. */
export type Pan = { x: number; y: number; zoom?: number; fit?: Settings['mockupFit'] }
export const MAX_ZOOM = 3

export const DEFAULT_PAN: Pan = { x: 0.5, y: 0.5 }

export type Shot = {
  id: string
  name: string
  image: HTMLImageElement
  palette: Palette
  /** Pile de calques, du fond vers l'avant. */
  layers: LayerNode[]
  /** Retouche manuelle de cette fenêtre. Absent ⇒ `DEFAULT_PLACEMENT`. */
  placement?: Placement
  /** Part du screenshot visible quand il déborde de son écran. Absent ⇒ centré. */
  pan?: Pan
}

export type Composition = {
  /** Affectations locales par groupe de studios, hors du style. */
  screens?: StudioSources
  layout: LayoutKind
  /** Écartement entre fenêtres, en fraction de la largeur de la fenêtre. */
  spread: number
  /** Convergence des fenêtres en `tilt3d`, en degrés. */
  converge: number
  /** Décalage vertical entre fenêtres, en fraction de la largeur du canvas. */
  elevation: number
  /** Colonnes de la grille `side`. 0 ⇒ choisies pour le ratio du canvas. */
  columns: number
  /** Décalage vertical de la composition entière, en largeurs de fenêtre. */
  offsetY: number
}

export type Watermark = {
  /** Image fournie par l'utilisateur, stockée en dataURL (aucun asset livré). */
  dataUrl: string
  position: WatermarkPosition
  opacity: number
  /** Largeur, en fraction de la largeur du canvas. */
  size: number
}

/** Un réglage complet, nommé et réutilisable. Remplace toute idée de « brand
 *  kit » d'équipe : c'est un objet local, partageable par fichier `.json`. */
export type Style = {
  id: string
  name: string
  settings: Settings
  watermark?: Watermark
}

/** Ce que `renderScene` a besoin de connaître. Les images y sont déjà décodées :
 *  le moteur de rendu est synchrone, c'est l'appelant qui charge. */
export type Scene = {
  /** Un studio à plusieurs écrans lit les shots dans l'ordre des appareils. */
  shots: Shot[]
  palette: Palette
  settings: Settings
  composition: Composition
  /** Image de fond décodée, requise si `settings.background === 'image'`. */
  backgroundImage?: HTMLImageElement
  stageImage?: HTMLImageElement
  watermark?: { image: HTMLImageElement; mark: Watermark }
  /** Saisie de texte en cours : le caret est dessiné par le moteur, seule façon
   *  qu'il tombe au bon pixel quelle que soit l'échelle et la rotation. `blink`
   *  porte la phase du clignotement — la pastille, elle, reste affichée même
   *  vide, sinon elle disparaîtrait une fois sur deux. Absent de la scène
   *  d'export : un caret n'a rien à faire dans le fichier. */
  editing?: { id: string; caret: number; blink: boolean }
}

export type QueueStatus = 'queued' | 'rendering' | 'done' | 'skipped' | 'error'

export type QueueItem = {
  shotId: string
  status: QueueStatus
  /** 0 à 1 pendant `rendering`. */
  progress: number
  error?: string
}

/** Un export passé, relisible depuis IndexedDB. On stocke aussi le screenshot
 *  d'origine : sans lui, « réouvrir » ne rouvrirait qu'une image plate. */
export type HistoryEntry = {
  id: string
  createdAt: number
  name: string
  ratio: Ratio
  scale: number
  bytes: number
  storedBytes?: number
  settings: Settings
  styleId?: string
  thumbnail: string
  /** Sources supplémentaires et calques, chargés à la demande avec le rendu. */
  studio?: { composition?: Composition; others: Blob[]; shots: Pick<Shot, 'name' | 'layers' | 'pan' | 'placement'>[] }
  blob: Blob
  source: Blob
}

export const DEFAULT_SETTINGS: Settings = {
  padding: 0.065,
  ratio: '4:3',
  radius: 0.018,
  titleBar: true,
  theme: 'auto',
  url: 'example.com',
  blur: 8,
  shapes: 4,
  shapeOpacity: 0.75,
  saturation: 1,
  contrast: 1,
  grain: 0.35,
  seed: 1,
  ditherCell: 0.006,
  ditherAngle: 45,
  // Le grain est du bruit : il fait exploser un PNG. Mesuré à l'échelle 3,
  // 8,4 Mo en PNG contre 0,8 Mo en WebP, pour un résultat visuellement
  // identique. Là où l'encodeur WebP manque, `supportsWebp()` ramène au PNG.
  format: 'webp',
  // Le screenshot nu — coins arrondis, ombre portée — plutôt qu'un faux
  // navigateur : tout screenshot ne vient pas du web, et le cadre `browser`
  // reste à un clic.
  frame: 'none',
  finish: 'silver',
  mockupFit: 'cover',
  orientation: 'auto',
  deviceRatio: false,
  screenRatio: 'auto',
  islandSide: 'left',
  background: 'mesh',
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
  lighting: 'neutral',
  shadow: 1,
}

export const DEFAULT_COMPOSITION: Composition = {
  layout: 'single',
  spread: 0.64,
  converge: 11,
  elevation: 0.0225,
  columns: 0,
  offsetY: 0,
}
