import { describe, expect, it } from 'vitest'

import { seed } from '../test/fixtures'
import { changesOf, lineChanges, previous } from './versions'

describe('lineChanges', () => {
  it('counts the lines added and removed, a changed line as one of each', () => {
    expect(lineChanges('a\nb\nc', 'a\nB\nc\nd')).toEqual({ added: 2, removed: 1 })
    expect(lineChanges('a\n\nb', 'a\nb')).toEqual({ added: 0, removed: 0 })
    expect(lineChanges('', 'a\nb')).toEqual({ added: 2, removed: 0 })
  })

  it('counts a line that appears twice twice', () => {
    expect(lineChanges('a\na', 'a')).toEqual({ added: 0, removed: 1 })
  })
})

describe('a page’s versions', () => {
  const page = seed().pages.find((held) => held.id === 'eng-incident')
  if (page === undefined) throw new Error('no page')

  it('names the version before one, and none before the first', () => {
    expect(previous(page, 1)).toBeUndefined()
    expect(previous(page, 3)?.number).toBe(2)
  })

  it('says what each version changed', () => {
    expect(changesOf(page, 1).removed).toBe(0)
    expect(changesOf(page, 1).added).toBeGreaterThan(5)
    for (const version of page.versions.slice(1)) {
      const changes = changesOf(page, version.number)
      expect(changes.added + changes.removed, `v${version.number}`).toBeGreaterThan(0)
    }
  })
})
