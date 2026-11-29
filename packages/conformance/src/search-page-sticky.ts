import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for SearchPage's search that stays in view
 * (`design/archetypes/search-page.md`, The search that stays in view), which
 * every web shell's SearchPage test calls with its own adapter. A contract
 * statement reads attributes, names and handlers, and not a box
 * (`docs/conformance.md`), so the law reads where the search block is drawn as
 * the page scrolls, from the states fixture entry with `stickySearch`.
 *
 * The entry is mounted in the document, so the window is the box that
 * scrolls. The recipe keeps the block in view, the same file in every shell.
 * What a shell adds is the attribute the recipe keys on and the block's
 * measured height, which the results' scroll margin reads.
 */

const STICKY = 'a search that stays in view — the results scroll under it'
const PLAIN = 'results in groups — a heading over each kind'

export interface SearchPageStickyLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()

/** Two frames, in which a scroll has been laid out. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

export function searchPageStickyLaw({ shell, adapter }: SearchPageStickyLaw): void {
  describe(`${shell} SearchPage — the search that stays in view`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      window.scrollTo(0, 0)
      // The runner's own window, so the tests after these draw as they would without them.
      await page.viewport(1280, 800)
    })

    async function draw(state: string) {
      await page.viewport(800, 600)
      const mounted = await adapter.mount('SearchPage', { state })
      unmount = mounted.unmount
      const root = mounted.root.querySelector<HTMLElement>('[data-member="search-page"]')
      expect(root, `the entry "${state}" draws a SearchPage`).not.toBeNull()
      const search = (root as HTMLElement).querySelector<HTMLElement>(
        '[data-search-page-part="search"]',
      )
      expect(search, 'the search landmark').not.toBeNull()
      return { root: root as HTMLElement, search: search as HTMLElement }
    }

    it('draws the page at rest as it is without the prop', async () => {
      const plain = await draw(PLAIN)
      const rest = box(plain.search.firstElementChild as Element).top
      expect(getComputedStyle(plain.search).position).toBe('static')
      unmount?.()
      const sticky = await draw(STICKY)
      expect(sticky.root.hasAttribute('data-sticky-search')).toBe(true)
      expect(box(sticky.search.firstElementChild as Element).top).toBeCloseTo(rest, 0)
    })

    it('keeps the field and its filters at the top while the results scroll under them', async () => {
      const { root, search } = await draw(STICKY)
      expect(
        document.documentElement.scrollHeight,
        'the results are longer than the window',
      ).toBeGreaterThan(window.innerHeight + 400)
      window.scrollTo(0, 400)
      await frames()
      expect(Math.abs(box(search).top)).toBeLessThan(1)
      // The filters stay with the field.
      const filters = search.lastElementChild as HTMLElement
      expect(box(filters).bottom).toBeLessThanOrEqual(box(search).bottom)
      // The block is opaque: a point just inside its lower edge, over the results passing
      // under it, is the block's.
      const { left, width, bottom } = box(search)
      const hit = document.elementFromPoint(left + width / 2, bottom - 2)
      expect(hit !== null && search.contains(hit)).toBe(true)
      expect(getComputedStyle(search).backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
      // A result that takes focus is scrolled into view below the block.
      const result = root.querySelector<HTMLElement>('[data-search-page-part="results"] a[href]')
      expect(result, 'a result to focus').not.toBeNull()
      const margin = Number.parseFloat(getComputedStyle(result as HTMLElement).scrollMarginTop)
      expect(margin).toBeGreaterThanOrEqual(search.offsetHeight)
    })
  })
}
