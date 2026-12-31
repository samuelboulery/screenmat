<div align="center">

<img src="https://raw.githubusercontent.com/samuelboulery/screenmat/main/public/apple-touch-icon.png" width="64" height="64" alt="">

# Screenmat

**Encadrez une capture, signalez un détail et masquez les informations privées.**

[Ouvrir l’éditeur](https://screenmat.vercel.app/app/) · [Landing page](https://screenmat.vercel.app/fr/) · [Licence MIT](https://github.com/samuelboulery/screenmat/blob/main/LICENSE) · [English](https://github.com/samuelboulery/screenmat/blob/main/README.md)

</div>

## À quoi ça sert ?

Screenmat est un petit projet open source pour préparer les captures d’un rapport de bug, d’un tutoriel ou de notes de version. Collez une capture, ajoutez une flèche vers le bouton qui ne répond plus et cachez votre adresse e-mail sous un masque opaque. Tout se fait dans le navigateur. Vos images restent sur votre appareil.

Pour illustrer une série d’étapes, choisissez un cadre et laissez Screenmat composer un fond à partir des couleurs de l’image. Enregistrez le style pour la prochaine capture, puis exportez en WebP ou en PNG.

[![L’éditeur Screenmat avec une flèche légendée sur un coquelicot, un lieu flouté et une adresse masquée](https://raw.githubusercontent.com/samuelboulery/screenmat/main/docs/assets/editor.fr.webp)](https://screenmat.vercel.app/app/?demo=notes)

[Essayer cet exemple dans l’éditeur](https://screenmat.vercel.app/app/?demo=notes)

## Mockups et supports imprimés

La galerie propose neuf mockups, six décors et dix-neuf studios 3D. Déposez une capture sur un écran, glissez-la sur un autre pour les intervertir ou ajoutez une image à un emplacement vide. Réglez le cadrage et le zoom de chaque écran avant de valider.

Le paquet contient les rendus des studios, les décors, les polices et la [documentation hors ligne](public/docs/overview.md). Pour composer un trio en ligne de commande, passez les captures dans l’ordre MacBook Pro, iPad et iPhone.

```sh
pnpm add -D screenmat
pnpm exec screenmat desktop.png tablet.png phone.png --frame patio --out trio.webp
```

Pour régler chaque cadrage ou masque, enregistrez [l’exemple de studio](public/docs/scene.md#3d-studios) dans `scene.json`, puis lancez `pnpm exec screenmat --spec scene.json`. La même scène fonctionne avec `render()` de `screenmat/node` et l’outil MCP `screenmat_render`.

## Lancer le projet en local

Il faut **Node.js 24 ou plus** et **pnpm 10**.

```sh
git clone https://github.com/samuelboulery/screenmat.git
cd screenmat
pnpm install --frozen-lockfile
pnpm dev
```

Ouvrez l’adresse indiquée par Vite. La landing page se trouve sur `/fr/` en français et sur `/` en anglais. L’éditeur est sur `/app/`. Aucun compte ni clé d’API à configurer.

## Utiliser Screenmat dans un script

Pour encadrer une image sans cloner le projet, lancez cette commande dans le dossier qui contient `screenshot.png`.

```sh
pnpm dlx screenmat screenshot.png --frame macbook
```

Consultez le [guide du CLI](https://screenmat.vercel.app/docs/cli/), l’[API Node.js](https://screenmat.vercel.app/docs/api/) ou la [configuration du serveur MCP](https://screenmat.vercel.app/docs/mcp/).

[Crédits et conditions des fonds d’écran](https://github.com/samuelboulery/screenmat/blob/main/public/wallpapers/NOTICE.md)
