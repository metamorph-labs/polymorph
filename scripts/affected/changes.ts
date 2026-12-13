import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { gateSteps } from './facts.ts'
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

type Manifest = { scripts?: Record<string, string> } & Record<string, unknown>

/**
 * The scripts that differ between two root manifests, or `undefined` when anything but the
 * scripts differs. The `gate` script counts only when the steps it runs differ: its last command
 * records a pass and checks nothing (`gateSteps`).
 */
export function changedScripts(before: Manifest, after: Manifest): string[] | undefined {
  const { scripts: was = {}, ...restBefore } = before
  const { scripts: now = {}, ...restAfter } = after
  if (JSON.stringify(restBefore) !== JSON.stringify(restAfter)) return undefined
  const names = [...new Set([...Object.keys(was), ...Object.keys(now)])]
  return names
    .filter((name) =>
      name === 'gate'
        ? JSON.stringify(gateSteps(was)) !== JSON.stringify(gateSteps(now))
        : was[name] !== now[name],
    )
    .sort()
}

/** The root manifest's change, with its changed scripts when they are all that changed. */
function withScripts(root: string, base: string, change: Change): Change {
  if (change.path !== 'package.json' || change.status !== 'M') return change
  try {
    const before = JSON.parse(git(root, ['show', `${base}:package.json`])) as Manifest
    const after = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Manifest
    const scripts = changedScripts(before, after)
    return scripts === undefined ? change : { ...change, scripts }
  } catch {
    return change
  }
}

/** The changes between the working tree and `base`, untracked files included, sorted by path. */
export function changesSince(root: string, base: string): Change[] {
  const tracked = parseNameStatus(git(root, ['diff', '--name-status', '--no-renames', base])).map(
    (change) => withScripts(root, base, change),
  )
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
