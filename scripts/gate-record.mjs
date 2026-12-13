/**
 * The record of a web gate that passed, and the commits it still covers.
 *
 * `pnpm gate` ends with `node scripts/gate-record.mjs`, which records the commit the gate passed on
 * when the working tree holds no change of its own. A gate run over uncommitted edits proves
 * nothing about a commit, so it records nothing. The records live in the repository's shared git
 * directory (`polymorph-gates/web/<commit>`), so every worktree of the clone reads them. They
 * are never pushed.
 *
 * `pnpm publish:packages` reads them: a release commit changes only the release's version, the
 * changelogs and the changesets it consumed, so a gate that passed on the commit before it covers
 * it, and the gate is not run a second time (`versionOnly`). Any other change, however small,
 * runs the gate.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = resolve(fileURLToPath(import.meta.url), '../..')

/** How far back a release commit looks for the gate that covers it. */
const DEPTH = 50

const git = (root, args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })

/** The directory that holds the records of one gate, shared by every worktree of the clone. */
export function recordDir(root = DEFAULT_ROOT) {
  return join(
    resolve(root, git(root, ['rev-parse', '--git-common-dir']).trim()),
    'polymorph-gates',
    'web',
  )
}

/** Records that the gate passed on HEAD, or says why it records nothing. */
export function recordPass(root = DEFAULT_ROOT) {
  if (git(root, ['status', '--porcelain']).trim() !== '') {
    return { recorded: false, why: 'the working tree holds uncommitted changes' }
  }
  const head = git(root, ['rev-parse', 'HEAD']).trim()
  const dir = recordDir(root)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, head), `${new Date().toISOString()}\n`)
  return { recorded: true, commit: head }
}

/** Whether a recorded pass exists for a commit. */
export function passedOn(commit, root = DEFAULT_ROOT) {
  return existsSync(join(recordDir(root), commit))
}

/** A file's text at a commit. */
const textAt = (root, commit, path) => git(root, ['show', `${commit}:${path}`])

/** The release's version at a commit: every package carries it, so the engine's is read. */
const versionAt = (root, commit) =>
  JSON.parse(textAt(root, commit, 'packages/engine/package.json')).version

/** A changeset `pnpm version-packages` consumes: a markdown file in `.changeset/` other than its README. */
const isChangeset = (path) =>
  /^\.changeset\/[^/]+\.md$/.test(path) && path !== '.changeset/README.md'

/**
 * Whether `to` differs from `from` only as a release commit does: every changed file is a
 * changelog, a changeset that was consumed, or its text at `from` with the old version written as
 * the new one. An added file, a removed file that is not a changeset, or any other changed line
 * is not, and the answer names it.
 */
export function versionOnly(from, to, root = DEFAULT_ROOT) {
  const changes = git(root, ['diff', '--name-status', '--no-renames', from, to])
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => {
      const [status, path] = line.split('\t')
      return { status, path }
    })
  if (changes.length === 0) return { ok: true }
  const before = versionAt(root, from)
  const after = versionAt(root, to)
  if (before === after) return { ok: false, why: `the release's version is ${after} at both` }
  for (const { status, path } of changes) {
    if (status === 'D' && isChangeset(path)) continue
    if (status !== 'M')
      return { ok: false, why: `${path} is ${status === 'A' ? 'added' : 'removed'}` }
    if (path === 'CHANGELOG.md' || path.endsWith('/CHANGELOG.md')) continue
    const written = textAt(root, from, path).split(before).join(after)
    if (written !== textAt(root, to, path)) {
      return { ok: false, why: `${path} changes more than the version ${before} to ${after}` }
    }
  }
  return { ok: true }
}

/**
 * The nearest commit, HEAD or one of its ancestors, with a recorded pass that HEAD differs from
 * only as a release commit does, or `null`.
 */
export function coveringPass(root = DEFAULT_ROOT) {
  const commits = git(root, ['rev-list', `--max-count=${DEPTH}`, 'HEAD'])
    .split('\n')
    .filter((line) => line !== '')
  const head = commits[0]
  for (const commit of commits) {
    if (!passedOn(commit, root)) continue
    if (commit === head || versionOnly(commit, head, root).ok) return commit
    // An older pass is behind a change that is not a version, so none further back covers HEAD.
    return null
  }
  return null
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = recordPass()
  console.log(
    result.recorded
      ? `gate-record: the gate passed on ${result.commit}, recorded for publish:packages`
      : `gate-record: no pass recorded, because ${result.why}`,
  )
}
