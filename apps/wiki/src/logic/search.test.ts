import { describe, expect, it } from 'vitest'

import { NOW, seed } from '../test/fixtures'
import {
  NO_FILTERS,
  contributors,
  fromQueryString,
  isFiltered,
  pageOf,
  search,
  terms,
  toQueryString,
  type Query,
} from './search'
import { isLive } from './tree'

const pages = seed().pages
const ask = (patch: Partial<Query>) => search(pages, { ...NO_FILTERS, text: '', ...patch }, NOW)

describe('search', () => {
  it('finds the pages that hold every word, in the title or the text', () => {
    const hits = ask({ text: 'incident severity' })
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.page.id).toBe('eng-incident')
    for (const hit of hits) {
      const all = `${hit.page.title} ${hit.excerpt}`.toLowerCase()
      expect(all.includes('incident') || all.includes('severity')).toBe(true)
    }
  })

  it('finds nothing for words no page holds', () => {
    expect(ask({ text: 'zeppelin marmalade' })).toEqual([])
  })

  it('leaves archived pages out', () => {
    const archived = pages.find((page) => !isLive(page))
    expect(archived).toBeDefined()
    expect(ask({ text: archived?.title ?? '' }).some((hit) => hit.page.id === archived?.id)).toBe(
      false,
    )
  })

  it('filters by space, by a person who wrote in the page and by when it changed', () => {
    expect(ask({ spaceId: 'support' }).every((hit) => hit.page.spaceId === 'support')).toBe(true)
    const noor = ask({ authorId: 'noor' })
    expect(noor.length).toBeGreaterThan(0)
    expect(noor.every((hit) => contributors(hit.page).includes('noor'))).toBe(true)
    const week = ask({ within: 'week' })
    expect(week.length).toBeGreaterThan(0)
    expect(week.length).toBeLessThan(ask({}).length)
  })

  it('orders by title or by date when asked', () => {
    const byTitle = ask({ text: 'the', sort: 'title' }).map((hit) => hit.page.title)
    expect(byTitle).toEqual([...byTitle].sort((a, b) => a.localeCompare(b)))
    const byDate = ask({ text: 'the', sort: 'updated' }).map((hit) => hit.page.updatedAt)
    expect(byDate).toEqual([...byDate].sort().reverse())
  })

  it('cuts an excerpt around the first word found', () => {
    const [hit] = ask({ text: 'acknowledge' })
    expect(hit?.excerpt.toLowerCase()).toContain('acknowledge')
    expect(hit?.excerpt.length).toBeLessThanOrEqual(222)
  })
})

describe('the address of a search', () => {
  it('reads back what it wrote, and leaves the defaults out', () => {
    const query: Query = {
      text: 'night bus',
      spaceId: 'product',
      authorId: 'priya',
      within: 'month',
      sort: 'title',
    }
    expect(fromQueryString(toQueryString(query, 3))).toEqual({ query, page: 3 })
    expect(toQueryString({ ...NO_FILTERS, text: '' })).toBe('')
    expect(fromQueryString('?within=forever&sort=odd&page=-2')).toEqual({
      query: { ...NO_FILTERS, text: '' },
      page: 1,
    })
  })

  it('knows a filtered query from a plain one', () => {
    expect(isFiltered({ ...NO_FILTERS, text: 'x' })).toBe(false)
    expect(isFiltered({ ...NO_FILTERS, text: '', spaceId: 'design' })).toBe(true)
  })
})

describe('terms and pages', () => {
  it('splits a query into lower-case words', () => {
    expect(terms('  Night   BUS ')).toEqual(['night', 'bus'])
  })

  it('cuts a list into pages and reads a page past the end as the last', () => {
    const items = [1, 2, 3, 4, 5]
    expect(pageOf(items, 2, 2)).toEqual({ items: [3, 4], page: 2, pageCount: 3 })
    expect(pageOf(items, 9, 2)).toEqual({ items: [5], page: 3, pageCount: 3 })
    expect(pageOf([], 1, 2)).toEqual({ items: [], page: 1, pageCount: 1 })
  })
})
