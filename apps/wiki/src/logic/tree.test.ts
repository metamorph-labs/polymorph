import { describe, expect, it } from 'vitest'

import { seed } from '../test/fixtures'
import {
  ancestors,
  archive,
  branches,
  canMove,
  canShift,
  childrenOf,
  descendants,
  isLive,
  move,
  nextOrder,
  restore,
  shift,
  treeItems,
} from './tree'

const pages = seed().pages
const at = '2026-03-04T15:00:00.000Z'
const titles = (list: { title: string }[]) => list.map((page) => page.title)

describe('reading the tree', () => {
  it('lists a parent’s live pages in their order', () => {
    const top = childrenOf(pages, 'engineering', null)
    expect(top.length).toBeGreaterThan(2)
    expect(top.map((page) => page.order)).toEqual(
      [...top.map((page) => page.order)].sort((a, b) => a - b),
    )
    expect(top.every(isLive)).toBe(true)
  })

  it('names a page’s ancestors from the top down, and everything under a page', () => {
    expect(ancestors(pages, 'eng-incident').map((page) => page.id)).toEqual(['eng-ops'])
    expect(descendants(pages, 'eng-ops')).toContain('eng-incident')
    expect(descendants(pages, 'eng-incident')).toEqual([])
  })

  it('makes tree items, and cannot pick the page being moved or what is under it', () => {
    const items = treeItems(pages, 'engineering', { without: 'eng-ops' })
    const ops = items.find((item) => item.id === 'eng-ops')
    expect(ops?.disabled).toBe(true)
    expect(ops?.children).toBeUndefined()
    expect(branches(pages, 'engineering')).toContain('eng-ops')
  })
})

describe('moving', () => {
  it('refuses to put a page under itself or under a page beneath it', () => {
    expect(canMove(pages, 'eng-ops', 'eng-ops')).toBe(false)
    expect(canMove(pages, 'eng-ops', 'eng-incident')).toBe(false)
    expect(canMove(pages, 'eng-incident', null)).toBe(true)
    expect(move(pages, 'eng-ops', { spaceId: 'engineering', parentId: 'eng-incident' })).toBe(pages)
  })

  it('puts a page last under its new parent, and takes what is under it to the new space', () => {
    const next = move(pages, 'eng-ops', { spaceId: 'handbook', parentId: null })
    const moved = next.find((page) => page.id === 'eng-ops')
    expect(moved?.spaceId).toBe('handbook')
    expect(moved?.order).toBe(nextOrder(pages, 'handbook', null))
    expect(next.find((page) => page.id === 'eng-incident')?.spaceId).toBe('handbook')
    expect(titles(childrenOf(next, 'handbook', null)).at(-1)).toBe(moved?.title)
  })

  it('moves a page one place among its siblings, and not past the ends', () => {
    const before = childrenOf(pages, 'engineering', 'eng-ops').map((page) => page.id)
    const first = before[0] ?? ''
    expect(canShift(pages, first, -1)).toBe(false)
    expect(canShift(pages, first, 1)).toBe(true)
    const after = childrenOf(shift(pages, first, 1), 'engineering', 'eng-ops').map(
      (page) => page.id,
    )
    expect(after.slice(0, 2)).toEqual([before[1], before[0]])
    expect(shift(pages, first, -1)).toEqual(pages)
  })
})

describe('the archive', () => {
  it('takes a page and everything under it, and puts them back', () => {
    const gone = archive(pages, 'eng-ops', at)
    expect(gone.find((page) => page.id === 'eng-ops')?.archivedAt).toBe(at)
    expect(gone.find((page) => page.id === 'eng-incident')?.archivedAt).toBe(at)
    expect(childrenOf(gone, 'engineering', null).some((page) => page.id === 'eng-ops')).toBe(false)
    const back = restore(gone, 'eng-ops')
    expect(back.find((page) => page.id === 'eng-ops')?.archivedAt).toBeNull()
    expect(back.find((page) => page.id === 'eng-incident')?.archivedAt).toBeNull()
  })
})
