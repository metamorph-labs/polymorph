#!/usr/bin/env node
/**
 * Writes the sign-in picture, `Resources/Pictures.xcassets/climb.imageset`, from the web app's
 * drawing (`apps/sales/src/art/climb.ts`) in the colours of Plumbline's own pairing, harbor/ember:
 * one file for light and one for dark, which the asset catalog picks by the mode drawn.
 *
 * Run it from the repository's root: `node platforms/ios/Examples/Plumbline/art.mjs`.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createJiti } from 'jiti'

const APP = import.meta.dirname
const ROOT = resolve(APP, '../../../..')
const jiti = createJiti(import.meta.url)
const { climbSvg } = await jiti.import(resolve(ROOT, 'apps/sales/src/art/climb.ts'))

// The colours the web passes (`screens/SignInPage.tsx`), read from harbor/ember's tokens. Dark's
// grid is its 15% white border laid over the dark sky, as one colour.
const LIGHT = {
  sky: '#fbece9',
  column: '#9f5d51',
  columnSoft: '#fdded8',
  line: '#0f0807',
  target: '#6e5f5d',
  mark: '#9f5d51',
  grid: '#e4d3d0',
}
const DARK = {
  sky: '#160e0d',
  column: '#9f5d51',
  columnSoft: '#5a3c37',
  line: '#fff8f7',
  target: '#bdadaa',
  mark: '#9f5d51',
  grid: '#393231',
}

const set = resolve(APP, 'Resources/Pictures.xcassets/climb.imageset')
mkdirSync(set, { recursive: true })
writeFileSync(resolve(set, 'climb.svg'), `${climbSvg(LIGHT)}\n`)
writeFileSync(resolve(set, 'climb-dark.svg'), `${climbSvg(DARK)}\n`)
const contents = {
  images: [
    { filename: 'climb.svg', idiom: 'universal' },
    {
      appearances: [{ appearance: 'luminosity', value: 'dark' }],
      filename: 'climb-dark.svg',
      idiom: 'universal',
    },
  ],
  info: { author: 'xcode', version: 1 },
  properties: { 'preserves-vector-representation': true },
}
writeFileSync(resolve(set, 'Contents.json'), `${JSON.stringify(contents, null, 2)}\n`)
