#!/usr/bin/env node
// Draws the README's pictures of the screens in .github/readme/showcase/: each spec is drawn
// with `polymorph render` in the themes below, and the drawings are laid out into one picture in
// Chromium. Run it after a change to a member, a system or a palette that the pictures show:
//
//   node scripts/readme-images.mjs
//
// The pictures of the demo apps (apps/docs/public/demos/) and of Fernlight on iPhone and Android
// (.github/readme/fernlight-*.png) are taken from the running apps, so this script leaves them.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pictures = join(root, '.github/readme')
const showcase = join(pictures, 'showcase')
const scratch = mkdtempSync(join(tmpdir(), 'readme-images-'))

// One screen in four themes, so a reader sees that the theme decides the look.
const HERO = [
  { system: 'pop', palette: 'orchid', mode: 'light' },
  { system: 'journal', palette: 'umber', mode: 'light' },
  { system: 'pebble', palette: 'verdigris', mode: 'light' },
  { system: 'flint', palette: 'amethyst', mode: 'dark' },
]

// The same screen before and after the README's brand pins, light and dark.
const BRAND = [
  { system: 'plain', palette: 'neutral', mode: 'light', caption: 'The built-in look' },
  {
    system: 'plain',
    palette: join(showcase, 'acme.json'),
    mode: 'light',
    caption: 'Your brand colours pinned',
  },
  {
    system: 'plain',
    palette: join(showcase, 'acme.json'),
    mode: 'dark',
    caption: 'The dark mode it works out',
  },
]

let drawn = 0
function render(spec, { system, palette, mode }, viewport) {
  const out = join(scratch, String(drawn++))
  execFileSync(
    process.execPath,
    [
      join(root, 'packages/cli/bin/polymorph.js'),
      'render',
      join(showcase, `${spec}.json`),
      ...['--data', join(showcase, `${spec}.data.json`)],
      ...['--system', system, '--palette', palette, '--mode', mode],
      ...['--viewports', viewport, '--out', out],
    ],
    { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
  )
  return pathToFileURL(join(out, `populated-${viewport}.png`)).href
}

function label({ system, palette }) {
  return `${system} · ${palette.endsWith('.json') ? 'your palette' : palette}`
}

// A row of phone drawings, each cut to the top of the screen, with a caption under each.
function phones(items) {
  const cells = items
    .map(
      ({ src, caption }) => `<figure>
        <div class="phone"><img src="${src}"></div>
        <figcaption>${caption}</figcaption>
      </figure>`,
    )
    .join('')
  return `<style>
    body { margin: 0 }
    #sheet { display: flex; gap: 24px; padding: 8px; width: max-content }
    figure { margin: 0 }
    .phone { width: 375px; height: 700px; overflow: hidden; border-radius: 28px;
      border: 1px solid rgb(127 127 127 / 0.35) }
    .phone img { width: 375px; display: block }
    figcaption { font: 26px/1.3 -apple-system, system-ui, sans-serif; color: #6e7781;
      text-align: center; margin-top: 14px }
  </style><div id="sheet">${cells}</div>`
}

// The top of a desktop drawing.
function desktop(src, height) {
  return `<style>
    body { margin: 0 }
    #sheet { width: 1440px; height: ${height}px; overflow: hidden }
    img { width: 1440px; display: block }
  </style><div id="sheet"><img src="${src}"></div>`
}

const browser = await chromium.launch()
async function picture(html, file, { scale = 1, transparent = false } = {}) {
  const page = await browser.newPage({
    deviceScaleFactor: scale,
    viewport: { width: 1800, height: 1000 },
  })
  const source = join(scratch, `${file}.html`)
  writeFileSync(source, html)
  await page.goto(pathToFileURL(source).href)
  await page.waitForLoadState('load')
  await page
    .locator('#sheet')
    .screenshot({ path: join(pictures, file), omitBackground: transparent })
  await page.close()
  console.log(`wrote .github/readme/${file}`)
}

try {
  await picture(
    phones(HERO.map((theme) => ({ src: render('orders', theme, 'phone'), caption: label(theme) }))),
    'themes.png',
    { scale: 1.5, transparent: true },
  )
  await picture(
    phones(
      BRAND.map((theme) => ({ src: render('orders', theme, 'phone'), caption: theme.caption })),
    ),
    'brand.png',
    { scale: 1.5, transparent: true },
  )
  await picture(
    desktop(
      render('inbox', { system: 'pebble', palette: 'verdigris', mode: 'light' }, 'desktop'),
      440,
    ),
    'inbox.png',
  )
} finally {
  await browser.close()
  rmSync(scratch, { recursive: true, force: true })
}
