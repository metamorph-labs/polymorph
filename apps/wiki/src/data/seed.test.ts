import { describe, expect, it } from 'vitest'

import { richTextAnnotations } from '@polymorph/engine/rich-text'

import { outline, plain } from '../logic/body'
import { isLive } from '../logic/tree'
import { NOW, seed } from '../test/fixtures'
import { ACCOUNT_IDS } from './cast'

const built = seed()
const byId = new Map(built.pages.map((page) => [page.id, page]))

describe('the seed', () => {
  it('holds enough of a wiki to read', () => {
    const live = built.pages.filter(isLive)
    expect(built.spaces.length).toBeGreaterThanOrEqual(5)
    expect(live.length).toBeGreaterThanOrEqual(60)
    expect(built.pages.length - live.length).toBeGreaterThanOrEqual(3)
    expect(built.pages.filter((page) => page.versions.length >= 3).length).toBeGreaterThanOrEqual(
      12,
    )
  })

  it('gives every page words, a space that exists and a parent in the same space', () => {
    const spaces = new Set(built.spaces.map((space) => space.id))
    for (const page of built.pages) {
      expect(plain(page.body).length, page.id).toBeGreaterThan(80)
      expect(spaces.has(page.spaceId), page.id).toBe(true)
      if (page.parentId !== null) {
        expect(byId.get(page.parentId)?.spaceId, page.id).toBe(page.spaceId)
      }
    }
  })

  it('leaves one space empty', () => {
    const used = new Set(built.pages.map((page) => page.spaceId))
    expect(built.spaces.filter((space) => !used.has(space.id)).map((space) => space.id)).toEqual([
      'sandbox',
    ])
  })

  it('keeps each history in order, ending at what the page shows', () => {
    for (const page of built.pages) {
      const numbers = page.versions.map((version) => version.number)
      expect(numbers, page.id).toEqual(numbers.map((_, index) => index + 1))
      const times = page.versions.map((version) => version.at)
      expect([...times].sort(), page.id).toEqual(times)
      const last = page.versions[page.versions.length - 1]
      expect(last?.at, page.id).toBe(page.updatedAt)
      expect(last?.at.localeCompare(NOW), page.id).toBeLessThanOrEqual(0)
      expect(plain(last?.body ?? page.body), page.id).toBe(plain(page.body))
    }
  })

  it('changes the words in every version after the first', () => {
    for (const page of built.pages) {
      page.versions.slice(1).forEach((version, index) => {
        const before = page.versions[index]
        expect(plain(version.body) + version.title, `${page.id} v${version.number}`).not.toBe(
          plain(before?.body ?? version.body) + (before?.title ?? ''),
        )
      })
    }
  })

  it('anchors every thread to words its page holds', () => {
    expect(
      built.threads.filter((thread) => thread.resolvedAt === null).length,
    ).toBeGreaterThanOrEqual(8)
    expect(
      built.threads.filter((thread) => thread.resolvedAt !== null).length,
    ).toBeGreaterThanOrEqual(4)
    for (const thread of built.threads) {
      const page = byId.get(thread.pageId)
      expect(page, thread.id).toBeDefined()
      const anchor = richTextAnnotations(page?.body).find((held) => held.id === thread.id)
      expect(anchor?.text, thread.id).toBe(thread.quote)
      expect(thread.comments.length, thread.id).toBeGreaterThan(0)
    }
  })

  it('names only people who exist', () => {
    const people = new Set(built.people.map((person) => person.id))
    for (const page of built.pages) {
      for (const version of page.versions) expect(people.has(version.by), page.id).toBe(true)
    }
    for (const thread of built.threads) {
      for (const comment of thread.comments) expect(people.has(comment.by), thread.id).toBe(true)
    }
  })

  it('gives each stand-in an account whose pages exist', () => {
    expect(built.accounts.map((account) => account.personId)).toEqual([...ACCOUNT_IDS])
    for (const account of built.accounts) {
      for (const id of [...account.starred, ...account.following]) {
        expect(byId.has(id), `${account.personId}: ${id}`).toBe(true)
      }
    }
    expect(built.accounts[2]?.following).toEqual([])
  })

  it('gives a long page headings a table of contents can list, each id once', () => {
    for (const page of built.pages) {
      const ids = outline(page.body).map((item) => item.id)
      expect(new Set(ids).size, page.id).toBe(ids.length)
    }
    expect(outline(byId.get('eng-incident')?.body ?? built.pages[0]!.body).length).toBeGreaterThan(
      3,
    )
  })

  it('marks one page to fail its first load', () => {
    expect(built.pages.filter((page) => page.flaky === true).map((page) => page.id)).toEqual([
      'hb-vendors',
    ])
  })
})
