#!/usr/bin/env node
/**
 * `pnpm lint` runs three tools concurrently: `eslint .`, stylelint over the css
 * glob with `--allow-empty-input`, and `prettier --check .`. The two tools that
 * support a cache use it. File sets and rules are the same as running each tool
 * alone. The flags below change how long a run takes, not what it checks.
 *
 * Caches live under `node_modules/.cache/`: eslint's in `eslint/<key>/` by
 * explicit flag, prettier's at `prettier/.prettier-cache` by its own default.
 * They sit inside the gitignored `node_modules/`, so a fresh checkout has none
 * and always does a full, correct run. stylelint runs without a cache flag. Most
 * of its ~2s is the jiti bridge in `stylelint.config.js`, which keeps its own
 * cache.
 *
 * ESLint keys a cached result by the file's text, its resolved configuration and
 * its own version. `<key>` is a hash of what else a result depends on: the red
 * rules' sources, the design files they read and the theme code that composes
 * the token values, `eslint.config.ts` and the lockfile (`lint/cache-key.ts`). An
 * edit to any of them starts a cache of its own; the three newest of the others
 * are kept. One input stays outside every key: a file a rule reads beside the
 * file it lints, an Angular component's `templateUrl` or a stylesheet an app
 * imports. ESLint keys the result by the linted file alone, so after an edit to
 * only such a file, lint the file that reads it by name, or remove
 * `node_modules/.cache/eslint`. Prettier's cache keys on file content, options
 * and its own version, and this repository loads no prettier plugins that could
 * go stale behind it.
 *
 * Output is buffered per tool and flushed in a fixed order (eslint, stylelint,
 * prettier). This script's own status lines go to stderr. The exit code is the
 * first failing tool's. Every tool always runs, so a later tool's findings are
 * reported alongside an earlier tool's failure instead of being hidden by it.
 *
 * `node scripts/lint.mjs [tool…]` runs a subset. `lint:js`, `lint:css` and
 * `lint:format` are aliases for those subsets, so each tool's flags live in one
 * place.
 *
 * `node scripts/lint.mjs [tool…] -- <path…>` gives each tool the named files
 * in place of its whole tree, with the same flags. A file a tool's ignore
 * patterns name stays unread: ESLint is told not to warn about it, and
 * Prettier passes over a file it has no parser for. `pnpm gate:affected` lints
 * a change's files so, when no rule, config or token value the tools read has
 * changed.
 */

import { spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { lintCacheKey, pruneEslintCaches, ESLINT_CACHE_ROOT } from './lint/cache-key.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const key = lintCacheKey(root)
pruneEslintCaches(root, key)
const ESLINT_CACHE = ['--cache', '--cache-location', `${ESLINT_CACHE_ROOT}/${key}/`]

/**
 * The fixed order. Output is flushed in this order, and the exit code follows it. `args` takes
 * the named files, or `undefined` for the tool's whole tree.
 */
const tools = [
  {
    name: 'eslint',
    args: (paths) =>
      paths === undefined
        ? ['.', ...ESLINT_CACHE]
        : [...ESLINT_CACHE, '--no-warn-ignored', ...paths],
  },
  {
    name: 'stylelint',
    args: (paths) => [...(paths ?? ['{packages,apps}/**/*.css']), '--allow-empty-input'],
  },
  {
    name: 'prettier',
    args: (paths) =>
      paths === undefined
        ? ['--check', '.', '--cache']
        : ['--check', '--cache', '--ignore-unknown', ...paths],
  },
]

const separator = process.argv.indexOf('--')
const requested = process.argv.slice(2, separator === -1 ? undefined : separator)
const paths = separator === -1 ? undefined : process.argv.slice(separator + 1)
const unknown = requested.filter((name) => !tools.some((tool) => tool.name === name))
if (unknown.length > 0) {
  process.stderr.write(
    `lint: unknown tool ${unknown.join(', ')} — expected ${tools.map(({ name }) => name).join(', ')}\n`,
  )
  process.exit(1)
}
const selected = requested.length > 0 ? tools.filter(({ name }) => requested.includes(name)) : tools

const run = ({ name, args }) =>
  new Promise((done) => {
    const start = Date.now()
    const stdout = []
    const stderr = []
    const child = spawn(join(root, 'node_modules', '.bin', name), args(paths), { cwd: root })
    child.stdout.on('data', (chunk) => stdout.push(chunk))
    child.stderr.on('data', (chunk) => stderr.push(chunk))
    child.on('error', (error) => {
      stderr.push(`lint: could not run ${name}: ${error.message}\n`)
      done({ code: 1, signal: null, stdout, stderr, seconds: (Date.now() - start) / 1000 })
    })
    child.on('close', (code, signal) => {
      done({ code: code ?? 1, signal, stdout, stderr, seconds: (Date.now() - start) / 1000 })
    })
  })

const wallStart = Date.now()
const running = selected.map(run)

let failure = null
for (const [index, promise] of running.entries()) {
  const { code, signal, stdout, stderr, seconds } = await promise
  for (const chunk of stdout) process.stdout.write(chunk)
  for (const chunk of stderr) process.stderr.write(chunk)
  const verdict = code === 0 ? 'ok' : `failed (${signal ?? `exit ${code}`})`
  process.stderr.write(`lint: ${selected[index].name} — ${verdict}, ${seconds.toFixed(1)}s\n`)
  if (failure === null && code !== 0) failure = code
}

const wall = ((Date.now() - wallStart) / 1000).toFixed(1)
process.stderr.write(
  `lint: ${selected.map(({ name }) => name).join(', ')} in ${wall}s${failure === null ? '' : ' — FAILED'}\n`,
)
process.exitCode = failure ?? 0
