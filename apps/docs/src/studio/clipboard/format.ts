import { isFragment, type Fragment } from '@polymorph/project'

/**
 * What Studio puts on the clipboard when elements are copied: a JSON document that names its format
 * and holds the copy (`copyNodes`), as plain text, so another Studio tab or window reads it back.
 * Studio also keeps the last copy itself, for a browser that gives a page no clipboard.
 */

export const CLIP_FORMAT = 'polymorph-studio-copy/1'

/** The longest copy Studio writes or reads, in characters. */
export const CLIP_LIMIT = 4 * 1024 * 1024

/** A copy as the clipboard's text, or `null` when it is longer than Studio takes. */
export function encodeClip(fragment: Fragment): string | null {
  const text = JSON.stringify({ format: CLIP_FORMAT, fragment })
  return text.length > CLIP_LIMIT ? null : text
}

/** The copy the clipboard's text holds, or `null` when it holds no copy Studio made. */
export function decodeClip(text: string): Fragment | null {
  if (text.length > CLIP_LIMIT || !text.trimStart().startsWith('{')) return null
  let read: unknown
  try {
    read = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof read !== 'object' || read === null) return null
  const document = read as Record<string, unknown>
  if (document['format'] !== CLIP_FORMAT) return null
  return isFragment(document['fragment']) ? document['fragment'] : null
}

/** The last copy made in this page, as its text, for a paste with no clipboard to read. */
let held: string | null = null

export const heldClip = (): string | null => held

/** Keeps a copy's text as the last one made, or forgets it with `null`. */
export function holdClip(text: string | null): void {
  held = text
}
