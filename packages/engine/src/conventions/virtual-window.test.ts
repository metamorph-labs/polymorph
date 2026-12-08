import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  scrollToVirtualRow,
  updateVirtualWindow,
  VIRTUAL_OVERSCAN,
  virtualRows,
  virtualWindow,
  type VirtualRange,
} from './virtual-window'

/**
 * `virtualWindow`, which every framework's VirtualList draws its rows by. The
 * renderer here is plain DOM: a 200px region holding a list, and a function
 * that draws the rows of each reported range, keeping a row's element while its
 * item stays, as a framework's keyed loop does.
 */

afterEach(() => {
  document.body.replaceChildren()
})

interface Item {
  id: string
}

const itemsOf = (count: number, from = 0): Item[] =>
  Array.from({ length: count }, (_, at) => ({ id: `r${from + at}` }))

/** A region of 200px over a list of `items`, each row as tall as `height` says. */
function region(first: Item[], height: (id: string) => number = () => 40) {
  const port = document.createElement('div')
  port.style.cssText = 'height: 200px; width: 300px; overflow: auto;'
  const list = document.createElement('ul')
  list.style.cssText = 'position: relative; margin: 0; padding: 0; list-style: none;'
  port.append(list)
  document.body.append(port)
  let items = first
  const ranges: VirtualRange[] = []
  const asked: number[] = []
  const elements = new Map<string, HTMLLIElement>()

  const draw = (range: VirtualRange) => {
    const rows = virtualRows(items, range)
    const keep = new Set(rows.map((row) => row.item.id))
    for (const [id, element] of elements) {
      if (!keep.has(id)) {
        element.remove()
        elements.delete(id)
      }
    }
    let before: Element | null = list.firstElementChild
    for (const { item, index } of rows) {
      let element = elements.get(item.id)
      if (element === undefined) {
        element = document.createElement('li')
        element.textContent = item.id
        element.tabIndex = 0
        // The windowed rows are placed by the window; before it attaches they are in flow.
        element.style.cssText = `height: ${height(item.id)}px; inset-inline: 0;`
        elements.set(item.id, element)
      }
      element.setAttribute('aria-posinset', String(index + 1))
      if (element !== before) list.insertBefore(element, before)
      before = element.nextElementSibling
    }
  }

  // Once windowed, rows are absolute, as the recipe draws them under `data-windowed`.
  const style = document.createElement('style')
  style.textContent = 'ul[data-windowed] > li { position: absolute; }'
  document.head.append(style)

  const report = (range: VirtualRange) => {
    ranges.push(range)
    draw(range)
  }
  draw({ start: 0, end: Math.min(items.length, 24), pinned: null, position: 0, overflowing: false })
  const more = { value: true }
  const stop = virtualWindow(
    port,
    list,
    { items, more: more.value, onMore: () => asked.push(items.length) },
    report,
  )
  return {
    port,
    list,
    ranges,
    asked,
    stop,
    set(next: Item[]) {
      items = next
      updateVirtualWindow(list, { items, more: more.value })
    },
    drawn: () => Array.from(list.children).map((row) => row.textContent),
    last: () => ranges[ranges.length - 1] as VirtualRange,
    row: (id: string) => elements.get(id) as HTMLLIElement,
    cleanup: () => style.remove(),
  }
}

/** Where a row is drawn, relative to the region's visible top. */
const shown = (port: HTMLElement, row: HTMLElement) =>
  row.getBoundingClientRect().top - port.getBoundingClientRect().top

describe('virtualWindow', () => {
  it('draws the rows in view and a few past each edge, out of ten thousand', async () => {
    const view = region(itemsOf(10_000))
    await vi.waitFor(() => expect(view.drawn()).toHaveLength(5 + VIRTUAL_OVERSCAN))
    expect(view.drawn()[0]).toBe('r0')
    // The list is as tall as every row, so the scroll bar spans them all.
    expect(view.list.getBoundingClientRect().height).toBeCloseTo(400_000, 0)
    view.cleanup()
  })

  it('draws the rows at a scroll position, placed where they belong', async () => {
    const view = region(itemsOf(10_000))
    view.port.scrollTop = 4000
    await vi.waitFor(() => expect(view.last().position).toBe(100))
    await vi.waitFor(() =>
      expect(view.drawn()).toEqual(
        Array.from(
          { length: 5 + 2 * VIRTUAL_OVERSCAN },
          (_, at) => `r${100 - VIRTUAL_OVERSCAN + at}`,
        ),
      ),
    )
    // Firefox snaps a scroll offset to device pixels, so a pixel of tolerance.
    expect(Math.abs(shown(view.port, view.row('r100')))).toBeLessThanOrEqual(1)
    view.cleanup()
  })

  it('keeps a row that stays in range as the same element', async () => {
    const view = region(itemsOf(10_000))
    await vi.waitFor(() => expect(view.drawn()).toContain('r3'))
    const kept = view.row('r3')
    view.port.scrollTop = 40
    await vi.waitFor(() => expect(view.last().position).toBe(1))
    expect(view.row('r3')).toBe(kept)
    expect(kept.isConnected).toBe(true)
    view.cleanup()
  })

  it('keeps the first row in view still while taller rows above it are measured', async () => {
    // Every row past the first ten is 80px, where the estimate from the first rows is 40px.
    const view = region(itemsOf(1000), (id) => (Number(id.slice(1)) < 10 ? 40 : 80))
    await vi.waitFor(() => expect(view.drawn()).toContain('r0'))
    // Far down, where nothing has been measured: the rows above the view are estimates.
    view.port.scrollTop = 20_000
    await vi.waitFor(() => expect(view.last().position).toBeGreaterThan(100))
    await vi.waitFor(() => expect(view.drawn()).toContain(`r${view.last().position}`))
    // Scroll up a row at a time; each row met above the view is twice its estimate.
    for (let step = 0; step < 12; step += 1) {
      const anchor = `r${view.last().position}`
      const was = shown(view.port, view.row(anchor))
      view.port.scrollTop -= 30
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      // The row the reader was looking at moved by the 30px they scrolled, and no more.
      expect(Math.abs(shown(view.port, view.row(anchor)) - (was + 30))).toBeLessThanOrEqual(1)
    }
    view.cleanup()
  })

  it('keeps the row that holds focus drawn after it scrolls out of view, and back', async () => {
    const view = region(itemsOf(10_000))
    await vi.waitFor(() => expect(view.drawn()).toContain('r2'))
    const focused = view.row('r2')
    focused.focus()
    // WebKit scrolls a newly focused element into view a moment after the call, so the scroll
    // waits a frame, as a reader's scroll comes after their focus.
    await new Promise((settle) => requestAnimationFrame(() => requestAnimationFrame(settle)))
    view.port.scrollTop = 40_000
    await vi.waitFor(() => expect(view.last().position).toBe(1000))
    expect(view.drawn()[0]).toBe('r2')
    expect(document.activeElement).toBe(focused)
    view.port.scrollTop = 0
    await vi.waitFor(() => expect(view.last().position).toBe(0))
    expect(view.row('r2')).toBe(focused)
    expect(document.activeElement).toBe(focused)
    view.cleanup()
  })

  it('gives focus back to a row the member takes out and puts back in one update', async () => {
    const view = region(itemsOf(10_000))
    await vi.waitFor(() => expect(view.drawn()).toContain('r2'))
    const focused = view.row('r2')
    focused.focus()
    // Solid's keyed loop moves a row past new ones by replacing it, then inserts it again.
    const stand = document.createElement('li')
    view.list.replaceChild(stand, focused)
    view.list.insertBefore(focused, stand.nextSibling)
    stand.remove()
    await vi.waitFor(() => expect(document.activeElement).toBe(focused))
    // Still the row that holds focus: drawn after it scrolls out of view.
    view.port.scrollTop = 40_000
    await vi.waitFor(() => expect(view.last().position).toBe(1000))
    expect(view.drawn()[0]).toBe('r2')
    expect(document.activeElement).toBe(focused)
    view.cleanup()
  })

  it('asks for more once for each length, when its last row is drawn', async () => {
    const view = region(itemsOf(50))
    await vi.waitFor(() => expect(view.drawn()).toContain('r0'))
    expect(view.asked).toEqual([])
    view.port.scrollTop = 2000
    await vi.waitFor(() => expect(view.asked).toEqual([50]))
    view.port.scrollTop -= 10
    view.port.scrollTop += 10
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(view.asked).toEqual([50])
    view.set(itemsOf(60))
    view.port.scrollTop = 3000
    await vi.waitFor(() => expect(view.asked).toEqual([50, 60]))
    view.cleanup()
  })

  it('keeps the first row in view when rows are added above it', async () => {
    const view = region(itemsOf(1000))
    view.port.scrollTop = 4000
    await vi.waitFor(() => expect(view.last().position).toBe(100))
    const was = shown(view.port, view.row('r100'))
    view.set([...itemsOf(5, 2000), ...itemsOf(1000)])
    await vi.waitFor(() => expect(view.last().position).toBe(105))
    expect(Math.abs(shown(view.port, view.row('r100')) - was)).toBeLessThanOrEqual(1)
    view.cleanup()
  })

  it('scrolls a row to the top of the view', async () => {
    const view = region(itemsOf(10_000))
    scrollToVirtualRow(view.list, 777)
    await vi.waitFor(() => expect(view.last().position).toBe(777))
    await vi.waitFor(() => expect(view.drawn()).toContain('r777'))
    expect(Math.abs(shown(view.port, view.row('r777')))).toBeLessThanOrEqual(1)
    view.cleanup()
  })

  it('does nothing without a region', () => {
    const report = vi.fn()
    const stop = virtualWindow(null, null, { items: [], more: false, onMore: () => {} }, report)
    stop()
    expect(report).not.toHaveBeenCalled()
  })
})
