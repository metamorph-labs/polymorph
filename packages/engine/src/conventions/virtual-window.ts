'use client'

import { agentPress } from './agent'

/**
 * Draws only the rows of a long list that are in view, for every framework's
 * VirtualList (`design/components/virtual-list.md`).
 *
 * The member renders the rows of one range of its items, each an `<li>` that
 * carries its place as `aria-posinset`, inside a list element inside a scroll
 * container. This module decides the range and places the rows. The member
 * renders again only when the range changes, so a scroll inside one range
 * renders nothing, and a row that stays in the range keeps its element.
 *
 * Rows may differ in height. A row's height is measured once it is drawn, by a
 * `ResizeObserver`, and kept by its item's id. A row that has not been drawn
 * counts as the mean of the measured rows. Each row is placed at the sum of the
 * heights above it, by an inline `inset-block-start` this module writes, and
 * the list is given the sum of every height as its block size, so the scroll
 * bar spans every row. The placement is written here and not by the framework,
 * so a row placed after a measurement is placed before the browser paints.
 *
 * A measurement, a new list of items or a new width changes where rows are.
 * Each change keeps the first row in view where the reader sees it, by moving
 * the scroll position by what changed above that row. So a row that is taller
 * than its estimate, met while scrolling up, pushes nothing the reader is
 * looking at.
 *
 * The row that holds focus is always drawn, wherever the reader scrolls, so
 * focus stays on it and returns to it when it comes back into view.
 */

/** How many rows are drawn past each edge of the view, so a key or a fast wheel finds a row there. */
export const VIRTUAL_OVERSCAN = 4

/**
 * How many rows a list draws before it has measured its region: on a server,
 * and in its first frame. They are laid out in the list's flow, as a short list
 * is, and become the first measured rows.
 */
export const VIRTUAL_FIRST_ROWS = 24

/**
 * The height a row counts as before any row is measured. It is a first guess and
 * not a design measure: it is replaced by the first measurement, which is taken
 * before the first windowed frame is painted.
 */
const FIRST_GUESS_PX = 48

/**
 * A scroll offset this close to a row's edge counts as past it. Firefox snaps a
 * scroll offset to device pixels, so an offset set to a row's top can read back
 * a fraction of a pixel above it.
 */
const EDGE_SLACK_PX = 1

/** The rows a member draws, as the window reports them. */
export interface VirtualRange {
  /** The index of the first row of the range. */
  readonly start: number
  /** One past the index of the last row of the range. */
  readonly end: number
  /** The index of the row that holds focus, drawn even outside the range, or `null`. */
  readonly pinned: number | null
  /** The index of the first row in view. */
  readonly position: number
  /** The rows are taller than the region, so it scrolls and is a tab stop. */
  readonly overflowing: boolean
}

/** One drawn row: the item and its index in the list. */
export interface VirtualRow<T> {
  readonly item: T
  readonly index: number
}

/** What the window reads from the member's items: each item's id. */
export interface VirtualItem {
  readonly id: string
}

/** What the member tells the window, at attach and after every change of its props. */
export interface VirtualWindowOptions {
  /** The items, in order. */
  readonly items: readonly VirtualItem[]
  /** Whether the list asks for more when its last row is drawn: more to load, and none loading. */
  readonly more: boolean
  /** Asks for more rows. Called once for each length of `items`. */
  readonly onMore: () => void
}

/** The range a member renders before its window is attached: the first rows, at the start. */
export function firstVirtualRange(count: number): VirtualRange {
  return {
    start: 0,
    end: Math.min(count, VIRTUAL_FIRST_ROWS),
    pinned: null,
    position: 0,
    overflowing: false,
  }
}

/**
 * The rows to draw for a range, in the order of the list: the range, and the
 * row that holds focus before or after it. A range reported for a longer list
 * than `items` is cut to it.
 */
export function virtualRows<T>(items: readonly T[], range: VirtualRange): VirtualRow<T>[] {
  const end = Math.min(range.end, items.length)
  const rows: VirtualRow<T>[] = []
  const pinned = range.pinned
  const outside =
    pinned !== null && pinned < items.length && (pinned < range.start || pinned >= end)
  if (outside && pinned < range.start) rows.push({ item: items[pinned] as T, index: pinned })
  for (let index = range.start; index < end; index += 1) {
    rows.push({ item: items[index] as T, index })
  }
  if (outside && pinned >= end) rows.push({ item: items[pinned] as T, index: pinned })
  return rows
}

interface Held {
  readonly port: HTMLElement
  readonly list: HTMLElement
  readonly report: (range: VirtualRange) => void
  readonly onMore: () => void
  keys: string[]
  more: boolean
  /** Measured heights, by item id. */
  readonly heights: Map<string, number>
  measuredSum: number
  /** `offsets[i]` is the top of row `i`; `offsets[keys.length]` is the list's height. */
  offsets: Float64Array
  pinned: number | null
  reported: VirtualRange | null
  askedAt: number
  width: number
}

/** The window attached to each list, so the helpers below reach it from the list alone. */
const windows = new WeakMap<Element, Held>()

const rowSelector = ':scope > li[aria-posinset]'

/** The index a drawn row carries, or `null` for an element that is not a row. */
function indexOf(element: Element): number | null {
  const place = Number(element.getAttribute('aria-posinset'))
  return Number.isInteger(place) && place >= 1 ? place - 1 : null
}

const estimateOf = (held: Held): number =>
  held.heights.size === 0 ? FIRST_GUESS_PX : held.measuredSum / held.heights.size

function rebuild(held: Held): void {
  const count = held.keys.length
  const estimate = estimateOf(held)
  const offsets = new Float64Array(count + 1)
  for (let index = 0; index < count; index += 1) {
    offsets[index + 1] =
      (offsets[index] as number) + (held.heights.get(held.keys[index] as string) ?? estimate)
  }
  held.offsets = offsets
}

/** The index of the row that holds the offset `y` from the list's top, clamped to the rows. */
function rowAt(held: Held, y: number): number {
  const count = held.keys.length
  if (count === 0) return 0
  let low = 0
  let high = count - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if ((held.offsets[middle] as number) <= y) low = middle
    else high = middle - 1
  }
  return low
}

/** Where the list's top is in the region's scrolled content. */
function listTop(held: Held): number {
  return (
    held.list.getBoundingClientRect().top -
    held.port.getBoundingClientRect().top +
    held.port.scrollTop
  )
}

function setSize(map: Map<string, number>, held: Held, key: string, height: number): void {
  const was = map.get(key)
  if (was !== undefined) held.measuredSum -= was
  map.set(key, height)
  held.measuredSum += height
}

/** Writes each drawn row's place and the list's height. */
function place(held: Held): void {
  held.list.style.blockSize = `${held.offsets[held.keys.length] as number}px`
  for (const row of Array.from(held.list.querySelectorAll<HTMLElement>(rowSelector))) {
    const index = indexOf(row)
    if (index === null || index >= held.keys.length) continue
    const top = `${held.offsets[index] as number}px`
    if (row.style.insetBlockStart !== top) row.style.insetBlockStart = top
  }
}

/** The range for the region's scroll position now. */
function rangeNow(held: Held): VirtualRange {
  const count = held.keys.length
  const { port } = held
  const y = port.scrollTop - listTop(held)
  const first = rowAt(held, y + EDGE_SLACK_PX)
  const last = rowAt(held, y + port.clientHeight - EDGE_SLACK_PX)
  return {
    start: Math.max(0, first - VIRTUAL_OVERSCAN),
    end: Math.min(count, last + 1 + VIRTUAL_OVERSCAN),
    pinned: held.pinned !== null && held.pinned < count ? held.pinned : null,
    position: count === 0 ? 0 : first,
    overflowing: port.scrollHeight > port.clientHeight || port.scrollWidth > port.clientWidth,
  }
}

const same = (a: VirtualRange | null, b: VirtualRange): boolean =>
  a !== null &&
  a.start === b.start &&
  a.end === b.end &&
  a.pinned === b.pinned &&
  a.position === b.position &&
  a.overflowing === b.overflowing

/** Reports the range when it changed, and asks for more once the last row is drawn. */
function decide(held: Held): void {
  const range = rangeNow(held)
  if (!same(held.reported, range)) {
    held.reported = range
    held.report(range)
  }
  const count = held.keys.length
  if (held.more && count > 0 && range.end >= count && held.askedAt !== count) {
    held.askedAt = count
    held.onMore()
  }
}

/**
 * Runs a change that moves rows, keeping the first row in view where the
 * reader sees it: the scroll position moves by what the change moved that row.
 */
function anchored(held: Held, change: () => void): void {
  const top = listTop(held)
  const y = held.port.scrollTop - top
  const index = rowAt(held, y + EDGE_SLACK_PX)
  const key = held.keys[index]
  const inside = y - (held.offsets[index] ?? 0)
  change()
  rebuild(held)
  place(held)
  if (key === undefined || y <= 0) return
  const found = held.keys[index] === key ? index : held.keys.indexOf(key)
  const at = found === -1 ? Math.min(index, held.keys.length - 1) : found
  if (at < 0) return
  const next = top + (held.offsets[at] as number) + inside
  if (Math.abs(held.port.scrollTop - next) >= EDGE_SLACK_PX) held.port.scrollTop = next
}

/**
 * Windows the rows of `list`, a list element inside `port`, its scroll
 * container. `report` receives the range at once and again each time it
 * changes; the member renders `virtualRows(items, range)`, each row an `<li>`
 * that carries `aria-posinset`. The returned function stops the window.
 *
 * Without a region, without a list or without `ResizeObserver` (a server
 * render) it does nothing, and the member keeps the first rows it rendered.
 */
export function virtualWindow(
  port: HTMLElement | null | undefined,
  list: HTMLElement | null | undefined,
  options: VirtualWindowOptions,
  report: (range: VirtualRange) => void,
): () => void {
  if (!port || !list || typeof ResizeObserver === 'undefined') return () => {}

  const held: Held = {
    port,
    list,
    report,
    onMore: options.onMore,
    keys: options.items.map((item) => item.id),
    more: options.more,
    heights: new Map(),
    measuredSum: 0,
    offsets: new Float64Array(1),
    pinned: null,
    reported: null,
    askedAt: -1,
    width: port.clientWidth,
  }

  // The first rows were laid out in the list's flow. Their heights are the
  // first measurements, read before they are placed, so the windowed frame
  // draws them where the flow drew them.
  for (const row of Array.from(list.querySelectorAll<HTMLElement>(rowSelector))) {
    const index = indexOf(row)
    const key = index === null ? undefined : held.keys[index]
    if (key !== undefined) setSize(held.heights, held, key, row.getBoundingClientRect().height)
  }
  rebuild(held)
  list.setAttribute('data-windowed', '')
  place(held)

  /**
   * Takes rows' heights. When one differs from what the window holds, the rows
   * are placed again around the first row in view.
   */
  const take = (measured: ReadonlyArray<readonly [string, number]>, cleared: boolean) => {
    if (cleared || measured.some(([key, height]) => held.heights.get(key) !== height)) {
      anchored(held, () => {
        for (const [key, height] of measured) setSize(held.heights, held, key, height)
      })
    }
    decide(held)
  }

  const heightOf = (row: Element): readonly [string, number] | null => {
    const index = indexOf(row)
    const key = index === null ? undefined : held.keys[index]
    return key === undefined ? null : [key, row.getBoundingClientRect().height]
  }

  // A row that changes height after it is drawn (its width changed, or its
  // content did) is measured on the next frame. A change written inside the
  // observer's callback can resize the region, which the observer would report
  // again in the same frame, and a browser reports that loop as an error.
  let pending: number | null = null
  const later = new Set<Element>()
  let widened = false
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === port) {
        if (port.clientWidth !== held.width) widened = true
        else decide(held)
      } else later.add(entry.target)
    }
    if (pending !== null || (later.size === 0 && !widened)) return
    pending = requestAnimationFrame(() => {
      pending = null
      const cleared = widened && port.clientWidth !== held.width
      widened = false
      if (cleared) {
        // A new width wraps every row anew. The drawn rows are measured again
        // now, and the others count as the mean until they are drawn.
        held.width = port.clientWidth
        held.heights.clear()
        held.measuredSum = 0
        for (const row of Array.from(list.querySelectorAll(rowSelector))) later.add(row)
      }
      const rows = Array.from(later).filter((row) => row.parentElement === list)
      later.clear()
      take(
        rows.map(heightOf).filter((found) => found !== null),
        cleared,
      )
    })
  })
  observer.observe(port)

  const watch = (row: Element) => {
    if (row instanceof HTMLElement && indexOf(row) !== null) observer.observe(row)
  }
  for (const row of Array.from(list.querySelectorAll(rowSelector))) watch(row)

  // A row the member adds, or moves to another place in the list, is placed
  // and measured at once, after the member's update and before the browser
  // paints it, so it is first drawn where it belongs.
  // The element in a row that holds focus. A member's update may take its row
  // out of the list and put it back in another place (Solid replaces a row
  // that moves past new ones), which drops focus to the page; the window gives
  // it back before the browser paints.
  let focused: HTMLElement | null = null
  let unpin: ReturnType<typeof setTimeout> | null = null

  const mutations = new MutationObserver((records) => {
    let moved = false
    let lost = false
    const added: Element[] = []
    for (const record of records) {
      if (record.type === 'attributes') {
        moved ||= record.target.parentElement === list
        continue
      }
      if (record.target !== list) continue
      moved = true
      record.addedNodes.forEach((node) => {
        if (node instanceof Element && indexOf(node) !== null) {
          watch(node)
          added.push(node)
        }
      })
      record.removedNodes.forEach((node) => {
        if (node instanceof Element) observer.unobserve(node)
        if (focused !== null && node.contains(focused)) lost = true
      })
    }
    const active = document.activeElement
    if (lost && focused?.isConnected === true && (active === null || active === document.body)) {
      focused.focus({ preventScroll: true })
    }
    if (!moved) return
    place(held)
    take(
      added
        .filter((row) => row.parentElement === list)
        .map(heightOf)
        .filter((found) => found !== null),
      false,
    )
  })
  mutations.observe(list, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-posinset'],
  })

  const onScroll = () => decide(held)

  const rowOf = (target: EventTarget | null): number | null => {
    if (!(target instanceof Element) || !list.contains(target)) return null
    const row = target.closest('li[aria-posinset]')
    return row === null || row.parentElement !== list ? null : indexOf(row)
  }
  const onFocusIn = (event: FocusEvent) => {
    const index = rowOf(event.target)
    focused = index === null ? null : (event.target as HTMLElement)
    if (index === held.pinned) return
    held.pinned = index
    decide(held)
  }
  // Whether focus left the rows is decided after the member's update: a row
  // that is taken out and put back loses focus for that moment only.
  const onFocusOut = (event: FocusEvent) => {
    if (rowOf(event.relatedTarget) !== null) return
    if (unpin !== null) clearTimeout(unpin)
    unpin = setTimeout(() => {
      unpin = null
      if (rowOf(document.activeElement) !== null) return
      focused = null
      held.pinned = null
      decide(held)
    }, 0)
  }

  port.addEventListener('scroll', onScroll, { passive: true })
  list.addEventListener('focusin', onFocusIn)
  list.addEventListener('focusout', onFocusOut)
  windows.set(list, held)
  decide(held)

  return () => {
    port.removeEventListener('scroll', onScroll)
    list.removeEventListener('focusin', onFocusIn)
    list.removeEventListener('focusout', onFocusOut)
    if (pending !== null) cancelAnimationFrame(pending)
    if (unpin !== null) clearTimeout(unpin)
    observer.disconnect()
    mutations.disconnect()
    windows.delete(list)
  }
}

/**
 * Tells the window of `list` the member's items and whether it asks for more,
 * after they change. The first row in view stays where the reader sees it, by
 * its item's id, so rows added above it or removed above it move nothing in
 * view. A list with no window does nothing.
 */
export function updateVirtualWindow(
  list: HTMLElement | null | undefined,
  options: Pick<VirtualWindowOptions, 'items' | 'more'>,
): void {
  const held = list ? windows.get(list) : undefined
  if (held === undefined) return
  held.more = options.more
  const keys = options.items.map((item) => item.id)
  const changed = keys.length !== held.keys.length || keys.some((key, at) => key !== held.keys[at])
  if (changed) {
    anchored(held, () => {
      held.keys = keys
      // Heights are kept by id. An id no longer in the list keeps none.
      const kept = new Set(keys)
      for (const key of Array.from(held.heights.keys())) {
        if (!kept.has(key)) {
          held.measuredSum -= held.heights.get(key) as number
          held.heights.delete(key)
        }
      }
    })
  }
  decide(held)
}

/**
 * Scrolls `list`'s region so that the row at `index` is the first in view, as
 * far as the region scrolls. A list with no window does nothing.
 */
export function scrollToVirtualRow(list: HTMLElement | null | undefined, index: number): void {
  const held = list ? windows.get(list) : undefined
  if (held === undefined) return
  const at = Math.min(Math.max(0, index), Math.max(0, held.keys.length - 1))
  held.port.scrollTop = listTop(held) + (held.offsets[at] ?? 0)
}

/* What an agent reads and picks in a VirtualList ----------------------------- */

/**
 * The most rows a VirtualList lists for an agent at once. A row costs about a
 * hundred bytes of a snapshot's JSON, so a full window is about two kilobytes.
 * An agent moves the window with `read`, as a person scrolls.
 */
export const VIRTUAL_ROW_CAP = 20

/** One row an agent reads, as a `list` state lists it. */
export interface VirtualListRecord {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly meta?: string
}

/** One row an agent can pick, as a `choices` state lists it. */
export interface VirtualListChoice {
  readonly id: string
  readonly label: string
}

/** The fields of an item that an agent reads. */
interface ReadItem {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly meta?: string
  readonly href?: string
}

/** The indices of the rows an agent reads: at most the cap, from `position`, full at the end. */
function agentWindow(count: number, position: number): [number, number] {
  const start = Math.max(0, Math.min(position, count - VIRTUAL_ROW_CAP))
  return [start, Math.min(count, start + VIRTUAL_ROW_CAP)]
}

/** The rows an agent reads: the window from the first row in view, each by its fields. */
export function virtualListRecords(
  items: readonly ReadItem[],
  position: number,
): VirtualListRecord[] {
  const [start, end] = agentWindow(items.length, position)
  return items.slice(start, end).map((item) => ({
    id: item.id,
    title: item.title,
    ...(item.description === undefined ? {} : { description: item.description }),
    ...(item.meta === undefined ? {} : { meta: item.meta }),
  }))
}

/**
 * The rows of the window an agent can pick: each that navigates, and each
 * that is picked when the list takes `onSelect`. A row that is only read is
 * not a choice, as on a List.
 */
export function virtualListChoices(
  items: readonly ReadItem[],
  position: number,
  picks: boolean,
): VirtualListChoice[] {
  const [start, end] = agentWindow(items.length, position)
  return items
    .slice(start, end)
    .filter((item) => picks || item.href !== undefined)
    .map((item) => ({ id: item.id, label: item.title }))
}

/**
 * Moves the window to the row at `position`, as a person scrolls to it. Throws
 * for a number that is not the index of a row.
 */
export function readVirtualList(
  list: HTMLElement | null | undefined,
  count: number,
  position: number,
): void {
  if (!Number.isInteger(position) || position < 0 || position >= count) {
    throw new Error(
      count === 0
        ? 'The list has no rows to read.'
        : `The list's rows are 0 to ${count - 1}, and ${position} is not one of them.`,
    )
  }
  scrollToVirtualRow(list, position)
}

const frame = () => new Promise<void>((resolve) => setTimeout(resolve, 16))

/** A selector for every class a class attribute's value holds: `a b` is `.a.b`. */
const selectorOf = (classes: string): string =>
  classes
    .split(/\s+/)
    .filter((name) => name !== '')
    .map((name) => `.${CSS.escape(name)}`)
    .join('')

/**
 * Picks the row whose item has `id`, as a person's press on it does: the row
 * is scrolled into view, and once it is drawn its link or button, which
 * carries the class `press` (the recipe's, as the member reads it from its CSS
 * module), is pressed with its own click.
 */
export async function chooseVirtualRow(
  list: HTMLElement | null | undefined,
  items: readonly ReadItem[],
  id: string,
  press: string | undefined,
): Promise<void> {
  const index = items.findIndex((item) => item.id === id)
  if (index === -1) throw new Error(`No row has the id "${id}".`)
  const target = selectorOf(press ?? '')
  if (target === '') throw new Error('The list draws no control to press.')
  const find = () =>
    list?.querySelector<HTMLElement>(`:scope > li[aria-posinset="${index + 1}"] ${target}`) ?? null
  if (find() === null) scrollToVirtualRow(list, index)
  for (let waited = 0; find() === null && waited < 60; waited += 1) await frame()
  const element = find()
  if (element === null) throw new Error(`The row "${id}" was not drawn.`)
  agentPress(element)
}
