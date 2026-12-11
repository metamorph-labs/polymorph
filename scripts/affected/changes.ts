import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type { Change, Status } from './plan.ts'

/**
 * The changed paths `pnpm gate:affected` plans from: every difference between the working tree
 * and the base, committed or not, and every untracked file git does not ignore. The base is the
 * merge base with `main` unless `--base` names another commit.
 */

const git = (root: string, args: string[]) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

/** The commit the change is measured from: `base` itself, or the merge base of `HEAD` and `main`. */
export function resolveBase(root: string, base?: string): string {
  if (base !== undefined) return git(root, ['rev-parse', '--verify', `${base}^{commit}`]).trim()
  return git(root, ['merge-base', 'HEAD', 'main']).trim()
}

/** `git diff --name-status` output, a rename read as a deletion and an addition. */
export function parseNameStatus(output: string): Change[] {
  return output
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [code = '', path = ''] = line.split('\t')
      const status: Status = code.startsWith('A') ? 'A' : code.startsWith('D') ? 'D' : 'M'
      return { path, status }
    })
}

/** The changes between the working tree and `base`, untracked files included, sorted by path. */
export function changesSince(root: string, base: string): Change[] {
  const tracked = parseNameStatus(git(root, ['diff', '--name-status', '--no-renames', base]))
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard'])
    .split('\n')
    .filter(Boolean)
    .map((path) => ({ path, status: 'A' as const }))
  const byPath = new Map([...tracked, ...untracked].map((change) => [change.path, change]))
  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path))
}

/**
 * Named paths, for `--files`: one that exists is read as modified, one that does not as deleted,
 * so a plan for a path that is not there lints nothing at it.
 */
export function changesOf(root: string, paths: string[]): Change[] {
  return paths
    .map((path) => path.replace(/^\.\//, '').replace(/\/$/, ''))
    .map((path) => ({
      path,
      status: existsSync(join(root, path)) ? ('M' as const) : ('D' as const),
    }))
}
