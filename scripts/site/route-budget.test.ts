import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  BUDGETS,
  budgetFaults,
  checkRoutes,
  gzipped,
  homeFaults,
  loads,
  MANIFEST,
  measureRoute,
  ROUTES,
  type Manifest,
  type Route,
} from './route-budget.mjs'

/**
 * The route budget `pnpm site` checks: what the home page loads, what a route loads beyond the
 * application's document, and the ceilings, over a small manifest written here as the site's
 * build writes one.
 */

const STUDIO: Route = {
  path: '/studio',
  entry: 'src/studio/StudioPage.tsx',
  folders: ['src/studio/', 'src/harness/studio/'],
}

/**
 * A build with a document that loads React and the members, a landing page and a Studio page that
 * share a members chunk the document does not load, and Studio's own chunk and stylesheet.
 */
const MANIFEST_OK: Manifest = {
  'index.html': {
    file: 'assets/main.js',
    src: 'index.html',
    isEntry: true,
    imports: ['_react.js'],
    dynamicImports: ['src/pages/HomePage.tsx', 'src/studio/StudioPage.tsx'],
    css: ['assets/main.css'],
  },
  '_react.js': { file: 'assets/react.js' },
  '_toolbar.js': { file: 'assets/toolbar.js', imports: ['_react.js'], css: ['assets/toolbar.css'] },
  'src/pages/HomePage.tsx': {
    file: 'assets/HomePage.js',
    src: 'src/pages/HomePage.tsx',
    isDynamicEntry: true,
    imports: ['_react.js', '_toolbar.js'],
  },
  'src/studio/StudioPage.tsx': {
    file: 'assets/StudioPage.js',
    src: 'src/studio/StudioPage.tsx',
    isDynamicEntry: true,
    imports: ['_react.js', '_toolbar.js'],
    css: ['assets/StudioPage.css'],
  },
}

const FILES: Record<string, string> = {
  'assets/main.js': 'main '.repeat(400),
  'assets/main.css': 'main {}',
  'assets/react.js': 'react '.repeat(400),
  'assets/toolbar.js': 'export const toolbar = 1;'.repeat(40),
  'assets/toolbar.css': '.toolbar { display: flex }',
  'assets/HomePage.js': 'home',
  'assets/StudioPage.js': 'export function StudioPage() { return null };'.repeat(20),
  'assets/StudioPage.css': '.canvas { position: absolute }',
}

const read = (file: string) => {
  const text = FILES[file]
  if (text === undefined) throw new Error(`no file ${file}`)
  return text
}

let root = ''

afterEach(() => {
  if (root !== '') rmSync(root, { recursive: true, force: true })
  root = ''
})

/** A repository and a `dist` on disk: the manifest, the files, and the budgets. */
function onDisk(manifest: Manifest, budgets: object) {
  root = mkdtempSync(join(tmpdir(), 'route-budget-'))
  const dist = join(root, 'apps/docs/dist')
  const write = (path: string, text: string) => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  write(join(dist, MANIFEST), JSON.stringify(manifest))
  for (const [file, text] of Object.entries(FILES)) write(join(dist, file), text)
  write(join(root, BUDGETS), `${JSON.stringify(budgets, null, 2)}\n`)
  return dist
}

const ROOT = resolve(import.meta.dirname, '../..')

describe('the route budget', () => {
  it('has ceilings for every route, in whole kilobytes and files, and nothing else', () => {
    const budgets = JSON.parse(readFileSync(join(ROOT, BUDGETS), 'utf8')) as Record<
      string,
      Record<string, unknown>
    >
    expect(Object.keys(budgets).sort()).toEqual(Object.keys(ROUTES).sort())
    for (const [name, budget] of Object.entries(budgets)) {
      for (const kind of ['js', 'css', 'requests']) {
        expect(
          Number.isInteger(budget[kind]) && (budget[kind] as number) > 0,
          `${name} ${kind}`,
        ).toBe(true)
      }
    }
  })

  it('names Studio, whose page is in its own folders', () => {
    const studio = ROUTES.studio!
    expect(studio.path).toBe('/studio')
    expect(studio.folders.some((folder) => studio.entry.startsWith(folder))).toBe(true)
  })

  it('follows static imports and not dynamic ones', () => {
    expect([...loads(MANIFEST_OK, ['index.html'])].sort()).toEqual(['_react.js', 'index.html'])
    expect([...loads(MANIFEST_OK, ['src/studio/StudioPage.tsx'])].sort()).toEqual([
      '_react.js',
      '_toolbar.js',
      'src/studio/StudioPage.tsx',
    ])
  })

  it('measures the files a route loads beyond the document, a chunk it shares with the landing page among them', () => {
    const size = measureRoute(MANIFEST_OK, STUDIO, read)
    expect(size.files).toEqual([
      'assets/StudioPage.css',
      'assets/StudioPage.js',
      'assets/toolbar.css',
      'assets/toolbar.js',
    ])
    expect(size.requests).toBe(4)
    expect(size.js).toBe(
      gzipped(FILES['assets/StudioPage.js']!) + gzipped(FILES['assets/toolbar.js']!),
    )
    expect(size.css).toBe(
      gzipped(FILES['assets/StudioPage.css']!) + gzipped(FILES['assets/toolbar.css']!),
    )
  })

  it('finds nothing wrong when the home page loads none of the route', () => {
    expect(homeFaults(MANIFEST_OK, 'studio', STUDIO)).toEqual([])
  })

  it('fails when the home page loads the route’s page or a chunk from its folders', () => {
    const statically: Manifest = {
      ...MANIFEST_OK,
      'src/pages/HomePage.tsx': {
        ...MANIFEST_OK['src/pages/HomePage.tsx']!,
        imports: ['_react.js', 'src/harness/studio/Canvas.tsx'],
      },
      'src/harness/studio/Canvas.tsx': {
        file: 'assets/Canvas.js',
        src: 'src/harness/studio/Canvas.tsx',
        isDynamicEntry: true,
      },
    }
    expect(homeFaults(statically, 'studio', STUDIO)).toEqual([
      'studio: the home page loads src/harness/studio/Canvas.tsx (assets/Canvas.js)',
    ])
    const page: Manifest = {
      ...MANIFEST_OK,
      'index.html': { ...MANIFEST_OK['index.html']!, imports: ['src/studio/StudioPage.tsx'] },
    }
    expect(homeFaults(page, 'studio', STUDIO)).toEqual([
      'studio: the home page loads src/studio/StudioPage.tsx (assets/StudioPage.js)',
    ])
  })

  it('fails when the route’s page is missing or is not a chunk of its own', () => {
    const { 'src/studio/StudioPage.tsx': _page, ...without } = MANIFEST_OK
    expect(homeFaults(without, 'studio', STUDIO)).toEqual([
      "studio: the manifest has no src/studio/StudioPage.tsx, the route's page",
    ])
    const inline: Manifest = {
      ...MANIFEST_OK,
      'src/studio/StudioPage.tsx': {
        ...MANIFEST_OK['src/studio/StudioPage.tsx']!,
        isDynamicEntry: false,
      },
    }
    expect(homeFaults(inline, 'studio', STUDIO)).toEqual([
      'studio: src/studio/StudioPage.tsx is not a chunk of its own: load it with a dynamic import',
    ])
  })

  it('holds each measure to its ceiling in kilobytes, and the files to their count', () => {
    const budget = { js: 2, css: 1, requests: 3 }
    expect(budgetFaults('studio', { js: 2048, css: 1024, requests: 3 }, budget)).toEqual([])
    expect(budgetFaults('studio', { js: 2049, css: 1025, requests: 4 }, budget)).toEqual([
      'studio loads 2.0 kB of JavaScript, over its 2 kB ceiling',
      'studio loads 1.0 kB of CSS, over its 1 kB ceiling',
      'studio loads 4 files of its own, over its 3',
    ])
    expect(budgetFaults('studio', { js: 1, css: 1, requests: 1 }, undefined)).toEqual([
      `studio has no budget in ${BUDGETS}: run \`pnpm site --rebase studio --reason "<why>"\``,
    ])
  })

  it('checks a dist on disk against the budgets beside the other size budgets', () => {
    const dist = onDisk(MANIFEST_OK, { studio: { js: 1, css: 1, requests: 4 } })
    const result = checkRoutes(dist, root)
    expect(result.faults).toEqual([])
    expect(result.measured.studio?.requests).toBe(4)
    expect(result.lines).toHaveLength(1)
  })

  it('fails on a dist built without its manifest', () => {
    const dist = onDisk(MANIFEST_OK, {})
    rmSync(join(dist, MANIFEST))
    expect(checkRoutes(dist, root).faults[0]).toMatch(/manifest\.json is missing/)
  })

  it('writes a new route’s ceilings from its measurement, and a rise needs a reason', () => {
    const fresh = checkRoutes(onDisk(MANIFEST_OK, {}), root, { rebase: true })
    expect(fresh.faults).toEqual([])
    expect(fresh.budgets?.studio).toEqual({ js: 1, css: 1, requests: 4 })
    rmSync(root, { recursive: true, force: true })

    const tight = { studio: { js: 1, css: 1, requests: 3, reason: 'the empty page' } }
    const rise = checkRoutes(onDisk(MANIFEST_OK, tight), root, { rebase: true })
    expect(rise.faults).toEqual([
      'studio requests would rise from 3 to 4: give --reason "<why it grew>"',
    ])
    expect(rise.budgets).toEqual(tight)
    rmSync(root, { recursive: true, force: true })

    const given = checkRoutes(onDisk(MANIFEST_OK, tight), root, {
      rebase: true,
      reason: 'a fourth file',
      named: ['studio'],
    })
    expect(given.faults).toEqual([])
    expect(given.budgets?.studio).toEqual({ js: 1, css: 1, requests: 4, reason: 'a fourth file' })
  })
})
