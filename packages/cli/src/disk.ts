import { chmodSync, lstatSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'

import { escapes, EscapingDirError } from './plan'

/**
 * Every file this package writes, and every file it deletes, goes through this module.
 *
 * A path a project's files name (a manifest's key, a plan's `dir`, an agent
 * record's path) is resolved against the project and must stay inside it. Two
 * checks decide that, because "inside" has two meanings. `escapes` reads the
 * path as written: no `..`, nothing absolute. That is not enough for a path on
 * disk, because a directory along the way can be a link, and a checkout can
 * hold `src/polymorph` as a link to a directory outside it. So `placed` also
 * resolves the deepest part of the path that exists for real, and that must be
 * under the project's own real path too. The MCP server's write tools use the
 * same function (`packages/mcp/src/write.ts`), so the CLI and the server hold
 * a write to one rule.
 *
 * A path a person types after `--out` is theirs to choose, and may be
 * anywhere: `writeNamed` writes it as given.
 *
 * `thin-front.test.ts` holds every write and delete call in `packages/cli/src`
 * to this module, and each call here to the function it is in.
 */

/** `existsSync` follows a link and so cannot see a broken one; this can. */
function present(path: string): boolean {
  try {
    lstatSync(path)
    return true
  } catch {
    return false
  }
}

/**
 * Where a path is on disk: its deepest existing part resolved for real, and
 * the rest as written. A link that points at nothing throws, because writing
 * through it would create its target wherever that is.
 */
function realOf(path: string): string {
  let anchor = path
  const rest: string[] = []
  while (!present(anchor) && dirname(anchor) !== anchor) {
    rest.unshift(basename(anchor))
    anchor = dirname(anchor)
  }
  return join(realpathSync(anchor), ...rest)
}

/**
 * The absolute path of `path` in the project at `root`, or a refusal that
 * names it when it resolves outside the project, as written or on disk. `root`
 * need not exist yet: `init` writes into a directory it creates.
 *
 * `what` names the input in the refusal: `` `dir` ``, `a written path`.
 */
export function placed(root: string, path: string, what = 'a written path'): string {
  if (escapes(path)) throw new EscapingDirError(path, what)
  const full = resolve(root, path)
  let base: string
  let real: string
  try {
    base = realOf(resolve(root))
    real = realOf(full)
  } catch {
    throw new EscapingDirError(path, what)
  }
  if (real !== base && !real.startsWith(`${base}${sep}`)) throw new EscapingDirError(path, what)
  return full
}

/** Whether `path` stays inside the project at `root`, as `placed` decides it. */
export function inside(root: string, path: string): boolean {
  try {
    placed(root, path)
    return true
  } catch (error) {
    if (error instanceof EscapingDirError) return false
    throw error
  }
}

/**
 * Checks every path before any is written, so a refusal leaves the project as
 * it was rather than half-written. `placed` checks each again at its write.
 */
export function placedAll(root: string, paths: Iterable<string>, what = 'a written path'): void {
  for (const path of paths) placed(root, path, what)
}

/** Writes a file into the project, with the directories it needs. `executable` marks a script. */
export function land(
  root: string,
  path: string,
  contents: string | Uint8Array,
  options: { executable?: boolean } = {},
): void {
  const full = placed(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, contents)
  if (options.executable === true) chmodSync(full, 0o755)
}

/**
 * Deletes a file, or with `recursive` a directory, in the project. A path
 * that is not there is no error. A link is held to the same rule as a write:
 * one that resolves outside the project is refused, not removed.
 */
export function remove(root: string, path: string, options: { recursive?: boolean } = {}): void {
  const full = placed(root, path, 'a removed path')
  rmSync(full, { force: true, recursive: options.recursive === true })
}

/**
 * Writes a file at a path a person named on the command line (`--out`), with
 * the directories it needs. The path is theirs, so it is not held to the project.
 */
export function writeNamed(path: string, contents: string | Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, contents)
}
