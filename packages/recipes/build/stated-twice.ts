import { readFileSync } from 'node:fs'

import { statements } from './composed-once.mjs'

/**
 * The rules a package's stylesheets state more than once, each with the two
 * files that state it. A vocabulary's packaging law expects none: a recipe's
 * rules are in the recipe's own stylesheet, and a recipe that composes from it
 * imports that stylesheet.
 */
export function statedTwice(stylesheets: readonly string[]): string[] {
  const where = new Map<string, string>()
  const twice: string[] = []
  for (const path of stylesheets) {
    for (const statement of new Set(statements(readFileSync(path, 'utf8')))) {
      const first = where.get(statement)
      if (first === undefined) where.set(statement, path)
      else twice.push(`${statement.slice(0, 60)} ← ${first} and ${path}`)
    }
  }
  return twice
}
