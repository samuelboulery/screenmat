# Overview

Use Screenmat to prepare screenshots for a guide, a bug report or release notes.
The [CLI](#cli), [Node.js API](#api) and [MCP server](#mcp) share the web
editor's rendering engine. You can save a style in the editor and reuse it
when a script updates your screenshots.

## What you can do

- Capture a web page from its URL — your dev server included — in a headless
  browser on your own machine.
- Frame a screenshot (`browser`, `macbook`, `iphone`, or no frame at all).
- Set up any of [nine mockups and nineteen 3D studios](#scene-mockups). The package ships with the original studio renders and six backdrops.
- Place two or three different images in one studio. Set the crop, zoom, fit and layers on each shot independently.
- Generate a deterministic background — from the screenshot colours (`mesh`, `gradient`, `solid`), the real macOS wallpapers from Big Sur to Golden Gate (`tahoe-dark`, `sonoma-light`, …), the Windows ones from XP to 11 (`windows-11-dark`, `windows-xp`, …), dithered (`bayer`, `halftone`, `atkinson`, `contours`, `truchet`, … eleven patterns) — or use an image.
- Place annotations: text, badges, arrows, lines, boxes, ellipses.
- Redact a region — blurred, pixelated, or filled, **baked into the pixels**.
- Compose several shots (`stack`, `side`, `tilt3d`) in one visual.
- Stamp a watermark.
- Recall a style saved from the app by name, so a machine never restates a
  dozen settings.

## Requirements

- **Node 24 or newer.** From npm, `pnpm dlx screenmat` or `pnpm add -D screenmat`;
  the package is compiled JavaScript, also attached to each GitHub release as
  `screenmat.tgz`. From a clone, Node runs the TypeScript in
  `cli/` directly — there is no build step.
- **Wallpapers.** The macOS and Windows backgrounds are © Apple and © Microsoft
  and are not in the package; they work from a clone only.
- **`@napi-rs/canvas`**, which provides Canvas 2D outside the browser. It ships
  as an `optionalDependency`, together with `@modelcontextprotocol/sdk` and
  `zod` for the MCP server. The web bundle contains none of them.
- **To capture a URL only:** `playwright-core`, also optional, and a browser —
  the installed Google Chrome, or `pnpm exec playwright-core install chromium`.

## Quickstart

Run the CLI next to an image called `screenshot.png`.

```bash
pnpm dlx screenmat screenshot.png   # from a clone: pnpm cli screenshot.png
# Output with WebP support: screenshot-screenmat.webp
```

```ts
// Install once with pnpm add screenmat.
import { render } from 'screenmat/node'
import { writeFile } from 'node:fs/promises'

const { buffer, format } = await render({
  input: 'screenshot.png',
  settings: { frame: 'macbook', ratio: '16:9' },
  scale: 2,
})

await writeFile(`hero.${format}`, buffer)
```

```bash
# AI agent — register the MCP server once.
claude mcp add screenmat -- pnpm dlx --package=screenmat screenmat-mcp
# From a clone: claude mcp add screenmat -- node /absolute/path/to/screenmat/cli/mcp.ts
```

## Multi-device scenes

```bash
pnpm exec screenmat desktop.png phone.png --frame duet
pnpm exec screenmat tablet.png phone.png --frame tandem
pnpm exec screenmat desktop.png tablet.png phone.png --frame patio
```

The gallery lets you drop files onto empty screens and drag between screens to swap them.
For the CLI, Node.js or MCP, assign the same images by ordering the [shots](#scene-3d-studios).
To swap two screens, swap the shot objects, including their crop and layers.
To add a missing image, supply its shot before rendering. Inspect each new crop before placing masks.

## Supported settings

For settings without a CLI flag or MCP parameter, use a [scene file](#scene)
with `--spec` or call `render()` from Node.js.

| Capability | CLI | MCP | Node API |
| --- | --- | --- | --- |
| Frame, ratio, padding, radius, rotation, theme, URL, seed, grain, shadow | yes | yes | yes |
| `blur`, `shapes`, `shapeOpacity`, `saturation`, `contrast` | `--spec` only | no | yes |
| Mockup finish, angles, lighting and backdrop | yes | yes | yes |
| Per-screen crop, fit and zoom | `--spec` | yes | yes |
| Annotation layers | `--spec` only | yes | yes |
| `radius`, `arrowHead`, `invert`, `hidden` on a layer | `--spec` only | no | yes |
| Multi-shot composition | `--spec` only | `layout`, `spread`, `columns`, `offsetY` | yes |
| Watermark, frozen palette, background image | `--spec` only | no | yes |
| Named style | yes | yes | yes |
| Capture a URL | positional URL | `screenmat_capture` | `capture()` |

## Reproducible output

All interfaces call `renderScene()`. For byte comparisons use the same release, input bytes, settings, scale, OS, CPU architecture and Node.js environment. The package pins the native Canvas version and bundles the renderer fonts. Browser rasterisation and image encoders can produce small pixel or file differences. Use the Node.js renderer for reproducible build artefacts.

## Local processing

Screenmat renders images on your device. The web app loads a cookieless page
counter from [Cloudflare](https://developers.cloudflare.com/web-analytics/).
The CLI, API and MCP tools only need the network when you ask them to capture a URL.

Redactions are part of the exported pixels. For sensitive text, use a solid
rectangle over the full area and check the exported image before sharing.

## Where to go next

- [CLI](#cli) — every flag, with its default and its bounds.
- [MCP server](#mcp) — the four tools and their file permissions.
- [Node API](#api) — `render()`, `inspect()` and `capture()`.
- [Scene format](#scene) — the full JSON, field by field.
- [Coordinates](#coordinates) — read this before placing a single layer.
- [Styles](#styles) — set it once in the app, recall it by name.
- [Recipes](#recipes) — short, runnable examples, and troubleshooting.
