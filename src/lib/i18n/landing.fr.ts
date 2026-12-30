import type { landingEn } from './landing.en.ts'

export const landingFr: typeof landingEn = {
  flowers: ['Pavot', 'Iris', 'Cosmos'],
  layers: ['Lieu', 'Adresse', 'Repère', 'Légende'],
  stamens: 'Les étamines',
  plate: 'Fiche du pavot',
  compare: 'Voir le cadre',
  unavailable: 'Ce tirage est indisponible.',
  dev: {
    mcp: 'Connectez le serveur MCP à votre agent. Passez ces arguments à screenmat_render depuis le dossier de l’image.',
    setup: 'Ajoutez cette entrée à la configuration JSON de votre client MCP. Le serveur local communique par entrée et sortie standard.',
    node: 'Installez screenmat avec pnpm add screenmat, puis exécutez cet exemple dans un fichier .mjs avec Node.js 24 ou plus récent.',
    json: 'Configuration JSON',
    call: 'Voir l’appel',
    copied: 'Copié',
    manual: 'Copiez la sélection',
    guide: (label) => 'Guide ' + label,
  },
  toLight: 'Passer au thème clair',
  toDark: 'Passer au thème sombre',
  keys: { t: 'Texte', a: 'Flèche', r: 'Rectangle', b: 'Flou' },
  texts: {
    demo: ['Cœur de l’iris', 'Iris des jardins', 'Le pétale'],
    user: ['Regardez ici', 'Nouveau', 'On livre'],
  },
  added: (name, baked, touch) => {
    if (baked) return 'Zone floutée dans l’image.'
    return touch ? `Calque « ${name} » ajouté.` : `${name} · ⌫ pour annuler`
  },
  undone: 'Dernière annotation retirée.',
  yours: 'Votre capture reste dans ce navigateur.',
  unreadable: 'Ce fichier n’a pas pu être lu comme une image.',
  demoUnavailable: (status) => `Capture de démo indisponible (${status})`,
  demoFailed: 'La démo n’a pas pu se charger.',
  noImage: 'Aucune image là-dedans. Collez une capture, ou déposez un PNG, un JPEG ou un WebP.',
  handoffFailed: 'La capture n’a pas pu être transmise à l’éditeur.',
}
