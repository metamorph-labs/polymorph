import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import prettier from 'prettier'

/**
 * Prettier's output for the generated files, kept on disk between runs.
 *
 * Formatting is most of what a generation costs, and most of the text it formats is the same as
 * last time. Prettier's output is a function of its code, the options it is given and the text,
 * so a result is kept under a key made of all three: Prettier's version and the lockfile, which
 * fixes Prettier and every plugin it loads, the options as given, and the text. A result whose key
 * differs in any of them is formatted again. The renderers run on every generation; only the
 * formatting of a text already formatted is skipped.
 *
 * Each result is kept in a file named for its slot (one generated file, or one script of a Svelte
 * file), so the cache holds one result per slot and does not grow with each change. It lives in
 * `node_modules/.cache/polymorph-prettier/` of the root; a root with no `node_modules` is formatted
 * each time. A file is written whole under a name of its own and renamed into place, so two
 * processes formatting the same slot never read half a result.
 */

const CACHE_DIR = 'node_modules/.cache/polymorph-prettier'

/** The shape of a kept result; a result of another shape is formatted again. */
const FORMAT = 1

const sha = (text: string) => createHash('sha256').update(text).digest('hex')

/** A value with its object keys sorted, so two equal option sets give one key. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonical((value as Record<string, unknown>)[key])]),
  )
}

const lockfiles = new Map<string, string>()

function lockfileOf(root: string): string {
  let hash = lockfiles.get(root)
  if (hash === undefined) {
    const path = resolve(root, 'pnpm-lock.yaml')
    hash = existsSync(path) ? sha(readFileSync(path, 'utf8')) : 'missing'
    lockfiles.set(root, hash)
  }
  return hash
}

/** The key a result is kept under: everything Prettier's output depends on. */
export function formatKey(root: string, text: string, options: prettier.Options): string {
  return sha(JSON.stringify([FORMAT, prettier.version, lockfileOf(root), canonical(options), text]))
}

/**
 * `prettier.format(text, options)`, from the result kept for `slot` when it was made from the
 * same text and options by the same Prettier, and formatted and kept otherwise.
 */
export async function formatKept(
  root: string,
  slot: string,
  text: string,
  options: prettier.Options,
): Promise<string> {
  if (!existsSync(resolve(root, 'node_modules'))) return prettier.format(text, options)
  const dir = resolve(root, CACHE_DIR)
  const file = join(dir, `${sha(slot)}.json`)
  const key = formatKey(root, text, options)
  try {
    const kept = JSON.parse(readFileSync(file, 'utf8')) as { key?: unknown; text?: unknown }
    if (kept.key === key && typeof kept.text === 'string') return kept.text
  } catch {
    // No result is kept for the slot, or it cannot be read: format the text.
  }
  const formatted = await prettier.format(text, options)
  try {
    mkdirSync(dir, { recursive: true })
    const temporary = `${file}.${randomUUID()}.tmp`
    writeFileSync(temporary, JSON.stringify({ key, text: formatted }))
    renameSync(temporary, file)
  } catch {
    // A result that cannot be kept is formatted again next time.
  }
  return formatted
}
