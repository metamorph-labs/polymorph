import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Where `pnpm lint` keeps ESLint's cache: a directory named for what a lint result depends on
 * beyond the file linted.
 *
 * ESLint keys each cached result by the file's text, the configuration it resolves and its own
 * version. The red rules' code is not in that key, nor the design files they read, nor the
 * versions of the plugins the configuration loads, so an edit to any of them would leave a result
 * the rules no longer give. The directory is named for a hash of those inputs, so such an edit
 * starts a cache of its own:
 *
 * - the rules: every file of `packages/rules/src` but its tests, and the owners list `verify.ts`
 *   imports;
 * - the design files they read: the systems and palettes the token values are composed from, the
 *   theme's code that composes them, the icon map and the motion tokens;
 * - the configuration: `eslint.config.ts`, and the lockfile, which fixes every plugin it loads.
 */

export const LINT_INPUTS: Readonly<Record<'rules' | 'design' | 'config', readonly string[]>> = {
  rules: ['packages/rules/src', 'packages/rules/scoped-token-owners.json'],
  design: [
    'design/systems',
    'design/palettes',
    'packages/theme/src',
    'design/icons.json',
    'design/motion',
  ],
  config: ['eslint.config.ts', 'pnpm-lock.yaml'],
}

export const ESLINT_CACHE_ROOT = 'node_modules/.cache/eslint'

/** How many caches of other keys are kept beside the current one, the newest first. */
const KEPT = 3

const TEST = /\.test\.[a-z]+$/

/** The files under `path`, repository-relative and sorted, tests and `node_modules` aside. */
function filesUnder(root: string, path: string): string[] {
  const full = join(root, path)
  const stat = statSync(full, { throwIfNoEntry: false })
  if (stat === undefined) return []
  if (stat.isFile()) return [path]
  return readdirSync(full, { withFileTypes: true })
    .filter((entry) => entry.name !== 'node_modules' && !TEST.test(entry.name))
    .flatMap((entry) => filesUnder(root, join(path, entry.name)))
}

/** Every file the key is made of, repository-relative, sorted. */
export function lintInputs(root: string): string[] {
  return [
    ...new Set(
      Object.values(LINT_INPUTS).flatMap((paths) =>
        paths.flatMap((path) => filesUnder(root, path)),
      ),
    ),
  ].sort()
}

/** A hash of each input's path and text. */
export function lintCacheKey(root: string): string {
  const hash = createHash('sha256')
  for (const file of lintInputs(root)) {
    hash.update(`${file}\0`)
    hash.update(readFileSync(join(root, file)))
    hash.update('\0')
  }
  return hash.digest('hex').slice(0, 16)
}

/** The directory ESLint's cache goes in, repository-relative, for the tree as it is. */
export function eslintCacheLocation(root: string): string {
  return `${ESLINT_CACHE_ROOT}/${lintCacheKey(root)}/`
}

/**
 * Removes the caches of other keys but the few newest, and a cache file left at the top of the
 * directory, so the caches of past edits do not pile up. `keep` is the current key.
 */
export function pruneEslintCaches(root: string, keep: string): string[] {
  const dir = join(root, ESLINT_CACHE_ROOT)
  if (!existsSync(dir)) return []
  const entries = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.name !== keep)
  const others = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, at: statSync(join(dir, entry.name)).mtimeMs }))
    .sort((a, b) => b.at - a.at)
  const removed = [
    ...entries.filter((entry) => !entry.isDirectory()).map((entry) => entry.name),
    ...others.slice(KEPT).map((entry) => entry.name),
  ]
  for (const name of removed) rmSync(join(dir, name), { recursive: true, force: true })
  return removed.sort()
}
