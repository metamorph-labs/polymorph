import fs from 'node:fs'

/**
 * The build's reads of the tree, each made once while a build runs.
 *
 * A build walks the same files many times: every member's file closure passes through the
 * conventions and the shared recipes, every framework's tree is walked twice per member, and a
 * spec is read by each reader of one of its sections. Inside `oneRead`, a file is read once, a path
 * is probed once, and what is derived from a file's text (its import specifiers, its parse) is
 * derived once. Outside it, each call reads the disk, as `readFileSync` and `existsSync` do. The
 * memo lives for one build, so a build never sees a file as an earlier build read it.
 *
 * The reads go through the `node:fs` module object, not a name bound at import, so the record
 * `cache.ts` keeps of a build sees each of them whatever loaded this module.
 */

interface Memo {
  texts: Map<string, string>
  present: Map<string, boolean>
  derived: Map<string, Map<string, { source: string; value: unknown }>>
}

let memo: Memo | null = null

/** Runs `run` with every read inside it made once; a nested call shares the outer memo. */
export function oneRead<T>(run: () => T): T {
  if (memo !== null) return run()
  memo = { texts: new Map(), present: new Map(), derived: new Map() }
  try {
    return run()
  } finally {
    memo = null
  }
}

/** A file's text, as `readFileSync(path, 'utf8')` gives it. A failed read is not remembered. */
export function readText(path: string): string {
  if (memo === null) return fs.readFileSync(path, 'utf8')
  const known = memo.texts.get(path)
  if (known !== undefined) return known
  const text = fs.readFileSync(path, 'utf8')
  memo.texts.set(path, text)
  return text
}

/** Whether a path exists, as `existsSync` says. */
export function exists(path: string): boolean {
  if (memo === null) return fs.existsSync(path)
  const known = memo.present.get(path)
  if (known !== undefined) return known
  const present = fs.existsSync(path)
  memo.present.set(path, present)
  return present
}

/**
 * What `derive` makes of a file's text, made once per build for that file and that text. `kind`
 * names the derivation, so two derivations of one file are kept apart.
 */
export function derived<T>(kind: string, file: string, source: string, derive: () => T): T {
  if (memo === null) return derive()
  let byFile = memo.derived.get(kind)
  if (byFile === undefined) {
    byFile = new Map()
    memo.derived.set(kind, byFile)
  }
  const known = byFile.get(file)
  if (known !== undefined && known.source === source) return known.value as T
  const value = derive()
  byFile.set(file, { source, value })
  return value
}
