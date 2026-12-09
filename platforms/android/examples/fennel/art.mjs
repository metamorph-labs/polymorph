#!/usr/bin/env node
// Writes `app/src/main/assets/art/<key>.webp` from each of the web app's
// drawings (`apps/landing/src/art/*.svg`). Android draws no SVG, so each drawing
// is rasterised by Playwright's Chromium at 960 pixels on its longest edge and
// written as WebP by `cwebp`.
//
// Run it from the repository root, after `pnpm install`:
// `node platforms/android/examples/fennel/art.mjs`.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { chromium } from 'playwright'

const ROOT = resolve(import.meta.dirname, '../../../..')
const ART = resolve(ROOT, 'apps/landing/src/art')
const OUT = resolve(import.meta.dirname, 'app/src/main/assets/art')
const EDGE = 1200

mkdirSync(OUT, { recursive: true })
const scratch = mkdtempSync(join(tmpdir(), 'fennel-art-'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const files = readdirSync(ART).filter((name) => name.endsWith('.svg') && name !== 'mark.svg')
  for (const file of files) {
    const svg = readFileSync(join(ART, file), 'utf8')
    const box = /viewBox=['"]([\d.\s-]+)['"]/.exec(svg)?.[1]?.trim().split(/\s+/).map(Number)
    const [width, height] = box === undefined ? [1500, 1000] : [box[2], box[3]]
    const scale = EDGE / Math.max(width, height)
    const w = Math.round(width * scale)
    const h = Math.round(height * scale)
    await page.setViewportSize({ width: w, height: h })
    const uri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    await page.setContent(
      `<html><body style="margin:0"><img src="${uri}" width="${w}" height="${h}" style="display:block"></body></html>`,
    )
    await page.waitForFunction(() => document.images[0]?.complete)
    const png = join(scratch, file.replace(/\.svg$/, '.png'))
    await page.screenshot({ path: png, clip: { x: 0, y: 0, width: w, height: h } })
    const target = join(OUT, file.replace(/\.svg$/, '.webp'))
    execFileSync('cwebp', ['-quiet', '-q', '78', png, '-o', target])
  }
  console.error(`art.mjs: ${files.length} drawings -> ${OUT}`)
} finally {
  await browser.close()
  rmSync(scratch, { recursive: true, force: true })
}
