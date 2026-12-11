import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { main } from './cli'
import { prerendererPath, reportLine } from './prerender'

/**
 * `polymorph prerender`: which pages it reads, where it writes each one, what
 * it reports, and when it exits non-zero. The prerenderer here is a stand-in
 * at the path the registry names, in a source tree of the test's own: it
 * marks each `poly-*` start tag, reports `<poly-nope>` as a fault and
 * `<poly-dialog>` as left. The prerenderer itself is held to small pages in
 * `packages/elements-ui/prerender.test.ts`, and a browser to what it writes
 * in the static-page check.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)
const PRERENDERER = registry.vendor.frameworks.elements.noBuild?.prerender ?? ''

const temporaries: string[] = []
afterAll(() => {
  for (const path of temporaries) rmSync(path, { recursive: true, force: true })
})

const temporary = (prefix: string): string => {
  const path = mkdtempSync(resolve(tmpdir(), prefix))
  temporaries.push(path)
  return path
}

const write = (root: string, path: string, text: string): void => {
  mkdirSync(dirname(resolve(root, path)), { recursive: true })
  writeFileSync(resolve(root, path), text)
}

const STAND_IN = `export async function prerender(html, options = {}) {
  const report = options.report ?? (() => {})
  let line = 0
  return html.replace(/<(poly-[a-z-]+)([^>]*)>/g, (match, tag, rest) => {
    line += 1
    if (tag === 'poly-nope') {
      report({ kind: 'fault', tag, line, message: '<poly-nope> is not an element' })
      return match
    }
    if (tag === 'poly-dialog') {
      report({ kind: 'left', tag, line, reason: 'an overlay renders in the browser' })
      return match
    }
    report({ kind: 'prerendered', tag, line })
    return '<' + tag + rest + ' data-poly-prerendered>'
  })
}
`

/** A source tree holding the stand-in prerenderer, and a project with pages in it. */
function project(pages: Record<string, string>): { source: string; root: string } {
  const source = temporary('pm-prerender-source-')
  write(source, PRERENDERER, STAND_IN)
  const root = temporary('pm-prerender-page-')
  for (const [path, text] of Object.entries(pages)) write(root, path, text)
  return { source, root }
}

async function cli(source: string, root: string, argv: string[]) {
  const out: string[] = []
  const err: string[] = []
  const { code } = await main(
    { root, source, registry, out: (line) => out.push(line), err: (line) => err.push(line) },
    ['prerender', ...argv],
  )
  return { code, out: out.join('\n'), err: err.join('\n') }
}

describe('polymorph prerender', () => {
  it('names the prerenderer the elements’ build writes', () => {
    expect(PRERENDERER).toBe('packages/elements-ui/dist/prerender/prerender.js')
  })

  it('prints one page with its elements rendered, and the report apart from it', async () => {
    const { source, root } = project({ 'index.html': '<poly-button label="Go"></poly-button>' })
    const result = await cli(source, root, ['index.html'])
    expect(result.code).toBe(0)
    expect(result.out).toBe('<poly-button label="Go" data-poly-prerendered></poly-button>')
    expect(result.err).toBe('index.html: 1 prerendered, 0 render as written, 0 faults')
    expect(readFileSync(resolve(root, 'index.html'), 'utf8')).not.toContain('prerendered')
  })

  it('writes each page over itself with --write, and into a directory at its path with --out', async () => {
    const pages = {
      'index.html': '<poly-card></poly-card>',
      'docs/about.html': '<poly-text>Hi</poly-text><poly-dialog></poly-dialog>',
    }
    const written = project(pages)
    const result = await cli(written.source, written.root, [
      'index.html',
      'docs/about.html',
      '--write',
    ])
    expect(result.code).toBe(0)
    expect(readFileSync(resolve(written.root, 'docs/about.html'), 'utf8')).toBe(
      '<poly-text data-poly-prerendered>Hi</poly-text><poly-dialog></poly-dialog>',
    )
    expect(result.out.split('\n')).toEqual([
      'index.html: 1 prerendered, 0 render as written, 0 faults',
      'docs/about.html:2 <poly-dialog> renders as written: an overlay renders in the browser',
      'docs/about.html: 1 prerendered, 1 render as written, 0 faults',
    ])

    const copied = project(pages)
    const out = await cli(copied.source, copied.root, [
      'index.html',
      'docs/about.html',
      '--out',
      'built',
    ])
    expect(out.code).toBe(0)
    expect(readFileSync(resolve(copied.root, 'built/docs/about.html'), 'utf8')).toContain(
      'data-poly-prerendered',
    )
    expect(readFileSync(resolve(copied.root, 'docs/about.html'), 'utf8')).toBe(
      pages['docs/about.html'],
    )
  })

  it('exits 1 on a fault, and still writes the page', async () => {
    const { source, root } = project({
      'index.html': '<poly-nope></poly-nope><poly-card></poly-card>',
    })
    const result = await cli(source, root, ['index.html', '--write'])
    expect(result.code).toBe(1)
    expect(result.out).toContain('index.html:1 <poly-nope> fault: <poly-nope> is not an element')
    expect(readFileSync(resolve(root, 'index.html'), 'utf8')).toBe(
      '<poly-nope></poly-nope><poly-card data-poly-prerendered></poly-card>',
    )
  })

  it('refuses a command line it cannot read, and a page that is not there', async () => {
    const { source, root } = project({ 'a.html': '', 'b.html': '' })
    expect((await cli(source, root, [])).code).toBe(2)
    expect((await cli(source, root, ['a.html', 'b.html'])).out).toContain('--out <dir> or --write')
    expect((await cli(source, root, ['a.html', '--write', '--out', 'x'])).code).toBe(2)
    const missing = await cli(source, root, ['c.html'])
    expect(missing).toMatchObject({ code: 2, out: 'polymorph prerender: no such page: c.html' })
  })

  it('reports each page and writes none with --dry-run', async () => {
    const pages = {
      'index.html': '<poly-card></poly-card>',
      'about.html': '<poly-nope></poly-nope>',
    }
    const { source, root } = project(pages)
    const result = await cli(source, root, ['index.html', 'about.html', '--write', '--dry-run'])
    expect(result.code).toBe(1)
    expect(result.out.split('\n')).toEqual([
      'index.html: 1 prerendered, 0 render as written, 0 faults; a dry run, so index.html is not written',
      'about.html:1 <poly-nope> fault: <poly-nope> is not an element',
      'about.html: 0 prerendered, 0 render as written, 1 fault; a dry run, so about.html is not written',
    ])
    for (const [path, text] of Object.entries(pages)) {
      expect(readFileSync(resolve(root, path), 'utf8')).toBe(text)
    }
    const out = await cli(source, root, ['index.html', '--out', 'built', '--dry-run'])
    expect(out.out).toContain('so built/index.html is not written')
    expect(existsSync(resolve(root, 'built'))).toBe(false)
    const printed = await cli(source, root, ['index.html', '--dry-run'])
    expect(printed).toMatchObject({
      code: 0,
      out: 'index.html: 1 prerendered, 0 render as written, 0 faults',
      err: '',
    })
  })

  it('refuses a flag it does not take, and writes nothing', async () => {
    const { source, root } = project({ 'index.html': '<poly-card></poly-card>' })
    // The verb's flags are read against the ones it declares (`flags.ts`), which say why.
    const refusals: [string[], string][] = [
      [
        ['index.html', '--write', '--force'],
        'it takes no flag "--force" — its flags are `--out`, `--write`, `--dry-run`',
      ],
      [
        ['index.html', '--write', '--json'],
        'it takes no flag "--json" — its flags are `--out`, `--write`, `--dry-run`',
      ],
      [
        ['index.html', '--write', '--framework', 'vue'],
        'it takes no flag "--framework" — its flags are `--out`, `--write`, `--dry-run`',
      ],
      [['index.html', '--wirte'], 'it takes no flag "--wirte" — did you mean `--write`?'],
      [['index.html', '--write=yes'], '`--write` takes no value'],
      [['index.html', '--out'], '`--out` needs a value: `--out <dir>`'],
      [['index.html', '--out', '--write'], '`--out` needs a value: `--out <dir>`'],
      [
        ['index.html', '--out', 'built', '--write'],
        '--out and --write each say where the pages go; name one',
      ],
    ]
    for (const [argv, refusal] of refusals) {
      const result = await cli(source, root, argv)
      expect(result.code, argv.join(' ')).toBe(2)
      expect(result.out, argv.join(' ')).toBe(
        `polymorph prerender: ${refusal}\n\nusage: polymorph prerender <page.html...> [--out <dir> | --write] [--dry-run]`,
      )
    }
    expect(readFileSync(resolve(root, 'index.html'), 'utf8')).toBe('<poly-card></poly-card>')
    expect(existsSync(resolve(root, 'built'))).toBe(false)
  })

  it('reads --out=<dir> as --out <dir>', async () => {
    const { source, root } = project({ 'index.html': '<poly-card></poly-card>' })
    const result = await cli(source, root, ['index.html', '--out=built'])
    expect(result.code, result.out).toBe(0)
    expect(existsSync(resolve(root, 'built/index.html'))).toBe(true)
  })

  it('refuses pages --out would write to one file, or over each other, before it writes any', async () => {
    const { source, root } = project({
      'a/index.html': '<poly-card></poly-card>',
      'b/index.html': '<poly-text>Hi</poly-text>',
      'b/out/index.html': 'theirs',
    })
    const here = resolve(root, 'b')
    // A page outside the directory it runs in is written by its file name alone.
    const both = await cli(source, here, ['index.html', '../a/index.html', '--out', 'built'])
    expect(both.code).toBe(2)
    expect(both.out).toBe(
      'polymorph prerender: index.html and ../a/index.html would both be written to ' +
        'built/index.html; prerender them in two runs, or move one under the directory you run in',
    )
    expect(existsSync(resolve(here, 'built'))).toBe(false)

    const over = await cli(source, here, ['index.html', 'out/index.html', '--out', 'out'])
    expect(over.code).toBe(2)
    expect(over.out).toContain('index.html would be written over out/index.html')
    expect(readFileSync(resolve(here, 'out/index.html'), 'utf8')).toBe('theirs')

    // A page named twice is one page.
    const twice = await cli(source, here, ['index.html', './index.html', '--write'])
    expect(twice).toMatchObject({
      code: 0,
      out: 'index.html: 1 prerendered, 0 render as written, 0 faults',
    })
  })

  it('says which build writes the prerenderer when the tree has not built it', async () => {
    const root = temporary('pm-prerender-unbuilt-')
    write(root, 'index.html', '<poly-card></poly-card>')
    const result = await cli(temporary('pm-prerender-empty-'), root, ['index.html'])
    expect(result.code).toBe(1)
    expect(result.out).toContain('pnpm --filter @polymorph/elements-ui build')
    expect(() => prerendererPath(registry, root)).toThrow(PRERENDERER)
  })

  it('reads each kind of report entry as a line', () => {
    expect(reportLine('a.html', { kind: 'warning', message: 'no theme sheet' })).toBe(
      'a.html warning: no theme sheet',
    )
    expect(
      reportLine('a.html', { kind: 'warning', tag: 'poly-select', line: 3, message: 'no label' }),
    ).toBe('a.html:3 <poly-select> warning: no label')
    expect(
      reportLine('card.html', {
        kind: 'sheets',
        sheets: ['chunks/Icon-a.css', 'chunks/Card-b.css'],
      }),
    ).toBe(
      'card.html is a fragment: the page that holds it links, after polymorph-base.css, ' +
        'chunks/Icon-a.css, chunks/Card-b.css',
    )
  })
})
