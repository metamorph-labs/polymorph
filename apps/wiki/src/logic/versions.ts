import type { Page, Version } from '../data/types'
import { asLines } from './body'

/** How many lines a change added and removed, counting a changed line as one of each. */
export function lineChanges(before: string, after: string): { added: number; removed: number } {
  const held = new Map<string, number>()
  for (const line of before.split('\n')) {
    if (line !== '') held.set(line, (held.get(line) ?? 0) + 1)
  }
  let added = 0
  for (const line of after.split('\n')) {
    if (line === '') continue
    const count = held.get(line) ?? 0
    if (count === 0) added += 1
    else held.set(line, count - 1)
  }
  let removed = 0
  for (const count of held.values()) removed += count
  return { added, removed }
}

export const versionLines = (version: Version): string => asLines(version.title, version.body)

/** The version before a version, or undefined for the first. */
export function previous(page: Page, number: number): Version | undefined {
  const at = page.versions.findIndex((held) => held.number === number)
  return at <= 0 ? undefined : page.versions[at - 1]
}

/** What each version changed against the one before it. */
export function changesOf(page: Page, number: number): { added: number; removed: number } {
  const version = page.versions.find((held) => held.number === number)
  const before = previous(page, number)
  if (version === undefined) return { added: 0, removed: 0 }
  return lineChanges(before === undefined ? '' : versionLines(before), versionLines(version))
}
