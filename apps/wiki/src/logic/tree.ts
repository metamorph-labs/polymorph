import type { TreeItem } from '@polymorph/react-ui'

import type { Page } from '../data/types'

/** The pages of a space as a tree: who sits under whom, in what order, and how a page moves. */

export const isLive = (page: Page): boolean => page.archivedAt === null

/** The live pages directly under a parent, in their order. */
export function childrenOf(pages: Page[], spaceId: string, parentId: string | null): Page[] {
  return pages
    .filter((page) => isLive(page) && page.spaceId === spaceId && page.parentId === parentId)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

/** The pages above a page, the top one first. */
export function ancestors(pages: Page[], pageId: string): Page[] {
  const byId = new Map(pages.map((page) => [page.id, page]))
  const out: Page[] = []
  let at = byId.get(pageId)?.parentId ?? null
  while (at !== null && out.length < 32) {
    const page = byId.get(at)
    if (page === undefined) break
    out.unshift(page)
    at = page.parentId
  }
  return out
}

/** Every page under a page, at any depth, archived or not. */
export function descendants(pages: Page[], pageId: string): string[] {
  const out: string[] = []
  const walk = (id: string) => {
    for (const page of pages) {
      if (page.parentId === id && !out.includes(page.id)) {
        out.push(page.id)
        walk(page.id)
      }
    }
  }
  walk(pageId)
  return out
}

export interface TreeOptions {
  /** A page that cannot be picked, with everything under it: the page being moved. */
  without?: string
  describe?: (page: Page) => string | undefined
}

/** A space's live pages as the items a Tree takes. */
export function treeItems(pages: Page[], spaceId: string, options: TreeOptions = {}): TreeItem[] {
  const level = (parentId: string | null): TreeItem[] =>
    childrenOf(pages, spaceId, parentId).map((page) => {
      const disabled = page.id === options.without
      const children = disabled ? [] : level(page.id)
      const description = options.describe?.(page)
      return {
        id: page.id,
        label: page.title,
        ...(description === undefined ? {} : { description }),
        ...(children.length === 0 ? {} : { children }),
        ...(disabled ? { disabled: true } : {}),
      }
    })
  return level(null)
}

/** The ids of every page that has pages under it, for a tree that starts open. */
export function branches(pages: Page[], spaceId: string): string[] {
  const parents = new Set<string>()
  for (const page of pages) {
    if (isLive(page) && page.spaceId === spaceId && page.parentId !== null)
      parents.add(page.parentId)
  }
  return [...parents]
}

const lastOrder = (pages: Page[], spaceId: string, parentId: string | null): number =>
  childrenOf(pages, spaceId, parentId).reduce((most, page) => Math.max(most, page.order), -1)

/** The order a page added under a parent takes: after its last sibling. */
export function nextOrder(pages: Page[], spaceId: string, parentId: string | null): number {
  return lastOrder(pages, spaceId, parentId) + 1
}

/** Whether a page can go under a parent: never under itself or a page under it. */
export function canMove(pages: Page[], pageId: string, parentId: string | null): boolean {
  if (parentId === null) return true
  return parentId !== pageId && !descendants(pages, pageId).includes(parentId)
}

/** The pages with one moved to the end of another parent's pages. Everything under it follows. */
export function move(
  pages: Page[],
  pageId: string,
  to: { spaceId: string; parentId: string | null },
): Page[] {
  const page = pages.find((held) => held.id === pageId)
  if (page === undefined || !canMove(pages, pageId, to.parentId)) return pages
  if (page.spaceId === to.spaceId && page.parentId === to.parentId) return pages
  const under = new Set(descendants(pages, pageId))
  const order = nextOrder(pages, to.spaceId, to.parentId)
  return pages.map((held) => {
    if (held.id === pageId) return { ...held, spaceId: to.spaceId, parentId: to.parentId, order }
    if (under.has(held.id)) return { ...held, spaceId: to.spaceId }
    return held
  })
}

/** Whether a page has a sibling before it (`-1`) or after it (`1`). */
export function canShift(pages: Page[], pageId: string, by: -1 | 1): boolean {
  const page = pages.find((held) => held.id === pageId)
  if (page === undefined) return false
  const siblings = childrenOf(pages, page.spaceId, page.parentId)
  const index = siblings.findIndex((held) => held.id === pageId)
  return index !== -1 && siblings[index + by] !== undefined
}

/** The pages with one moved one place up or down among its siblings. */
export function shift(pages: Page[], pageId: string, by: -1 | 1): Page[] {
  const page = pages.find((held) => held.id === pageId)
  if (page === undefined) return pages
  const siblings = childrenOf(pages, page.spaceId, page.parentId)
  const index = siblings.findIndex((held) => held.id === pageId)
  const other = siblings[index + by]
  if (index === -1 || other === undefined) return pages
  const next = [...siblings]
  next[index] = other
  next[index + by] = page
  const orders = new Map(next.map((held, at) => [held.id, at]))
  return pages.map((held) => {
    const order = orders.get(held.id)
    return order === undefined ? held : { ...held, order }
  })
}

/** The pages with one and everything under it moved to the archive at one instant. */
export function archive(pages: Page[], pageId: string, at: string): Page[] {
  const ids = new Set([pageId, ...descendants(pages, pageId)])
  return pages.map((page) =>
    ids.has(page.id) && isLive(page) ? { ...page, archivedAt: at } : page,
  )
}

/**
 * The pages with one brought back from the archive, and with it the pages that were archived in
 * the same act. A page whose parent is still archived, or gone, comes back at the top of its space.
 */
export function restore(pages: Page[], pageId: string): Page[] {
  const page = pages.find((held) => held.id === pageId)
  if (page === undefined || page.archivedAt === null) return pages
  const stamp = page.archivedAt
  const under = new Set(descendants(pages, pageId))
  const parent = pages.find((held) => held.id === page.parentId)
  const orphan = page.parentId !== null && (parent === undefined || !isLive(parent))
  const order = nextOrder(pages, page.spaceId, orphan ? null : page.parentId)
  return pages.map((held) => {
    if (held.id === pageId) {
      return { ...held, archivedAt: null, parentId: orphan ? null : held.parentId, order }
    }
    return under.has(held.id) && held.archivedAt === stamp ? { ...held, archivedAt: null } : held
  })
}
