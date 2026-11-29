import { getAllByRole, getByRole, queryByRole } from '@testing-library/dom'
import { page } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for AppShell's bar on a phone (`design/archetypes/app-shell.md`, The
 * bar on a phone), which every web shell's AppShell test calls with its own
 * adapter. A contract statement reads attributes, names and handlers, and not
 * a box (`docs/conformance.md`), so the law reads where the parts are drawn,
 * from the three states fixture entries with `compactNavigation="bar"`.
 *
 * The recipe lays the bar out, the same file in every shell. What a shell adds
 * is the attribute the recipe keys on, and the count that keeps a rail of more
 * than five destinations a drawer. A shell that left either out fails here.
 */

const BAR = 'bar on a phone — the rail’s items along the frame’s foot'
const GROUPED = 'bar on a phone, grouped — the groups’ items in one bar'
const SIX = 'bar on a phone, too many for it — six destinations stay a drawer'

/** A phone's window, below the drawer breakpoint (48rem), and a wide one. */
const PHONE = 375
const WIDE = 1280

export interface AppShellBarLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()

interface Frame {
  root: HTMLElement
  nav: HTMLElement
  main: HTMLElement
  /** The nav's own items, in document order, that are drawn. */
  items: () => HTMLElement[]
}

export function appShellBarLaw({ shell, adapter }: AppShellBarLaw): void {
  describe(`${shell} AppShell — the bar on a phone`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    beforeEach(async () => {
      await page.viewport(PHONE, 740)
    })

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      await page.viewport(WIDE, 800)
    })

    async function draw(state: string): Promise<Frame> {
      const mounted = await adapter.mount('AppShell', { state })
      unmount = mounted.unmount
      const root = mounted.root.querySelector<HTMLElement>('[data-member="app-shell"]')
      expect(root, 'the entry draws an AppShell').not.toBeNull()
      const frame = root as HTMLElement
      // A closed drawer is out of the accessibility tree, and its name with it, so the rail is
      // found as the frame's one navigation element; the tests that draw it read its name.
      const nav = frame.querySelector('nav') as HTMLElement
      return {
        root: frame,
        nav,
        main: getByRole(frame, 'main'),
        items: () =>
          [...nav.querySelectorAll<HTMLElement>('a[href], button')].filter(
            (item) => box(item).width > 0,
          ),
      }
    }

    it('lays the destinations in a row at the frame’s foot, under the page', async () => {
      const { root, nav, main, items } = await draw(BAR)
      expect(root.hasAttribute('data-bar')).toBe(true)
      await vi.waitFor(() => expect(getComputedStyle(nav).position).toBe('static'))
      expect(getComputedStyle(nav).visibility).toBe('visible')

      // One landmark, named, still before the topbar in the document.
      expect(getAllByRole(root, 'navigation')).toEqual([
        getByRole(root, 'navigation', { name: 'Primary' }),
      ])
      const bar = root.querySelector('header') as HTMLElement
      expect(nav.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

      // Drawn under the content region, along the frame's foot, the frame's width.
      expect(box(nav).bottom).toBeCloseTo(box(root).bottom, 0)
      expect(box(nav).top).toBeGreaterThanOrEqual(box(main).bottom - 1)
      expect(box(nav).width).toBeCloseTo(box(root).width, 0)

      const drawn = items()
      expect(drawn).toHaveLength(3)
      const [first] = drawn as [HTMLElement]
      for (const item of drawn) {
        expect(box(item).top).toBeCloseTo(box(first).top, 0)
        expect(box(item).width).toBeCloseTo(box(first).width, 0)
        // The glyph over the label.
        const [glyph, label] = [...item.children] as HTMLElement[]
        expect(box(label as HTMLElement).top).toBeGreaterThan(box(glyph as HTMLElement).top)
      }
      expect(first.getAttribute('aria-current')).toBe('page')
    })

    it('draws no menu button and no collapse toggle, because there is no drawer and no rail', async () => {
      const { root } = await draw(BAR)
      await vi.waitFor(() =>
        expect(queryByRole(root, 'button', { name: 'Open navigation' })).toBeNull(),
      )
      expect(queryByRole(root, 'button', { name: /sidebar/ })).toBeNull()
      // The topbar keeps its slots.
      expect(getByRole(root, 'button', { name: 'New ticket' })).toBeTruthy()
    })

    it('joins each group’s items in one bar, and keeps its name', async () => {
      const { root, items } = await draw(GROUPED)
      expect(root.hasAttribute('data-bar')).toBe(true)
      const platform = getByRole(root, 'group', { name: 'Platform' })
      expect(getByRole(root, 'group', { name: 'Workspace' })).toBeTruthy()
      const overline = platform.firstElementChild as HTMLElement
      expect(overline.textContent).toBe('Platform')
      await vi.waitFor(() => expect(getComputedStyle(overline).display).toBe('none'))

      const drawn = items()
      expect(drawn).toHaveLength(5)
      for (const item of drawn)
        expect(box(item).top).toBeCloseTo(box(drawn[0] as HTMLElement).top, 0)
      expect(box(drawn[4] as HTMLElement).right).toBeLessThanOrEqual(window.innerWidth + 1)
    })

    it('keeps a rail of six a drawer, because six do not fit a phone', async () => {
      const { root, nav } = await draw(SIX)
      await vi.waitFor(() => expect(root.hasAttribute('data-bar')).toBe(false))
      await vi.waitFor(() => expect(getComputedStyle(nav).position).toBe('fixed'))
      // The closed drawer: off screen, and out of reach.
      await vi.waitFor(() => expect(getComputedStyle(nav).visibility).toBe('hidden'))
      expect(box(nav).right).toBeLessThanOrEqual(0)
      expect(getByRole(root, 'button', { name: 'Open navigation' })).toBeTruthy()
    })

    it('is the rail at a wide window', async () => {
      const { root, nav } = await draw(BAR)
      await page.viewport(WIDE, 800)
      await vi.waitFor(() => expect(box(nav).height).toBeCloseTo(box(root).height, 0))
      expect(box(nav).left).toBeCloseTo(box(root).left, 0)
    })
  })
}
