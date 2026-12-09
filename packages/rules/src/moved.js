/**
 * `@polymorph/rules/moved`: the files of an app that moves to polymorph a
 * screen at a time.
 *
 * Such an app lists the files that have moved in `moved`, a field of the
 * `polymorph.json` at its root: paths or globs from the root. The red rules
 * hold only those files. Every other file is the old app's, which uses its own
 * styles and controls until its screen moves. Without the field, every file is
 * held. Removing the field is how an app says it has wholly moved.
 *
 * One list, read by every reader: the ESLint and Stylelint fragments read it
 * each time the lint runs, so a change to it needs no command, and
 * `polymorph check` and `polymorph agents` read it in the tools.
 *
 * Plain JS because node loads the fragments natively from a consumer's lint
 * configs. It imports nothing but `node:fs` and `node:url`, so a fragment can
 * load it in any node that runs ESLint or Stylelint.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** The file the list is in, at the project's root. */
export const MOVED_FILE = 'polymorph.json'

/** The field of that file that holds the list. */
export const MOVED_FIELD = 'moved'

/**
 * An entry as every reader matches it: a leading `./` dropped, and a trailing
 * `/` read as everything below that directory.
 *
 * @param {string} entry
 */
function normalise(entry) {
  const path = entry.trim().replace(/^(?:\.\/)+/, '')
  return path.endsWith('/') ? `${path}**` : path
}

/**
 * The moved list of the project at `dir`: its entries as paths or globs from
 * `dir`, or `null` when `dir` has no `polymorph.json` or the file has no
 * `moved`, which means every file is held. An empty list holds no file: an app
 * that has added polymorph and moved nothing yet.
 *
 * It throws on a file that is not JSON and on a `moved` that is not a list of
 * paths inside the project, because a list that cannot be read would
 * otherwise hold every file or none without saying so.
 *
 * @param {string | URL} dir the project's root, as a path or a `file:` URL
 * @returns {string[] | null}
 */
export function movedFiles(dir) {
  const root = typeof dir === 'string' && !dir.startsWith('file:') ? dir : fileURLToPath(dir)
  const path = `${root.replace(/[\\/]+$/, '')}/${MOVED_FILE}`
  let text
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(`polymorph: ${path} is not JSON, so the moved list cannot be read`)
  }
  const moved = parsed === null || typeof parsed !== 'object' ? undefined : parsed[MOVED_FIELD]
  if (moved === undefined) return null
  const refused = `polymorph: "${MOVED_FIELD}" in ${path} must be a list of the moved files, as paths or globs from the project's root`
  if (!Array.isArray(moved)) throw new Error(refused)
  return moved.map((entry) => {
    if (typeof entry !== 'string') throw new Error(refused)
    const path = normalise(entry)
    if (
      path === '' ||
      path.startsWith('/') ||
      /^[A-Za-z]:/.test(path) ||
      /(?:^|\/)\.\.(?:\/|$)/.test(path)
    ) {
      throw new Error(`${refused}: "${entry}" is not one`)
    }
    return path
  })
}

/**
 * The globs that match the moved files: each entry as itself and as a
 * directory, so an entry that names a directory holds the files below it, and
 * a processor's virtual file (an Angular component's inline template), which
 * is a path below the file it comes from, is held with its file. `null` when
 * the project has no moved list.
 *
 * @param {string | URL} dir the project's root, as a path or a `file:` URL
 * @returns {string[] | null}
 */
export function movedGlobs(dir) {
  const moved = movedFiles(dir)
  if (moved === null) return null
  return [...new Set(moved.flatMap((entry) => [entry, `${entry.replace(/\/\*\*$/, '')}/**`]))]
}

/**
 * The `ignores` that keep an ESLint block to the moved files: every file, then
 * each moved glob taken back. Empty when the project has no moved list, so the
 * block holds every file it names.
 *
 * @param {string | URL} dir the project's root, as a path or a `file:` URL
 * @returns {string[]}
 */
export function notMoved(dir) {
  const globs = movedGlobs(dir)
  return globs === null ? [] : ['**', ...globs.map((glob) => `!${glob}`)]
}
