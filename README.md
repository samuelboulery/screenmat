<div align="center">

<img src="https://raw.githubusercontent.com/samuelboulery/screenmat/main/public/apple-touch-icon.png" width="64" height="64" alt="">

# Screenmat

**Frame a screenshot, point out a detail and hide private information.**

[Open the editor](https://screenmat.vercel.app/app/) · [Landing page](https://screenmat.vercel.app/) · [MIT licence](https://github.com/samuelboulery/screenmat/blob/main/LICENSE) · [Français](https://github.com/samuelboulery/screenmat/blob/main/README.fr.md)

</div>

## What is it for?

Screenmat is a small open-source side project for preparing screenshots for bug reports, tutorials and release notes. Paste a screenshot, draw an arrow to the button that failed and cover your email address with a solid mask. Everything happens in your browser. Your images stay on your device.

For a series of screenshots, pick a frame and let Screenmat build a background from the image colours. Save the style for the next shot, then export as WebP or PNG.

[![Screenmat showing a poppy with a labelled arrow, a blurred location and a masked address](https://raw.githubusercontent.com/samuelboulery/screenmat/main/docs/assets/editor.webp)](https://screenmat.vercel.app/app/?demo=notes)

[Try this example in the editor](https://screenmat.vercel.app/app/?demo=notes)

## Device mockups and print

Choose from nine mockups, six backdrops and nineteen 3D studios. Drop a screenshot onto a display in the gallery, drag between displays to swap them, or add an image to an empty slot. Adjust each crop and zoom before applying the scene.

The package includes the original studio renders, backdrops, fonts and [offline reference](public/docs/overview.md). To reproduce a three-screen layout with the CLI, pass the MacBook Pro, iPad and iPhone screenshots in that order.

```sh
pnpm add -D screenmat
pnpm exec screenmat desktop.png tablet.png phone.png --frame patio --out trio.webp
```

For independent crops or masks, save the [studio example](public/docs/scene.md#3d-studios) as `scene.json` and run `pnpm exec screenmat --spec scene.json`. The same scene works with `render()` from `screenmat/node` and the `screenmat_render` MCP tool.

## Run locally

You'll need **Node.js 24+** and **pnpm 10**.

```sh
git clone https://github.com/samuelboulery/screenmat.git
cd screenmat
pnpm install --frozen-lockfile
pnpm dev
```

Open the address printed by Vite. The landing page is at `/` or `/fr/`, and the editor is at `/app/`. No account or API key is required.

## Use it in a script

To frame a local image without cloning the project, run this command in the folder containing `screenshot.png`.

```sh
pnpm dlx screenmat screenshot.png --frame macbook
```

See the [CLI guide](https://screenmat.vercel.app/docs/cli/), [Node.js API](https://screenmat.vercel.app/docs/api/) or [MCP server setup](https://screenmat.vercel.app/docs/mcp/).

[Wallpaper credits and terms](https://github.com/samuelboulery/screenmat/blob/main/public/wallpapers/NOTICE.md)
