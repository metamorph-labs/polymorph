/**
 * The size budget of each route of the docs site that is a tool with code of its own, and the
 * check `pnpm site` runs on the build for it.
 *
 * Such a route's page is a dynamic import (`apps/docs/src/pages.ts`), so the bundler writes its
 * modules to chunks that only a visit to the route loads. The check reads the build's manifest
 * (`dist/.vite/manifest.json`, which the site's build writes with `--manifest`) and holds two
 * things for each route:
 *
 *  - The home page loads none of the route's code. No chunk the application's document or the
 *    landing page loads is the route's page or comes from the route's folders. The manifest names
 *    chunks, not every module in a chunk, so `apps/docs/src/studio-split.test.ts` holds the same
 *    split at the module level: nothing outside the route's folders imports them.
 *  - The files the route loads beyond the application's document, its JavaScript and its CSS,
 *    gzipped at the level `pnpm size` measures at, and their count, stay under ceilings in
 *    `scripts/size/routes.json`. A ceiling carries the headroom of every size budget
 *    (`scripts/size/headroom.mjs`), and `pnpm site --rebase` writes the ceilings from the
 *    measurement by the same rule as `pnpm size --rebase`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { rebased } from '../size/headroom.mjs'

/** Where the build writes its manifest, under `dist`. */
export const MANIFEST = '.vite/manifest.json'

/** The routes' ceilings, beside the other size budgets. */
export const BUDGETS = 'scripts/size/routes.json'

/** The application's document, which every page of the site loads. */
export const DOCUMENT = 'index.html'

/** What the home page loads: the application's document and the landing page. */
export const HOME = [DOCUMENT, 'src/pages/HomePage.tsx']

/**
 * The routes with a budget: each one's address, its page's module, which is the chunk the route
 * loads, and the folders its code is in. Paths are relative to `apps/docs`, as the manifest
 * names them.
 */
export const ROUTES = {
  studio: {
    path: '/studio',
    entry: 'src/studio/StudioPage.tsx',
    folders: ['src/studio/', 'src/harness/studio/'],
  },
}

/** The manifest keys that loading `entries` loads at once: each entry and its static imports, through. */
export function loads(manifest, entries) {
  const seen = new Set()
  const queue = [...entries]
  while (queue.length > 0) {
    const key = queue.shift()
    if (seen.has(key) || manifest[key] === undefined) continue
    seen.add(key)
    queue.push(...(manifest[key].imports ?? []))
  }
  return seen
}

/** The JavaScript and CSS files that a set of manifest keys names. */
function filesOf(manifest, keys) {
  const files = new Set()
  for (const key of keys) {
    const chunk = manifest[key]
    if (/\.(m?js)$/.test(chunk.file)) files.add(chunk.file)
    for (const sheet of chunk.css ?? []) files.add(sheet)
  }
  return files
}

/** A file's size gzipped at level 9, as `pnpm size` measures. */
export const gzipped = (bytes) => gzipSync(bytes, { level: 9 }).length

/**
 * What a route loads beyond the application's document: its files, and their JavaScript and CSS
 * gzipped, in bytes. `read` gives a file's bytes from its path under `dist`.
 */
export function measureRoute(manifest, route, read) {
  const document = filesOf(manifest, loads(manifest, [DOCUMENT]))
  const own = [...filesOf(manifest, loads(manifest, [route.entry]))]
    .filter((file) => !document.has(file))
    .sort()
  let js = 0
  let css = 0
  for (const file of own) {
    const size = gzipped(read(file))
    if (file.endsWith('.css')) css += size
    else js += size
  }
  return { js, css, requests: own.length, files: own }
}

/** Why the home page loads a route's code, one line each, or none. */
export function homeFaults(manifest, name, route) {
  const faults = []
  for (const key of HOME) {
    if (manifest[key] === undefined)
      faults.push(`the manifest has no ${key}, which the home page loads`)
  }
  const entry = manifest[route.entry]
  if (entry === undefined) {
    faults.push(`${name}: the manifest has no ${route.entry}, the route's page`)
  } else if (entry.isDynamicEntry !== true) {
    faults.push(`${name}: ${route.entry} is not a chunk of its own: load it with a dynamic import`)
  }
  for (const key of loads(manifest, HOME)) {
    const source = manifest[key].src ?? key
    if (source === route.entry || route.folders.some((folder) => source.startsWith(folder))) {
      faults.push(`${name}: the home page loads ${source} (${manifest[key].file})`)
    }
  }
  return faults
}

/** Why a route's measurement passes its ceilings, one line each, or none. */
export function budgetFaults(name, size, budget) {
  if (budget === undefined) {
    return [
      `${name} has no budget in ${BUDGETS}: run \`pnpm site --rebase ${name} --reason "<why>"\``,
    ]
  }
  const faults = []
  for (const kind of ['js', 'css']) {
    if (size[kind] > budget[kind] * 1024) {
      faults.push(
        `${name} loads ${kilobytes(size[kind])} kB of ${kind === 'js' ? 'JavaScript' : 'CSS'}, over its ${budget[kind]} kB ceiling`,
      )
    }
  }
  if (size.requests > budget.requests) {
    faults.push(`${name} loads ${size.requests} files of its own, over its ${budget.requests}`)
  }
  return faults
}

const kilobytes = (bytes) => (bytes / 1024).toFixed(1)

/** One line that says what a route loads against its ceilings. */
export function describeRoute(name, size, budget) {
  const ceiling =
    budget === undefined
      ? 'no budget'
      : `ceilings ${budget.js} kB, ${budget.css} kB and ${budget.requests} files`
  return `${name} loads ${kilobytes(size.js)} kB of JavaScript and ${kilobytes(size.css)} kB of CSS in ${size.requests} files of its own (${ceiling})`
}

/**
 * The check on a built `dist`. Reads the manifest and the budgets, measures every route, and
 * returns what it measured and every fault. With `rebase`, writes no file: it returns the
 * budgets the measurement gives in `budgets`, by the rule of `rebased`, and its faults are the
 * rises that lack a reason or a route's name.
 */
export function checkRoutes(dist, root, { rebase = false, reason = '', named = [] } = {}) {
  const path = join(dist, MANIFEST)
  if (!existsSync(path)) {
    return {
      faults: [`${path} is missing: the site's build writes it with \`vite build --manifest\``],
      lines: [],
      measured: {},
      budgets: undefined,
    }
  }
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const budgets = JSON.parse(readFileSync(join(root, BUDGETS), 'utf8'))
  const read = (file) => readFileSync(join(dist, file))
  const faults = []
  const lines = []
  const measured = {}
  for (const [name, route] of Object.entries(ROUTES)) {
    faults.push(...homeFaults(manifest, name, route))
    const { js, css, requests } = measureRoute(manifest, route, read)
    measured[name] = { js, css, requests }
  }
  if (rebase) {
    const seeded = Object.fromEntries(
      Object.keys(ROUTES).map((name) => [name, budgets[name] ?? {}]),
    )
    const result = rebased({ ...budgets, ...seeded }, measured, { reason, named })
    faults.push(...result.faults)
    for (const [name, size] of Object.entries(measured)) {
      lines.push(describeRoute(name, size, result.budgets[name]))
    }
    return { faults, lines, measured, budgets: result.budgets }
  }
  for (const [name, size] of Object.entries(measured)) {
    faults.push(...budgetFaults(name, size, budgets[name]))
    lines.push(describeRoute(name, size, budgets[name]))
  }
  return { faults, lines, measured, budgets }
}
