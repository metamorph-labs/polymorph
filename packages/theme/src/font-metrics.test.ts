import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { deriveFontStacks } from './derive'
import { emitThemeCSS } from './emit'
import { emitDart } from './emit-dart'
import { emitKotlin } from './emit-kotlin'
import { emitSwift } from './emit-swift'
import { emitTokenDocument } from './emit-tokens'
import { exampleQuietSystem } from './examples'
import { FONT_CATALOGUE } from './font-catalogue'
import { readFontFile } from './font-file'
import { fallbackFace } from './font-fallback'
import { LOCAL_FONT_METRICS, WEB_FONT_METRICS } from './font-metrics.gen'
import { resolveTheme } from './resolve-theme'
import { FONT_ROLES, fontPackage, fontSlot, LOCAL_FALLBACK_FONTS, type FontMetrics } from './seeds'
import { composeTheme, parsePalette, parseSystem, type System } from './systems'

/**
 * The fallback faces' metrics law. Each web font a house system names or the font catalogue
 * lists (`font-catalogue.ts`) has a row in `font-metrics.gen.ts`, and each row agrees with the
 * font file a page loads for that family.
 * `node scripts/font-metrics.mjs` writes the rows from the same files, so a row that disagrees
 * names a font package that moved to another release of the font: run the script again.
 *
 * The local fonts' rows are read from macOS's copies and are not checked here, because a machine
 * that runs this law need not have them.
 */

const ROOT = process.cwd()
const DESIGN = (dir: string) => resolve(ROOT, 'design', dir)

const SYSTEMS: System[] = readdirSync(DESIGN('systems'))
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => parseSystem(JSON.parse(readFileSync(resolve(DESIGN('systems'), file), 'utf8'))))

const paletteOf = (system: System) =>
  parsePalette(
    JSON.parse(readFileSync(resolve(DESIGN('palettes'), `${system.defaultPalette}.json`), 'utf8')),
  )

const houseFamilies = (): string[] =>
  [
    ...new Set(
      SYSTEMS.flatMap((system) => FONT_ROLES.map((role) => fontSlot(system.fonts, role).family)),
    ),
  ].sort()

/** The docs site installs every face a house system names and the catalogue lists. */
const fromSite = createRequire(resolve(ROOT, 'apps/docs/package.json'))

/** The file a page loads for the family's Latin text at the regular weight, as the script reads it. */
function fontFile(family: string): Uint8Array {
  const pkg = fontPackage(family)
  const slug = pkg.slice(pkg.indexOf('/') + 1)
  const name = family.endsWith(' Variable')
    ? `${slug}-latin-wght-normal.woff2`
    : `${slug}-latin-400-normal.woff2`
  return new Uint8Array(readFileSync(fromSite.resolve(`${pkg}/files/${name}`)))
}

/** How far a row may be from its file: a font's next release may round its metrics again. */
const TOLERANCE = 0.01

describe('the web fonts’ metrics', () => {
  it('has a row for every family a house system names or the catalogue lists, and for no other', () => {
    const known = new Set([...houseFamilies(), ...FONT_CATALOGUE.map((entry) => entry.family)])
    expect(Object.keys(WEB_FONT_METRICS).sort()).toEqual([...known].sort())
  })

  it('agrees with each family’s font file', () => {
    const decompress = (bytes: Uint8Array) => new Uint8Array(brotliDecompressSync(bytes))
    for (const [family, row] of Object.entries(WEB_FONT_METRICS)) {
      const file = readFontFile(fontFile(family), decompress)
      expect(row.unitsPerEm, family).toBe(file.unitsPerEm)
      for (const key of ['ascent', 'descent', 'lineGap'] as const) {
        expect(Math.abs(row[key] - file[key]), `${family} ${key}`).toBeLessThanOrEqual(
          TOLERANCE * file.unitsPerEm,
        )
      }
      expect(Math.abs(row.xWidthAvg - file.xWidthAvg), `${family} xWidthAvg`).toBeLessThanOrEqual(
        TOLERANCE * file.xWidthAvg,
      )
    }
  })

  it('has a row for the local font of every fallback class', () => {
    for (const local of Object.values(LOCAL_FALLBACK_FONTS)) {
      expect(LOCAL_FONT_METRICS[local], local).toBeDefined()
    }
  })
})

describe('the fallback faces', () => {
  /** Arial's own metrics, so the face over Arial is Arial unscaled. */
  const ARIAL: FontMetrics = {
    unitsPerEm: 2048,
    ascent: 1854,
    descent: -434,
    lineGap: 67,
    xWidthAvg: 904,
  }

  it('scales the local font to the family’s mean advance and matches its line metrics', () => {
    const face = fallbackFace({ family: 'Acme Sans', metrics: ARIAL }, 'sans')
    expect(face).toEqual({
      family: 'Acme Sans (Arial)',
      local: 'Arial',
      sizeAdjust: 100,
      ascentOverride: 90.53,
      descentOverride: 21.19,
      lineGapOverride: 3.27,
    })
    // Twice as wide a font draws Arial twice as large, and the overrides shrink to match.
    const wide = fallbackFace(
      { family: 'Acme Wide', metrics: { ...ARIAL, xWidthAvg: 1808 } },
      'sans',
    )
    expect(wide?.sizeAdjust).toBe(200)
    expect(wide?.ascentOverride).toBe(45.26)
  })

  it('names each house system’s face after its web font and before the class’s stack', () => {
    for (const system of SYSTEMS) {
      const theme = resolveTheme(composeTheme(system, paletteOf(system)))
      for (const role of FONT_ROLES) {
        const family = fontSlot(system.fonts, role).family
        const stack = theme.fonts[role]
        expect(stack, `${system.name} ${role}`).toMatch(
          new RegExp(`^"${family}", "${family} \\((Arial|Times New Roman|Courier New)\\)", ui-`),
        )
      }
    }
  })

  it('writes a face for each family the pairing names, and each face the stacks name', () => {
    for (const system of SYSTEMS) {
      const theme = resolveTheme(composeTheme(system, paletteOf(system)))
      const css = emitThemeCSS(theme)
      const declared = [...css.matchAll(/@font-face \{\n {2}font-family: "([^"]+)";/g)].map(
        (match) => match[1],
      )
      const named = new Set(
        FONT_ROLES.map((role) => /^"[^"]+", "([^"]+)"/.exec(theme.fonts[role])?.[1]),
      )
      expect(new Set(declared), system.name).toEqual(named)
      expect(declared.length, `${system.name}: a face once`).toBe(named.size)
    }
  })

  it('leaves a family with no metrics as it was', () => {
    // The example system's families are not in the catalogue and give no metrics.
    const theme = resolveTheme(composeTheme(exampleQuietSystem, paletteOf(SYSTEMS[0]!)))
    const stacks = deriveFontStacks(theme.axes, theme.seeds)
    for (const role of FONT_ROLES) expect(stacks[role], role).not.toContain('(')
    expect(emitThemeCSS(theme)).not.toContain('@font-face')
  })

  it('takes a system’s own metrics for a family the catalogue does not measure', () => {
    const own: System = {
      ...exampleQuietSystem,
      fonts: { ...exampleQuietSystem.fonts, body: { family: 'Acme Sans', metrics: ARIAL } },
    }
    const theme = resolveTheme(composeTheme(own, paletteOf(SYSTEMS[0]!)))
    expect(theme.fonts.body.startsWith('"Acme Sans", "Acme Sans (Arial)", ui-sans-serif')).toBe(
      true,
    )
    expect(emitThemeCSS(theme)).toContain('font-family: "Acme Sans (Arial)";')
  })

  it('stays out of the token document and the native sources', () => {
    for (const system of SYSTEMS) {
      const theme = resolveTheme(composeTheme(system, paletteOf(system)))
      const outputs = [
        JSON.stringify(emitTokenDocument(theme)),
        emitSwift(theme),
        emitKotlin(theme),
        emitDart(theme),
      ]
      for (const output of outputs) {
        expect(output, system.name).not.toMatch(/\((Arial|Times New Roman|Courier New)\)/)
        expect(output, system.name).not.toContain('size-adjust')
      }
    }
  })
})
