import type { editorEn } from './editor.en.ts'

export const editorFr: typeof editorEn = {
  brand: 'Screenmat', dev: 'CLI & MCP', useStyle: 'Automatiser ce style', getStyle: 'Télécharger le style',
  cli: 'Lancez cette commande dans le dossier du style et de votre image. Remplacez capture.png par son nom.',
  mcp: 'Placez empreinte.screenmat.json dans ~/.screenmat/styles/. Passez ces arguments à screenmat_render avec le chemin local de votre image.',
  studio: {
    cli: 'Placez le style et les captures dans le même dossier. Remplacez les noms des fichiers en gardant l’ordre des appareils.',
    mcp: 'Placez empreinte.screenmat.json dans ~/.screenmat/styles/. Dans les arguments de screenmat_render, indiquez le chemin de chaque capture à la place du nom proposé.',
  },
  styleNote: 'Le style reprend les réglages du cadre et du fond. Les images, annotations, masques et filigranes en sont exclus.',
  fallback: 'Pour un fond personnel ou un fond système, consultez le guide des scènes.',
  code: 'Copier le code', copyError: 'Sélectionnez le code pour le copier manuellement.',
  guides: 'Guides développeurs', command: 'Ligne de commande', server: 'Serveur MCP', api: 'API Node.js', spec: 'Format de scène',
  image: 'Image', annotate: 'Annoter', panels: 'Masquer les panneaux', restore: 'Afficher les panneaux',
  fresh: 'Nouvelle session', source: 'Image originale',
  actions: { TXT: 'Ajouter du texte', ARR: 'Tracer une flèche', RDC: 'Masquer un détail' },
  gestures: { TXT: 'Cliquez sur l’image et écrivez.', NUM: 'Cliquez pour poser un numéro.', ARR: 'Glissez pour tracer une flèche.',
    LIN: 'Glissez pour tracer un trait.', BOX: 'Glissez pour tracer un rectangle.', ELL: 'Glissez pour tracer une ellipse.',
    RDC: 'Tracez une zone, puis choisissez le flou, les pixels ou l’aplat dans les réglages.' },
  newTab: 'Ouvre un nouvel onglet',
  landing: 'Retour à l’accueil',
  paste: 'Collez une capture', drop: 'ou déposez vos images sur cette page.',
  local: 'Vos images restent dans ce navigateur.', example: 'Modifier cet exemple',
  palette: 'Couleur dominante', images: 'Images et calques', settings: 'Réglages',
  tilt: '3D', preview: 'Aperçu de l’export', close: 'Retour à l’éditeur', loading: 'Ouverture…',
}
