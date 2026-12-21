/**
 * How the command search and the Keys dialog match what a person types: each word typed must
 * start a word of the command's words, in any order, so "dup frame" finds "Duplicate the selected
 * frames" and "dark" finds "Show it in dark". Case and accents do not count, and a symbol such as
 * ⌘ is a word of its own.
 */

/** The words of `text`, in lower case with accents taken off: letters and digits, or one symbol. */
export function wordsOf(text: string): string[] {
  return (
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []
  )
}

/** Whether every word of `query` starts a word of `texts`. An empty query matches everything. */
export function matchesQuery(query: string, texts: readonly string[]): boolean {
  const sought = wordsOf(query).filter((word) => /[\p{L}\p{N}⌘⇧⌥]/u.test(word))
  if (sought.length === 0) return true
  const words = texts.flatMap(wordsOf)
  return sought.every((word) => words.some((each) => each.startsWith(word)))
}
