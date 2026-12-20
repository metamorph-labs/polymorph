import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import type { Registry } from '@polymorph/registry'
import {
  admitTheme,
  oklchOf,
  paletteJsonSchema,
  systemJsonSchema,
  type Admission,
} from '@polymorph/theme'

import { land, writeNamed } from './disk'
import { tokenValuesIn, valuesLiteral, VALUES_DECLARATION } from './emit'
import { ESLINT_FRAGMENT, LEGACY_FRAGMENTS, STYLELINT_FRAGMENT } from './patch'

/**
 * `polymorph theme`: theme admission from the terminal, for guest pairings.
 *
 * The catalogue verbs (`add theme:pastel`) install *our* systems by name.
 * These verbs take *yours* by path: two JSON documents a product wrote for
 * itself. `admitTheme` judges them, the same function behind the MCP's
 * `propose_theme` verdict. This repository's catalogue laws do not apply, and
 * the report says so. Nothing here reads `design/` or the vocabulary (the
 * thin-front law). The only files opened are the consumer's own, named on the
 * command line, and the engine computes everything.
 *
 * A palette that names a more-contrast partner is admitted with it: the third
 * path, or else the file named for the partner beside the palette
 * (`<partner>.json`), as a catalogue lays its palettes out.
 *
 * `emit` follows the same policy as `pnpm emit:theme`, applied to guests: the
 * output is for handoff and inspection, never an install path. A product
 * installs by keeping its two documents and compiling them in its own build
 * (`@polymorph/engine/vite`, or `polymorph add` for a vendored install), so the
 * sheet is re-derived whenever a decision changes. The banner in every emitted
 * file says so.
 *
 * `hue` reads one colour, as a palette writes one, into OKLCH with the
 * engine's own reading (`oklchOf`). A palette seeds its accent as an OKLCH
 * hue, and a brand states its colour as hex, so this is the step between them.
 */

export interface ThemeFlags {
  out?: string
  json?: boolean
  /** `emit` writes the pairing's token values into the project's lint fragments. */
  lint?: boolean
}

/**
 * The fragments whose `VALUES` name the nearest token, at the project's root,
 * under their names and the `.js` names an earlier release wrote them under.
 */
const FRAGMENTS = [ESLINT_FRAGMENT, STYLELINT_FRAGMENT, ...Object.keys(LEGACY_FRAGMENTS)]

interface ThemeCli {
  root: string
  registry: Registry
  out: (line: string) => void
}

export function themeCommand(cli: ThemeCli, items: string[], flags: ThemeFlags): { code: number } {
  const [verb, ...paths] = items
  switch (verb) {
    case 'validate':
      return validate(cli, paths)
    case 'emit':
      return emit(cli, paths, flags)
    case 'schema':
      return schema(cli, paths, flags)
    case 'hue':
      return hue(cli, paths, flags)
    case 'propose':
    case 'link':
      // The proposal and the link are the MCP tools', which answer asynchronously; `main` runs them.
      cli.out(`polymorph theme ${verb} runs through \`main\`, which waits for the tools`)
      return { code: 1 }
    default:
      cli.out(
        'polymorph theme — bring your own system\n\n' +
          '  polymorph theme validate <system.json> <palette.json> [<partner.json>]   the laws, as a report\n' +
          '  polymorph theme emit <system.json> <palette.json> [<partner.json>]       the emitted sheet (--out file.css;\n' +
          '                                                                           --lint writes its values into the lint fragments)\n' +
          '  polymorph theme schema <system|palette>                                  the JSON Schema (--out file.json)\n' +
          '  polymorph theme hue <colour>                                             a colour in OKLCH, and its accentHue (--json)\n' +
          '  polymorph theme propose "<intent>"                                        a checked pair from plain words (--save)\n' +
          '  polymorph theme link <system> [<palette>]                                a link that opens the pair in Studio (--proposal <file>)\n\n' +
          '  A palette that names a more-contrast partner is admitted with it: <partner.json>,\n' +
          '  or the file named for the partner beside the palette.\n',
      )
      return { code: verb === undefined ? 1 : 1 }
  }
}

/** Reads a consumer path as JSON. A parse failure becomes a report line, not a stack trace. */
function readDocument(cli: ThemeCli, path: string): { document: unknown } | { failure: string } {
  const absolute = resolve(cli.root, path)
  let raw: string
  try {
    raw = readFileSync(absolute, 'utf8')
  } catch (error) {
    return { failure: `could not read ${path} — ${(error as Error).message}` }
  }
  try {
    return { document: JSON.parse(raw) }
  } catch (error) {
    return { failure: `${path} is not JSON — ${(error as Error).message}` }
  }
}

function admitFromPaths(
  cli: ThemeCli,
  paths: string[],
  verb: string,
): { admission: Admission } | { code: number } {
  const [systemPath, palettePath, partnerPath] = paths
  if (!systemPath || !palettePath) {
    cli.out(`polymorph theme ${verb}: name a system JSON and a palette JSON, in that order`)
    return { code: 1 }
  }
  const system = readDocument(cli, systemPath)
  if ('failure' in system) {
    cli.out(`polymorph theme ${verb}: ${system.failure}`)
    return { code: 1 }
  }
  const palette = readDocument(cli, palettePath)
  if ('failure' in palette) {
    cli.out(`polymorph theme ${verb}: ${palette.failure}`)
    return { code: 1 }
  }
  const partner = partnerOf(cli, palettePath, palette.document, partnerPath)
  if ('failure' in partner) {
    cli.out(`polymorph theme ${verb}: ${partner.failure}`)
    return { code: 1 }
  }
  return {
    admission: admitTheme({
      system: system.document,
      palette: palette.document,
      moreContrast: partner.document,
    }),
  }
}

/**
 * The more-contrast partner a palette names: the path given, or else the file
 * named for it beside the palette. Absent when the palette names none, or when
 * no such file is there, and then admission reports the missing partner.
 */
function partnerOf(
  cli: ThemeCli,
  palettePath: string,
  palette: unknown,
  partnerPath: string | undefined,
): { document: unknown } | { failure: string } {
  if (partnerPath !== undefined) return readDocument(cli, partnerPath)
  const named = (palette as { moreContrast?: unknown } | null)?.moreContrast
  if (typeof named !== 'string') return { document: undefined }
  const beside = join(dirname(palettePath), `${named}.json`)
  return existsSync(resolve(cli.root, beside)) ? readDocument(cli, beside) : { document: undefined }
}

/** Where a missing partner can come from, after admission's own sentence. */
function partnerHint(cli: ThemeCli, admission: Admission): void {
  const named = admission.palette?.moreContrast
  if (named === undefined) return
  if (!admission.faults.some((fault) => fault.message.startsWith('moreContrast: '))) return
  cli.out(`  pass ${named}.json as a third path, or put it beside the palette`)
}

function validate(cli: ThemeCli, paths: string[]): { code: number } {
  const outcome = admitFromPaths(cli, paths, 'validate')
  if ('code' in outcome) return outcome
  const admission = outcome.admission

  if (!admission.lawful) {
    cli.out(`unlawful — ${admission.faults.length} fault(s):`)
    for (const fault of admission.faults) cli.out(`  [${fault.law}] ${fault.message}`)
    partnerHint(cli, admission)
    for (const warning of admission.warnings) cli.out(`  warning    ${warning.message}`)
    return { code: 1 }
  }

  cli.out(
    `lawful — ${admission.theme.name}: every pairing law holds in both modes ` +
      `(schema, coherence, contrast, gradients${admission.system.axes.depth === 'glass' ? ', glass' : ''}).`,
  )
  cli.out(`  chart cap  ${admission.resolved.chartCap} series may neighbour`)
  if (admission.palette.moreContrast !== undefined) {
    cli.out(`  contrast   ${admission.palette.moreContrast} under prefers-contrast: more`)
  }
  for (const font of admission.fonts) {
    cli.out(`  fonts      ${font.family} (${font.roles.join(', ')}) — install ${font.package}`)
  }

  // A name collision that `admitTheme` cannot detect, because it judges
  // documents, not names. The DOM carries the names as attributes, so a guest
  // system with a shipped system's name collides with any installed catalogue
  // CSS. This is a note, never a fault.
  const shipped = new Set(cli.registry.theme.systems.map((system) => system.name))
  if (shipped.has(admission.system.name)) {
    cli.out(
      `  note       "${admission.system.name}" is also a shipped system — a page that ` +
        'installs both wears one name for two sheets',
    )
  }
  const shippedPalettes = new Set(cli.registry.theme.palettes.map((palette) => palette.name))
  if (shippedPalettes.has(admission.palette.name)) {
    cli.out(
      `  note       "${admission.palette.name}" is also a shipped palette — same hazard, ` +
        'other half',
    )
  }

  // A warning never refuses the pairing: it names what a field left unset does.
  for (const warning of admission.warnings) cli.out(`  warning    ${warning.message}`)

  for (const exemption of admission.exemptions) cli.out(`  exempt     ${exemption}`)
  return { code: 0 }
}

function emit(cli: ThemeCli, paths: string[], flags: ThemeFlags): { code: number } {
  const outcome = admitFromPaths(cli, paths, 'emit')
  if ('code' in outcome) return outcome
  const admission = outcome.admission

  if (!admission.lawful || admission.css === undefined) {
    cli.out('polymorph theme emit: the pairing is unlawful — `validate` has the report')
    for (const fault of admission.faults) cli.out(`  [${fault.law}] ${fault.message}`)
    partnerHint(cli, admission)
    return { code: 1 }
  }

  const banner =
    `/* polymorph — emitted sheet for ${admission.theme.name}.\n` +
    ' * A HANDOFF AND INSPECTION ARTIFACT, never an install path: a product holds\n' +
    ' * its two JSON documents and compiles them in its own build\n' +
    ' * (@polymorph/engine/vite), so the sheet re-derives when a decision changes. A\n' +
    ' * pasted copy of this file is a fork that has already stopped re-deriving. */\n'
  const css = banner + admission.css

  if (flags.lint === true) {
    if (flags.out !== undefined) writeNamed(resolve(cli.root, flags.out), css)
    return lintValues(cli, admission.theme.name, admission.css)
  }

  if (flags.out !== undefined) {
    writeNamed(resolve(cli.root, flags.out), css)
    cli.out(`polymorph theme emit: wrote ${flags.out} (${(css.length / 1024).toFixed(1)}KB)`)
    return { code: 0 }
  }
  cli.out(css)
  return { code: 0 }
}

/**
 * Writes the pairing's token values into each lint fragment at the project's root. The values are what a report compares a raw value with to
 * name the nearest token. An app whose build compiles its own theme (the Vite plugin) has no
 * sheet on disk for `add` or `update` to read them from, so this is how its fragments follow a
 * change to its theme.
 */
function lintValues(cli: ThemeCli, name: string, sheet: string): { code: number } {
  const values = tokenValuesIn(sheet)
  const found = FRAGMENTS.filter((file) => existsSync(resolve(cli.root, file)))
  if (found.length === 0) {
    cli.out(
      `polymorph theme emit: there is no ${ESLINT_FRAGMENT} or ${STYLELINT_FRAGMENT} here — run it from the ` +
        "project's root",
    )
    return { code: 1 }
  }
  const written: string[] = []
  for (const file of found) {
    const path = resolve(cli.root, file)
    const text = readFileSync(path, 'utf8')
    if (!VALUES_DECLARATION.test(text)) {
      cli.out(`polymorph theme emit: ${file} declares no VALUES — kept as it is`)
      continue
    }
    const after = text.replace(VALUES_DECLARATION, `const VALUES = ${valuesLiteral(values)}\n\n`)
    if (after !== text) land(cli.root, file, after)
    written.push(file)
  }
  cli.out(
    `polymorph theme emit: the token values of ${name} are in ` +
      `${written.join(' and ') || 'no fragment'}`,
  )
  return { code: written.length === found.length ? 0 : 1 }
}

function schema(cli: ThemeCli, paths: string[], flags: ThemeFlags): { code: number } {
  const [which] = paths
  if (which !== 'system' && which !== 'palette') {
    cli.out('polymorph theme schema: say which — `system` or `palette`')
    return { code: 1 }
  }
  const document = which === 'system' ? systemJsonSchema() : paletteJsonSchema()
  const json = JSON.stringify(document, null, 2)
  if (flags.out !== undefined) {
    writeNamed(resolve(cli.root, flags.out), json + '\n')
    cli.out(`polymorph theme schema: wrote ${flags.out}`)
    return { code: 0 }
  }
  cli.out(json)
  return { code: 0 }
}

/** What `theme hue --json` prints for a colour it read. */
export interface HueReading {
  color: string
  /** OKLCH lightness, 0 to 1, to three decimals. */
  l: number
  /** OKLCH chroma, to three decimals. */
  c: number
  /** OKLCH hue in degrees, to one decimal; `null` for a grey. */
  h: number | null
  /** The hue as a palette's `accentHue` takes it, in whole degrees; `null` for a grey. */
  accentHue: number | null
}

/**
 * A colour's OKLCH lightness, chroma and hue, and the `accentHue` it gives a
 * palette. The numbers are rounded to what an 8-bit colour can tell apart: a
 * channel step moves lightness by about 0.004 and a saturated hue by a
 * fraction of a degree. `accentHue` is a whole degree, as every catalogue
 * palette writes it. A grey has no hue, so it gives no `accentHue`, and the
 * reading says what a palette with no hue does instead.
 */
function hue(cli: ThemeCli, words: string[], flags: ThemeFlags): { code: number } {
  const [written] = words
  const reading = written === undefined ? null : oklchOf(written)
  if (written === undefined || reading === null || words.length > 1) {
    const message =
      written === undefined
        ? 'polymorph theme hue: name a colour, `#rrggbb` as a palette writes one'
        : `polymorph theme hue: ${words.join(' ')} is not one colour as a palette writes one — ` +
          'write `#rrggbb`, or `rgb(r g b / a)`'
    cli.out(flags.json === true ? JSON.stringify({ error: message }, null, 2) : message)
    return { code: 1 }
  }

  const answer: HueReading = {
    color: written,
    l: Number(reading.l.toFixed(3)),
    c: Number(reading.c.toFixed(3)),
    h: reading.h === null ? null : Number(reading.h.toFixed(1)),
    accentHue: reading.h === null ? null : Math.round(reading.h) % 360,
  }
  if (flags.json === true) {
    cli.out(JSON.stringify(answer, null, 2))
    return { code: 0 }
  }

  const l = answer.l.toFixed(3)
  const c = answer.c === 0 ? '0' : answer.c.toFixed(3)
  if (answer.h === null) {
    cli.out(`${written} is oklch(${l} 0 none): lightness ${l}, chroma 0, and no hue.`)
    cli.out(
      'A grey has no hue, so no accentHue matches it: a palette whose "chromaBudget" is "none" ' +
        'draws its accent from the greys.',
    )
    return { code: 0 }
  }
  const h = answer.h.toFixed(1)
  cli.out(`${written} is oklch(${l} ${c} ${h}): lightness ${l}, chroma ${c}, hue ${h}°.`)
  cli.out(`A palette takes the hue as "accentHue": ${answer.accentHue}, in whole degrees.`)
  return { code: 0 }
}
