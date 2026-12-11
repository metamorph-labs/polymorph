import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { run } from './cli'

/**
 * `polymorph icons`, run the way a consumer runs it: a temp directory stands in for their
 * repository, with the damson example's declaration and drawings in its `design/`.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

function project(): string {
  const root = mkdtempSync(join(tmpdir(), 'polymorph-icons-'))
  cpSync(join(ROOT, 'design/examples/damson'), join(root, 'design'), { recursive: true })
  return root
}

function icons(root: string, ...argv: string[]): { code: number; out: string } {
  const out: string[] = []
  // `icons` reads no registry: it opens the declaration and the files it names.
  const { code } = run(
    { root, source: ROOT, registry: {} as Registry, out: (line) => out.push(line) },
    ['icons', ...argv],
  )
  return { code, out: out.join('\n') }
}

const DRAWN = '2 house roles (delete, search) and 1 icon of the brand’s own (damson)'

describe('polymorph icons', () => {
  it('says what a lawful declaration draws, and writes nothing', () => {
    const root = project()
    expect(icons(root, 'design/icons.json')).toEqual({
      code: 0,
      out: `polymorph icons: design/icons.json is lawful, and draws ${DRAWN}.`,
    })
  })

  it('writes a TypeScript module that registers the drawings and types the own names', () => {
    const root = project()
    expect(icons(root, 'design/icons.json', '--out', 'src/brand-icons.ts')).toEqual({
      code: 0,
      out: `polymorph icons: wrote src/brand-icons.ts, which draws ${DRAWN}.`,
    })
    const module = readFileSync(join(root, 'src/brand-icons.ts'), 'utf8')
    expect(module).toContain('`polymorph icons design/icons.json --out src/brand-icons.ts`')
    expect(module).toContain("import { defineIcons } from '@polymorph/engine'")
    expect(module).toContain('  "delete": [["path",{"d":"M4 7h16"}]')
    expect(module).toContain(
      ["declare module '@polymorph/engine' {", '  interface BrandIcons {', '    damson: true'].join(
        '\n',
      ),
    )
  })

  it('names the engine as the app installs it, in the import and the types', () => {
    const root = project()
    icons(
      root,
      'design/icons.json',
      '--out',
      'src/brand-icons.ts',
      '--from',
      '@metamorph-labs/polymorph-engine',
    )
    const module = readFileSync(join(root, 'src/brand-icons.ts'), 'utf8')
    expect(module).toContain("import { defineIcons } from '@metamorph-labs/polymorph-engine'")
    expect(module).toContain("declare module '@metamorph-labs/polymorph-engine' {")
  })

  it('writes JavaScript for a page with no build, which registers through polymorph.js', async () => {
    const root = project()
    expect(icons(root, 'design/icons.json', '--out', 'public/brand-icons.js').code).toBe(0)
    const module = readFileSync(join(root, 'public/brand-icons.js'), 'utf8')
    expect(module).toContain('import { defineIcons } from "./polymorph.js"')
    expect(module).not.toContain('declare module')

    // A stand-in for the page's polymorph.js, which keeps what the module registers.
    writeFileSync(
      join(root, 'public/polymorph.js'),
      'export function defineIcons(icons) { globalThis.brandIconsRegistered = icons }\n',
    )
    await import(pathToFileURL(join(root, 'public/brand-icons.js')).href)
    const registered = (globalThis as { brandIconsRegistered?: Record<string, unknown> })
      .brandIconsRegistered
    expect(Object.keys(registered ?? {}).sort()).toEqual(['damson', 'delete', 'search'])
    expect(registered?.['damson']).toContainEqual([
      'path',
      { d: 'M12.5 5c1.5-2 4-2.5 6-2c-0.5 2.5-3 4-6 2z', fill: 'currentColor', stroke: 'none' },
    ])
  })

  it('writes the format it is told, whatever the extension', () => {
    const root = project()
    icons(root, 'design/icons.json', '--out', 'src/brand-icons.mjs', '--format', 'ts')
    expect(readFileSync(join(root, 'src/brand-icons.mjs'), 'utf8')).toContain('declare module')
  })

  it('exits 1 with each fault, its file and its fix, and writes nothing', () => {
    const root = project()
    writeFileSync(
      join(root, 'design/icons.json'),
      JSON.stringify({ roles: { trashcan: 'icons/trash.svg' }, icons: { plum: 'icons/plum.svg' } }),
    )
    const { code, out } = icons(root, 'design/icons.json', '--out', 'src/brand-icons.ts')
    expect(code).toBe(1)
    expect(out.split('\n')).toEqual([
      'polymorph icons: design/icons.json does not compile — 2 faults',
      '  design/icons.json: roles.trashcan is not an icon role, so nothing would draw it. ' +
        `Name a role the system card lists, or move it under "icons" as a name of the brand's own.`,
      '  design/icons/plum.svg: the file is missing, and icons.plum in design/icons.json names ' +
        'it. Add it, or correct the path, which is relative to the declaration.',
    ])
  })

  it('answers a command line it cannot read with exit 2', () => {
    const root = project()
    expect(icons(root).code).toBe(2)
    expect(icons(root, 'design/icons.json', 'design/other.json').code).toBe(2)
    expect(icons(root, 'design/icons.json', '--out', 'x.css', '--format', 'css')).toEqual({
      code: 2,
      out: 'polymorph icons: --format is `ts` or `js`, not "css"',
    })
  })
})
