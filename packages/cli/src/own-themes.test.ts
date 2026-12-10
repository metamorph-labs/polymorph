import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { applyPlan } from './apply'
import { run } from './cli'
import { tokenValuesIn } from './emit'
import { readManifest } from './manifest'
import { OwnThemeError } from './own-themes'
import { planInstall } from './plan'
import { updateInstall } from './status'

/**
 * A system and a palette the project wrote under its own names, kept beside the catalogue's in
 * the install's `themes/` directory, as `add` lays them out. `update` compiles them, lists them
 * in the theme module and the pre-paint script, opens in them, and never writes or removes them.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-own-themes-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

let made = 0

const THEMES = 'src/polymorph/themes'
const read = (root: string, path: string) => readFileSync(resolve(root, path), 'utf8')
const json = (path: string) => JSON.parse(read(ROOT, path)) as Record<string, unknown>

/** The project's own system and palette, from the catalogue's with another accent. */
const SYSTEM: Record<string, unknown> = {
  ...json('design/systems/plain.json'),
  name: 'ledgerly',
  defaultPalette: 'ledgerly-violet',
}
const PALETTE = {
  ...json('design/palettes/amethyst.json'),
  name: 'ledgerly-violet',
  accentHue: 293,
}

/** An app with `theme:plain` installed, as the Next.js route installs it, and `files` beside. */
function app(files: Record<string, unknown> = {}): string {
  made += 1
  const root = resolve(scratch, `app-${made}`)
  mkdirSync(root, { recursive: true })
  writeFileSync(resolve(root, 'package.json'), '{ "name": "app", "dependencies": {} }\n')
  applyPlan(root, ROOT, registry, planInstall(registry, ['theme:plain'], { framework: 'react' }))
  for (const [path, document] of Object.entries(files)) {
    mkdirSync(dirname(resolve(root, path)), { recursive: true })
    writeFileSync(
      resolve(root, path),
      typeof document === 'string' ? document : `${JSON.stringify(document, null, 2)}\n`,
    )
  }
  return root
}

const OWN = {
  [`${THEMES}/systems/ledgerly.json`]: SYSTEM,
  [`${THEMES}/palettes/ledgerly-violet.json`]: PALETTE,
}

describe('the project’s own system and palette', () => {
  it('are compiled, listed and opened in by update, and recorded by name with no hash', () => {
    const root = app(OWN)
    const before = Object.fromEntries(Object.keys(OWN).map((path) => [path, read(root, path)]))
    const result = updateInstall(root, ROOT, registry)

    expect(result.notes.join('\n')).not.toContain('no longer ships')
    const manifest = readManifest(root)
    expect(manifest?.systems).toEqual(['ledgerly', 'plain'])
    expect(manifest?.palettes).toEqual(['ledgerly-violet', 'neutral'])
    for (const path of Object.keys(OWN)) {
      expect(manifest?.files[path], path).toBeUndefined()
      expect(read(root, path), path).toBe(before[path])
    }

    const sheet = read(root, `${THEMES}/theme.css`)
    expect(sheet).toContain('ledgerly')
    expect(sheet.indexOf('ledgerly')).toBeLessThan(sheet.indexOf('plain'))
    const module_ = read(root, `${THEMES}/index.ts`)
    expect(module_).toContain("export const DEFAULT_SYSTEM = 'ledgerly'")
    expect(module_).toContain("'ledgerly/neutral'")

    // The lint fragments name the nearest token in the project's own theme.
    const values = tokenValuesIn(sheet)
    const accent = values.color?.['--pm-accent-bg']
    expect(accent).toBeDefined()
    expect(read(root, 'polymorph.eslint.mjs')).toContain(`'--pm-accent-bg': '${accent}'`)
    const plain = registry.theme.systems.find((system) => system.name === 'plain')
    expect(accent).not.toBe(plain?.tokenValues.color?.['--pm-accent-bg'])
  })

  it('stay through a second update, with every pairing sheet they bring', () => {
    const root = app(OWN)
    updateInstall(root, ROOT, registry)
    const pairing = `${THEMES}/pairings/ledgerly--neutral.css`
    const first = read(root, pairing)
    const second = updateInstall(root, ROOT, registry)
    expect(second.removed).toEqual([])
    expect(read(root, pairing)).toBe(first)
    expect(readManifest(root)?.systems).toEqual(['ledgerly', 'plain'])
  })

  it('keep the base layer when they are the only themes left', () => {
    const root = app(OWN)
    const recordPath = resolve(root, 'polymorph.json')
    const record = JSON.parse(readFileSync(recordPath, 'utf8')) as Record<string, unknown>
    writeFileSync(
      recordPath,
      `${JSON.stringify({ ...record, systems: [], palettes: [] }, null, 2)}\n`,
    )
    const result = updateInstall(root, ROOT, registry)
    expect(result.removed).not.toContain('src/polymorph/base.css')
    expect(read(root, 'src/polymorph/base.css')).toContain('@layer polymorph-base')
    expect(read(root, `${THEMES}/index.ts`)).toContain('base.css')
    expect(readManifest(root)?.systems).toEqual(['ledgerly'])
  })

  it('become the only themes when polymorph.json no longer lists the shipped ones', () => {
    // What docs/theming.md and the theme skill tell an app to do: take the shipped names out of
    // `systems` and `palettes`, and `update` removes their documents and compiles without them.
    // A shipped document the app has edited is kept and reported, as any edited file is.
    const root = app(OWN)
    updateInstall(root, ROOT, registry)
    const edited = `${THEMES}/palettes/neutral.json`
    writeFileSync(resolve(root, edited), `${read(root, edited).trimEnd()}\n\n`)
    const recordPath = resolve(root, 'polymorph.json')
    const record = JSON.parse(readFileSync(recordPath, 'utf8')) as Record<string, unknown>
    writeFileSync(
      recordPath,
      `${JSON.stringify({ ...record, systems: ['ledgerly'], palettes: ['ledgerly-violet'] }, null, 2)}\n`,
    )

    const result = updateInstall(root, ROOT, registry)

    expect(result.removed).toContain(`${THEMES}/systems/plain.json`)
    expect(existsSync(resolve(root, `${THEMES}/systems/plain.json`))).toBe(false)
    expect(read(root, edited)).toContain('"name": "neutral"')
    expect(result.notes.join('\n')).toContain(edited)
    const manifest = readManifest(root)
    expect(manifest?.systems).toEqual(['ledgerly'])
    expect(manifest?.palettes).toEqual(['ledgerly-violet'])
    expect(read(root, `${THEMES}/theme.css`)).not.toContain('"plain"')
    expect(read(root, `${THEMES}/index.ts`)).not.toContain('plain')
    expect(read(root, `${THEMES}/index.ts`)).toContain("export const DEFAULT_SYSTEM = 'ledgerly'")
    // A second update does not put them back.
    updateInstall(root, ROOT, registry)
    expect(existsSync(resolve(root, `${THEMES}/systems/plain.json`))).toBe(false)
    expect(readManifest(root)?.systems).toEqual(['ledgerly'])
  })

  it('are compiled by an add that names no theme', () => {
    const root = app(OWN)
    applyPlan(root, ROOT, registry, planInstall(registry, ['button'], { framework: 'react' }))
    expect(read(root, `${THEMES}/index.ts`)).toContain("export const DEFAULT_SYSTEM = 'ledgerly'")
  })

  it('say which font the project installs itself', () => {
    // `theme:plain` installed Geist, so only the face plain does not read is named.
    const fonts = { ...(SYSTEM.fonts as object), body: { family: 'Inter Variable' } }
    const root = app({ ...OWN, [`${THEMES}/systems/ledgerly.json`]: { ...SYSTEM, fonts } })
    const result = updateInstall(root, ROOT, registry)
    expect(result.notes.filter((note) => note.startsWith('ledgerly reads'))).toEqual([
      'ledgerly reads Inter Variable, and package.json does not list ' +
        '@fontsource-variable/inter — install it',
    ])
    expect(read(root, `${THEMES}/index.ts`)).toContain("import '@fontsource-variable/inter'")
  })

  it('refuse a system whose palette the install does not have', () => {
    const root = app({ [`${THEMES}/systems/ledgerly.json`]: SYSTEM })
    expect(() => updateInstall(root, ROOT, registry)).toThrow(OwnThemeError)
    expect(() => updateInstall(root, ROOT, registry)).toThrow(
      `write ${THEMES}/palettes/ledgerly-violet.json`,
    )
  })

  it('refuse a document whose name is not its file’s, through the command too', () => {
    const root = app({
      ...OWN,
      [`${THEMES}/palettes/ledgerly-violet.json`]: { ...PALETTE, name: 'violet' },
    })
    const lines: string[] = []
    const outcome = run({ root, source: ROOT, registry, out: (line) => lines.push(line) }, [
      'update',
    ])
    expect(outcome.code).toBe(1)
    expect(lines.join('\n')).toContain('is named "violet" inside')
  })
})
