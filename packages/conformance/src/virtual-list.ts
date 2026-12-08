import { getByRole } from '@testing-library/dom'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { TAB_PASSES_BUTTONS } from './engines'

/**
 * The law for how a VirtualList draws the rows of a long list
 * (`design/components/virtual-list.md`), which every web shell's VirtualList
 * test calls with a mount of its own, and the React member's test too. A
 * contract statement reads one part's role, name or attribute
 * (`docs/conformance.md`). This law reads what the contract grammar cannot
 * state: which rows are in the document for a scroll position, how many there
 * are out of ten thousand, where a row is drawn while rows above it are
 * measured, where focus stays, what a row says of its place, and when the list
 * asks for more.
 *
 * A scroll offset is compared with a pixel of tolerance, because Firefox snaps
 * it to device pixels.
 */

/** One row, as the law passes it. */
export interface VirtualListLawItem {
  id: string
  title: string
  description?: string
  meta?: string
  href?: string
  current?: boolean
}

/** The props the law mounts a VirtualList with, and may set again after it mounts. */
export interface VirtualListLawProps {
  items: VirtualListLawItem[]
  hasMore?: boolean
  loading?: boolean
}

export interface VirtualListLawMount {
  props: VirtualListLawProps
  /** Given, the rows are picked, and the member calls it with a row's id. */
  onSelect?: (id: string) => void
  /** Given, the member calls it to ask for more rows. */
  onLoadMore?: () => void
}

export interface MountedVirtualList {
  /** The element the shell mounted into. The law sizes it, so the list has a box to fill. */
  readonly host: HTMLElement
  /** Sets props on the list, as its parent's state would. */
  set(next: Partial<VirtualListLawProps>): void | Promise<void>
}

export interface VirtualListLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one VirtualList labelled `Inbox`, with `emptyState` set to
   * `{ title: 'No messages' }`, the props and the handlers given, and no other
   * VirtualList. A handler the law leaves out is not passed.
   */
  mount(options: VirtualListLawMount): Promise<MountedVirtualList>
}

/** The one VirtualList on the page. */
const root = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('[data-member="virtual-list"]')
  if (element === null) throw new Error('the VirtualList rendered nothing')
  return element
}

const list = (): HTMLElement => getByRole(root(), 'list', { name: 'Inbox' })

/** The scroll region: the list's parent. */
const port = (): HTMLElement => list().parentElement as HTMLElement

/** The rows in the document, in document order. */
const rows = (): HTMLElement[] =>
  Array.from(list().querySelectorAll<HTMLElement>(':scope > li[aria-posinset]'))

/** The row whose place is `index`, counted from 0, or `null` when it is not drawn. */
const row = (index: number): HTMLElement | null =>
  list().querySelector<HTMLElement>(`:scope > li[aria-posinset="${index + 1}"]`)

/** The places of the rows in the document, counted from 0. */
const drawn = (): number[] => rows().map((each) => Number(each.getAttribute('aria-posinset')) - 1)

/** Where a row is drawn, from the region's visible top. */
const shown = (element: HTMLElement): number =>
  element.getBoundingClientRect().top - port().getBoundingClientRect().top

/** The row's link or button. */
const control = (element: HTMLElement | null): HTMLElement => {
  const found = element?.querySelector<HTMLElement>('a, button')
  if (found === null || found === undefined) throw new Error('the row has no link or button')
  return found
}

const frame = () =>
  new Promise<void>((settle) => requestAnimationFrame(() => requestAnimationFrame(() => settle())))

/** `count` rows of one line of title and one of description, numbered from `from`. */
const messages = (count: number, from = 0): VirtualListLawItem[] =>
  Array.from({ length: count }, (_, at) => ({
    id: `m${from + at}`,
    title: `Message ${from + at}`,
    description: 'Your export is ready',
    meta: '2m',
  }))

/**
 * Rows of three heights: a title alone, a title and a description, and a title
 * long enough to wrap in the law's box.
 */
const uneven = (count: number): VirtualListLawItem[] =>
  Array.from({ length: count }, (_, at) => ({
    id: `u${at}`,
    title:
      at % 3 === 2
        ? `Result ${at}: export-2026-eu-west-1-production-customer-support-archive-part-${at}-of-1000 ready`
        : `Result ${at}`,
    ...(at % 3 === 1 ? { description: 'Your export is ready to download' } : {}),
  }))

/** Is the most rows the list may draw in the law's box: what it shows, and a few past each edge. */
const BOUND = 30

export function virtualListLaw({ shell, mount }: VirtualListLaw): void {
  /** Mounts the list in a 480 × 320 box. */
  async function boxed(options: VirtualListLawMount): Promise<MountedVirtualList> {
    const mounted = await mount(options)
    mounted.host.style.cssText = 'inline-size: 480px; block-size: 320px;'
    await vi.waitFor(() => expect(list().hasAttribute('data-windowed')).toBe(true))
    return mounted
  }

  /** The first row in view is drawn at the region's top: across it, within a pixel. */
  function firstAtTop(position: number): void {
    const first = row(position)
    expect(first).not.toBeNull()
    const top = shown(first as HTMLElement)
    expect(top).toBeLessThanOrEqual(1)
    expect(top + (first as HTMLElement).getBoundingClientRect().height).toBeGreaterThan(1)
  }

  /**
   * Scrolls the region to `top`, waits for the list to draw its rows there,
   * and returns the place of the first row in view.
   */
  async function scrollTo(top: number): Promise<number> {
    port().scrollTop = top
    await vi.waitFor(() => firstAtTop(Number(root().getAttribute('data-position'))))
    await frame()
    return Number(root().getAttribute('data-position'))
  }

  describe(`${shell} VirtualList — the rows it draws`, () => {
    beforeAll(installTestTheme)

    it('draws a bounded number of rows out of ten thousand, each saying its place', async () => {
      await boxed({ props: { items: messages(10_000) }, onSelect: () => {} })
      await vi.waitFor(() => expect(drawn()[0]).toBe(0))

      expect(rows().length).toBeGreaterThan(3)
      expect(rows().length).toBeLessThanOrEqual(BOUND)
      expect(drawn()).toEqual(drawn().map((_, at) => at))
      for (const each of rows()) expect(each.getAttribute('aria-setsize')).toBe('10000')
      // The list is as tall as every row, so the scroll bar spans them all.
      const height = (row(0) as HTMLElement).getBoundingClientRect().height
      expect(list().getBoundingClientRect().height).toBeGreaterThan(height * 9_990)
    })

    it('draws the rows at a scroll position, and the first in view at the top', async () => {
      await boxed({ props: { items: messages(10_000) }, onSelect: () => {} })
      const height = (row(1) as HTMLElement).getBoundingClientRect().height
      // Rows not yet drawn count as the mean of those measured, so the row at
      // an offset is the list's estimate until it is drawn: near the 5,000th.
      const position = await scrollTo(height * 5_000)
      expect(Math.abs(position - 5_000)).toBeLessThan(50)

      expect(rows().length).toBeLessThanOrEqual(BOUND)
      const places = drawn()
      expect(places).toEqual(places.map((_, at) => (places[0] as number) + at))
      expect(places[0]).toBeLessThan(position)
      expect(places[places.length - 1]).toBeGreaterThan(position + 2)
      firstAtTop(position)
      expect((row(position) as HTMLElement).textContent).toContain(`Message ${position}`)
    })

    it('keeps the element of a row that stays drawn while the list scrolls', async () => {
      await boxed({ props: { items: messages(10_000) }, onSelect: () => {} })
      const height = (row(1) as HTMLElement).getBoundingClientRect().height
      const kept = row(4) as HTMLElement
      expect(await scrollTo(height * 2)).toBe(2)
      expect(row(4)).toBe(kept)
    })

    it('says the size is unknown while more can load, and the count once none can', async () => {
      const mounted = await boxed({ props: { items: messages(40), hasMore: true } })
      await vi.waitFor(() => expect(row(0)?.getAttribute('aria-setsize')).toBe('-1'))
      await mounted.set({ hasMore: false })
      await vi.waitFor(() => expect(row(0)?.getAttribute('aria-setsize')).toBe('40'))
    })

    it('keeps the first row in view still while rows above it are measured', async () => {
      await boxed({ props: { items: uneven(1_000) }, onSelect: () => {} })
      // Far down, where nothing above the view has been measured.
      port().scrollTop = port().scrollHeight / 2
      await vi.waitFor(() =>
        expect(Number(root().getAttribute('data-position'))).toBeGreaterThan(50),
      )
      await frame()

      // Up a little at a time, through rows whose heights are only estimates.
      for (let step = 0; step < 15; step += 1) {
        const first = Number(root().getAttribute('data-position'))
        const anchor = row(first) as HTMLElement
        const was = shown(anchor)
        port().scrollTop -= 25
        await frame()
        expect(anchor.isConnected).toBe(true)
        expect(Math.abs(shown(anchor) - (was + 25))).toBeLessThanOrEqual(1)
      }
    })
  })

  describe(`${shell} VirtualList — focus and the keyboard`, () => {
    beforeAll(installTestTheme)

    it('keeps focus on a row that scrolls out of view, and on its return', async () => {
      await boxed({ props: { items: messages(10_000) }, onSelect: () => {} })
      const title = control(row(2))
      title.focus()
      expect(document.activeElement).toBe(title)
      // WebKit scrolls a newly focused element into view a moment after the call, so the scroll
      // below waits for that, as a reader's scroll comes after their focus.
      await frame()

      const height = (row(1) as HTMLElement).getBoundingClientRect().height
      expect(await scrollTo(height * 3_000)).toBeGreaterThan(2_900)
      expect(row(2)).not.toBeNull()
      expect(document.activeElement).toBe(title)
      expect(rows().length).toBeLessThanOrEqual(BOUND + 1)

      expect(await scrollTo(0)).toBe(0)
      firstAtTop(0)
      expect(control(row(2))).toBe(title)
      expect(document.activeElement).toBe(title)
    })

    it.skipIf(TAB_PASSES_BUTTONS)(
      'reaches every row with Tab, past the rows first drawn',
      async () => {
        await boxed({ props: { items: messages(200) }, onSelect: () => {} })
        control(row(0)).focus()
        for (let at = 1; at <= 40; at += 1) {
          await userEvent.keyboard('{Tab}')
          await vi.waitFor(() => expect(document.activeElement).toBe(control(row(at))))
        }
        await vi.waitFor(() =>
          expect(Number(root().getAttribute('data-position'))).toBeGreaterThan(20),
        )
      },
    )

    it('reports the row a press picks', async () => {
      const picked = vi.fn()
      await boxed({ props: { items: messages(100) }, onSelect: picked })
      await userEvent.click(control(row(3)))
      expect(picked).toHaveBeenCalledWith('m3')
    })
  })

  describe(`${shell} VirtualList — loading more`, () => {
    beforeAll(installTestTheme)

    it('asks for more once for each length, when its last row is drawn', async () => {
      const asked = vi.fn()
      const mounted = await boxed({
        props: { items: messages(50), hasMore: true },
        onLoadMore: asked,
      })
      expect(asked).not.toHaveBeenCalled()

      port().scrollTop = port().scrollHeight
      await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(1))
      port().scrollTop -= 10
      await frame()
      port().scrollTop = port().scrollHeight
      await frame()
      expect(asked).toHaveBeenCalledTimes(1)

      await mounted.set({ loading: true })
      await vi.waitFor(() => expect(list().getAttribute('aria-busy')).toBe('true'))
      expect(getByRole(root(), 'status').textContent).toContain('Loading')

      await mounted.set({ items: messages(60), loading: false })
      await vi.waitFor(() => expect(list().hasAttribute('aria-busy')).toBe(false))
      port().scrollTop = port().scrollHeight
      await vi.waitFor(() => expect(asked).toHaveBeenCalledTimes(2))
    })

    it('asks for nothing while it loads, or once there is no more', async () => {
      const asked = vi.fn()
      const mounted = await boxed({
        props: { items: messages(50), hasMore: true, loading: true },
        onLoadMore: asked,
      })
      port().scrollTop = port().scrollHeight
      await frame()
      await mounted.set({ hasMore: false, loading: false })
      port().scrollTop = 0
      await frame()
      port().scrollTop = port().scrollHeight
      await frame()
      expect(asked).not.toHaveBeenCalled()
    })
  })
}
