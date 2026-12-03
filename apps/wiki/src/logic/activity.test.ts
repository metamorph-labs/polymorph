import { describe, expect, it } from 'vitest'

import { NOW, seed } from '../test/fixtures'
import { events, since } from './activity'

const built = seed()
const all = events(built.pages, built.threads)

describe('events', () => {
  it('lists every version and every comment, newest first', () => {
    const versions = built.pages.reduce((sum, page) => sum + page.versions.length, 0)
    const comments = built.threads.reduce((sum, thread) => sum + thread.comments.length, 0)
    const resolved = built.threads.filter((thread) => thread.resolvedAt !== null).length
    expect(all.length).toBe(versions + comments + resolved)
    expect(all.map((event) => event.at)).toEqual([...all.map((event) => event.at)].sort().reverse())
  })

  it('calls a first version a new page and the rest edits, with their notes', () => {
    const page = built.pages.find((held) => held.id === 'eng-incident')
    const mine = all.filter(
      (event) => event.pageId === 'eng-incident' && event.version !== undefined,
    )
    expect(mine.filter((event) => event.kind === 'created').length).toBe(1)
    expect(mine.filter((event) => event.kind === 'edited').length).toBe(
      (page?.versions.length ?? 0) - 1,
    )
    expect(mine[0]?.detail).toBe(page?.versions[page.versions.length - 1]?.note)
  })

  it('leaves out the comments of a page that is gone', () => {
    const without = events(
      built.pages.filter((page) => page.id !== 'eng-incident'),
      built.threads,
    )
    expect(without.some((event) => event.pageId === 'eng-incident')).toBe(false)
  })
})

describe('since', () => {
  it('keeps the events of the last days', () => {
    const week = since(all, NOW, 7)
    expect(week.length).toBeGreaterThan(0)
    expect(week.length).toBeLessThan(all.length)
    const oldest = new Date(new Date(NOW).getTime() - 7 * 86_400_000).toISOString()
    expect(week.every((event) => event.at >= oldest)).toBe(true)
  })
})
