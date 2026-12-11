import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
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
const registry: Registry = buildRegistry(ROOT)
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
  })
})
