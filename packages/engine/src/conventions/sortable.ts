'use client'

import { animateProperty } from '../motion/animate'
import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding, type Transition } from '../motion/patterns'

/**
 * How a SortableList's rows are put in order, for every renderer's SortableList
 * (`design/components/sortable-list.md`). The member draws the rows and holds the order; this
 * reads the document, takes the three ways a person moves a row and reports what to draw.
 *
 * - **A drag.** A pointer pressed on a row's handle and moved more than `SLOP` lifts the row.
 *   The row follows the pointer, the rows it passes move aside, and releasing the pointer drops
 *   it. The handle captures the pointer, so the drag follows it outside the list, and the
 *   recipe sets `touch-action: none` on the handle, so a finger on it moves the row and not the
 *   page. Near the top or the bottom edge of the region that scrolls the list, the region
 *   scrolls.
 * - **The keys.** A press on the handle, which Space and Enter make on a `<button>`, lifts the
 *   row. ArrowUp and ArrowDown move it by one place, Home and End to the ends, a second press
 *   drops it and Escape puts it back.
 * - **A press without a drag.** The same press lifts the row, and the member draws a Move up and
 *   a Move down Button on the held row. A press on one moves the row by one place, which is the
 *   single-pointer path WCAG 2.5.7 asks for. A press on the handle again, or anywhere outside
 *   the held row, drops it, and so does focus leaving the list.
 *
 * Nothing in the document moves while a row is held. The rows are drawn where they will land
 * with `translate`, so focus stays on the handle and the member draws nothing per step. A drop
 * reports the new order once, through `commit`, and only when it differs. When the member
 * draws the new order, each row starts where it was on screen and springs to its new place,
 * so nothing jumps. A caller that keeps the order it had sees the rows spring back.
 *
 * Every move is `sortablelist.reflow`, a spring through the motion engine. At the `none`
 * temperament and under reduced motion it is instant, and the rows jump to their places. The
 * row under a pointer follows the pointer without a spring at every setting, because a row
 * that lags behind the hand is not a motion choice.
 *
 * The member's hooks, which the recipe and the conformance law read too:
 *
 * - `data-sortable-item` on each row, a direct child of the list, holds the row's id;
 * - `data-sortable-list-part="handle"` on the row's handle, a `<button>`, `disabled` for a row
 *   that cannot move and in a disabled list;
 * - `data-sortable-list-part="up"` and `"down"` around the held row's two Buttons.
 *
 * It writes `translate` and `data-settling` on the rows, `data-settling="held"` on the row it
 * drops, and the slot's `translate`, `block-size` and `data-visible` while a pointer drags.
 */

/** What the last step did to the held row, which the member's live region says. */
export type SortablePhase = 'lifted' | 'moved' | 'dropped' | 'cancelled'

/** What the member draws: the row a person holds and what was last said about it. */
export interface SortableStep {
  /** The row a person holds, or held last, by id; `null` before the first step. */
  id: string | null
  /** Whether a person holds the row now. */
  held: boolean
  /** Whether a pointer drags it, so the member draws no Move up and Move down. */
  dragging: boolean
  /** Where the row is, or would land, counted from 1. */
  position: number
  /** How many rows the list has. */
  count: number
  /** What the step did, or `null` before the first step. */
  phase: SortablePhase | null
}

/** The step a member starts from: nothing held, nothing said. */
export const SORTABLE_REST: SortableStep = {
  id: null,
  held: false,
  dragging: false,
  position: 0,
  count: 0,
  phase: null,
}

/**
 * How far, in CSS pixels, a pointer moves before a press becomes a drag. A hand's press drifts by
 * a pixel or two, and a press that drifted would otherwise drag the row instead of lifting it.
 * The same tolerance as AppShell's rail handle.
 */
const SLOP = 4

/**
 * The band, in CSS pixels, at the top and the bottom of the scrolling region in which a drag
 * scrolls it, and the most it scrolls in one frame, which it reaches at the region's edge. They
 * are tolerances of the hand, not design measures, and no theme tunes them.
 */
const EDGE = 48
const MOST_PER_FRAME = 16

const HANDLE = '[data-sortable-list-part="handle"]'
const UP = '[data-sortable-list-part="up"]'
const DOWN = '[data-sortable-list-part="down"]'

/** The rows, in the order the document draws them. */
function rowsOf(list: HTMLElement): HTMLElement[] {
  return Array.from(list.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.hasAttribute('data-sortable-item'),
  )
}

const idOf = (row: Element) => row.getAttribute('data-sortable-item') ?? ''

/** The handle of a row that can move, or `null` for a row that cannot. */
function movableHandle(row: Element): HTMLButtonElement | null {
  const handle = row.querySelector(HANDLE)
  return handle instanceof HTMLButtonElement && !handle.disabled ? handle : null
}

/** The nearest box that scrolls the list on the block axis, or the document's. */
function scrollerOf(list: HTMLElement): HTMLElement {
  for (let box = list.parentElement; box !== null; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY
    if ((overflow === 'auto' || overflow === 'scroll') && box.scrollHeight > box.clientHeight) {
      return box
    }
  }
  return (list.ownerDocument.scrollingElement as HTMLElement | null) ?? list.ownerDocument.body
}

/** The part of the viewport the scroller shows, on the block axis. */
function shownBand(scroller: HTMLElement): { top: number; bottom: number } {
  const view = scroller.ownerDocument.defaultView
  const height = view?.innerHeight ?? 0
  if (scroller === scroller.ownerDocument.scrollingElement) return { top: 0, bottom: height }
  const box = scroller.getBoundingClientRect()
  return { top: Math.max(0, box.top), bottom: Math.min(height, box.bottom) }
}

/** A row held by a person, and the places the rows had when it was lifted. */
interface Hold {
  row: HTMLElement
  id: string
  rows: HTMLElement[]
  /** Each row's offset in the list and its height, unmoved, in the order of `rows`. */
  tops: number[]
  heights: number[]
  from: number
  to: number
  /** How far each row other than the held one is drawn from its place, by index. */
  aside: Map<number, number>
  /** The drag, when a pointer holds the row. */
  pointer: {
    id: number
    /** Where the pointer is on the viewport's block axis. */
    y: number
    /** How far below the row's top the pointer took it. */
    grip: number
  } | null
}

interface Press {
  pointerId: number
  handle: HTMLButtonElement
  row: HTMLElement
  x: number
  y: number
}

/** Each list's controller, so an agent's move reaches it from the list alone. */
const controllers = new WeakMap<HTMLElement, (order: readonly string[]) => void>()

/**
 * Takes the moves of the rows of `list`, the member's `<ul>`. `report` receives each step to
 * draw, and `commit` the new order of every row's id when a drop changes it. `slot` is the mark
 * drawn where a dragged row will land, or nothing. Returns the function that stops: it removes
 * every listener and observer and puts a held row back without a report.
 *
 * Without a list, or where there is no document (a server render), it does nothing.
 */
export function attachSortable(
  list: HTMLElement | null | undefined,
  slot: HTMLElement | null | undefined,
  report: (step: SortableStep) => void,
  commit: (order: string[]) => void,
): () => void {
  if (!list || typeof document === 'undefined') return () => {}
  const doc = list.ownerDocument

  let hold: Hold | null = null
  let press: Press | null = null
  /** The click a drag ends with, which is not a press on the handle. */
  let dragged = false
  /** The press outside the held row that dropped it, which starts nothing else. */
  let spent: Event | null = null
  /** Where each row was on screen when a commit left it, until the member draws the order. */
  let first: Map<HTMLElement, number> | null = null
  /** The element that had focus when a commit left it, which a redraw may take it from. */
  let focused: HTMLElement | null = null
  let frame = 0
  let scrolling = 0
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => replace())

  const spring = (): Transition => {
    const motion = resolveBinding('sortablelist.reflow', readMotionEnvironment(list))
    return motion.kind === 'spring' ? motion.transition : { duration: 0 }
  }

  /** Draws `row` moved by `y`, with a spring or at once. */
  const shift = (row: HTMLElement, y: number, transition: Transition) => {
    void animateProperty(row, 'translate', `0px ${y}px`, transition)
  }

  /** Where the held row's top lands, in the list, for its place `to`. */
  const landing = (held: Hold, to: number) => {
    const { tops, heights, from } = held
    if (to <= from) return tops[to] as number
    return (tops[to] as number) + (heights[to] as number) - (heights[from] as number)
  }

  /** Draws every row where the held row's place puts it. */
  const place = (animate: boolean) => {
    if (hold === null) return
    const transition = animate ? spring() : { duration: 0 }
    const { rows, tops, from, to } = hold
    const height = hold.heights[from] as number
    const held = hold
    rows.forEach((row, index) => {
      if (index === from) {
        // A dragged row follows the pointer; `drag` draws it.
        if (held.pointer === null)
          shift(row, landing(held, to) - (tops[from] as number), transition)
        return
      }
      const aside =
        to < from && index >= to && index < from
          ? height
          : to > from && index > from && index <= to
            ? -height
            : 0
      if ((held.aside.get(index) ?? 0) === aside) return
      held.aside.set(index, aside)
      shift(row, aside, transition)
    })
    if (slot && hold.pointer !== null) {
      slot.style.blockSize = `${height}px`
      const top = `0px ${landing(hold, to) + list.offsetTop + list.clientTop}px`
      if (slot.hasAttribute('data-visible'))
        void animateProperty(slot, 'translate', top, transition)
      else {
        void animateProperty(slot, 'translate', top, { duration: 0 })
        slot.setAttribute('data-visible', '')
      }
    }
  }

  const step = (phase: SortablePhase, held: boolean) => {
    if (hold === null) return
    report({
      id: hold.id,
      held,
      dragging: held && hold.pointer !== null,
      position: hold.to + 1,
      count: hold.rows.length,
      phase,
    })
  }

  /** Measures the rows unmoved: an offset is laid out, and `translate` does not change it. */
  const measure = (rows: HTMLElement[]) => ({
    tops: rows.map((row) => row.offsetTop),
    heights: rows.map((row) => row.offsetHeight),
  })

  /** The held row's size changed (its Buttons arrived): measure again and redraw. */
  function replace() {
    if (hold === null) return
    Object.assign(hold, measure(hold.rows))
    hold.aside.clear()
    place(true)
  }

  function lift(row: HTMLElement, pointer: Hold['pointer']) {
    const rows = rowsOf(list as HTMLElement)
    const from = rows.indexOf(row)
    if (from < 0) return
    hold = { row, id: idOf(row), rows, ...measure(rows), from, to: from, aside: new Map(), pointer }
    sized?.observe(row)
    doc.addEventListener('pointerdown', outside, true)
    if (pointer !== null) doc.addEventListener('scroll', follow, true)
    step('lifted', true)
  }

  /** Moves the held row to place `to`, and brings that place into view. */
  function moveTo(to: number) {
    if (hold === null) return
    const next = Math.max(0, Math.min(hold.rows.length - 1, to))
    if (next === hold.to) return
    hold.to = next
    place(true)
    if (hold.pointer === null) reveal(hold)
    step('moved', true)
  }

  /** Scrolls the region so the held row's landing place shows, at once. */
  function reveal(held: Hold) {
    const box = list as HTMLElement
    const scroller = scrollerOf(box)
    const band = shownBand(scroller)
    const top = box.getBoundingClientRect().top + box.clientTop + landing(held, held.to)
    const bottom = top + (held.heights[held.from] as number)
    if (top < band.top) scroller.scrollTop -= band.top - top
    else if (bottom > band.bottom) scroller.scrollTop += bottom - band.bottom
  }

  /** Lets go of the held row: every listener the hold added goes. */
  function release() {
    if (hold === null) return
    sized?.unobserve(hold.row)
    doc.removeEventListener('pointerdown', outside, true)
    doc.removeEventListener('scroll', follow, true)
    cancelAnimationFrame(scrolling)
    scrolling = 0
    slot?.removeAttribute('data-visible')
  }

  /** Where every row is on screen now, before the document changes under it. */
  const onScreen = () =>
    new Map(rowsOf(list as HTMLElement).map((row) => [row, row.getBoundingClientRect().top]))

  /**
   * Springs every row from where `from` says it was on screen to where it is laid out now,
   * and lets the dropped row stay above the rest until it lands.
   */
  function settle(from: Map<HTMLElement, number>, dropped: HTMLElement | null) {
    const rows = rowsOf(list as HTMLElement)
    // Laid out unmoved first, for every row, so one layout serves the reads below.
    for (const row of rows) void animateProperty(row, 'translate', '0px 0px', { duration: 0 })
    const transition = spring()
    for (const row of rows) {
      const was = from.get(row)
      const delta = was === undefined ? 0 : was - row.getBoundingClientRect().top
      if (Math.abs(delta) < 0.5) {
        row.style.removeProperty('translate')
        row.removeAttribute('data-settling')
        continue
      }
      row.setAttribute('data-settling', row === dropped ? 'held' : '')
      void animateProperty(row, 'translate', '0px 0px', transition, `0px ${delta}px`).then(
        (landed) => {
          if (!landed) return
          row.style.removeProperty('translate')
          row.removeAttribute('data-settling')
        },
      )
    }
    if (
      focused !== null &&
      focused.isConnected &&
      doc.activeElement !== focused &&
      (doc.activeElement === null || doc.activeElement === doc.body)
    ) {
      focused.focus({ preventScroll: true })
    }
  }

  /** Ends the hold at the place it reached: the order changes when the place does. */
  function drop() {
    if (hold === null) return
    const held = hold
    release()
    const order = held.rows.map(idOf)
    const [id] = order.splice(held.from, 1)
    order.splice(held.to, 0, id as string)
    step('dropped', false)
    hold = null
    finish(held, held.to === held.from ? null : order)
  }

  /** Ends the hold where it started. */
  function cancel() {
    if (hold === null) return
    const held = hold
    release()
    held.to = held.from
    step('cancelled', false)
    hold = null
    finish(held, null)
  }

  /**
   * Hands the new order to the member and springs the rows to where it draws them. A member that
   * draws the new order changes the list's children, which `redrawn` hears; one that keeps the
   * order it had leaves them, and the next frame springs the rows back to their places.
   */
  function finish(held: Hold, order: string[] | null) {
    const where = onScreen()
    const active = doc.activeElement
    focused =
      active instanceof HTMLElement && (list as HTMLElement).contains(active) ? active : null
    if (order === null) {
      settle(where, held.row)
      return
    }
    first = where
    commit(order)
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (first === null) return
      const from = first
      first = null
      settle(from, held.row)
    })
  }

  /** The member drew the list again: a reorder springs from where the rows were. */
  const redrawn = () => {
    if (hold !== null) {
      // The rows changed under a held row, so the places it measured are gone.
      const held = hold
      release()
      held.to = held.from
      step('cancelled', false)
      hold = null
      settle(onScreen(), null)
      return
    }
    if (first === null) return
    const from = first
    first = null
    cancelAnimationFrame(frame)
    settle(from, null)
  }
  const children = typeof MutationObserver === 'undefined' ? null : new MutationObserver(redrawn)
  children?.observe(list, { childList: true })

  /* The pointer ------------------------------------------------------------ */

  /** Draws the dragged row under the pointer and moves the others aside. */
  function drag() {
    if (hold === null || hold.pointer === null) return
    const { tops, heights, from, rows } = hold
    const height = heights[from] as number
    const top = (list as HTMLElement).getBoundingClientRect().top
    const last = rows.length - 1
    const lowest = (tops[last] as number) + (heights[last] as number) - height
    const want = Math.max(
      tops[0] as number,
      Math.min(lowest, hold.pointer.y - top - hold.pointer.grip),
    )
    shift(hold.row, want - (tops[from] as number), { duration: 0 })
    const middle = want + height / 2
    let to = 0
    rows.forEach((_, index) => {
      if (index !== from && (tops[index] as number) + (heights[index] as number) / 2 < middle)
        to += 1
    })
    if (to !== hold.to) {
      hold.to = to
      place(true)
      step('moved', true)
    }
  }

  /** Scrolls the region while the pointer is near its edge, one frame at a time. */
  function edgeScroll() {
    scrolling = 0
    if (hold === null || hold.pointer === null) return
    const scroller = scrollerOf(list as HTMLElement)
    const band = shownBand(scroller)
    const y = hold.pointer.y
    const speed =
      y < band.top + EDGE
        ? -Math.min(1, (band.top + EDGE - y) / EDGE)
        : y > band.bottom - EDGE
          ? Math.min(1, (y - (band.bottom - EDGE)) / EDGE)
          : 0
    if (speed === 0) return
    const before = scroller.scrollTop
    scroller.scrollTop += speed * MOST_PER_FRAME
    if (scroller.scrollTop === before) return
    drag()
    scrolling = requestAnimationFrame(edgeScroll)
  }

  /** A scroll of anything around the list while a pointer drags: the pointer is over another place. */
  function follow() {
    drag()
  }

  function pointerdown(event: PointerEvent) {
    dragged = false
    if (spent === event) return
    if (hold !== null || !event.isPrimary || event.button !== 0) return
    const target = event.target instanceof Element ? event.target : null
    const handle = target?.closest(HANDLE)
    const row = handle?.closest('[data-sortable-item]')
    if (!(handle instanceof HTMLButtonElement) || !(row instanceof HTMLElement)) return
    if (row.parentElement !== list || movableHandle(row) !== handle) return
    press = { pointerId: event.pointerId, handle, row, x: event.clientX, y: event.clientY }
    // A pointer that lifted before this ran cannot be captured; the press goes on either way.
    try {
      handle.setPointerCapture(event.pointerId)
    } catch {
      /* an inactive pointer: nothing to capture */
    }
  }

  function pointermove(event: PointerEvent) {
    if (press === null || event.pointerId !== press.pointerId) return
    if (hold === null) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < SLOP) return
      const grip = press.y - press.row.getBoundingClientRect().top
      lift(press.row, { id: event.pointerId, y: event.clientY, grip })
      dragged = true
    }
    if (hold === null || hold.pointer === null) return
    event.preventDefault()
    hold.pointer.y = event.clientY
    drag()
    if (scrolling === 0) scrolling = requestAnimationFrame(edgeScroll)
  }

  function pointerup(event: PointerEvent) {
    if (press === null || event.pointerId !== press.pointerId) return
    const { handle } = press
    press = null
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    if (hold === null || hold.pointer === null) return
    if (event.type === 'pointercancel') cancel()
    else drop()
  }

  /** A press on the held row's handle or its Buttons is the row's; any other press drops it. */
  function outside(event: PointerEvent) {
    if (hold === null || hold.pointer !== null) return
    const target = event.target instanceof Node ? event.target : null
    const own = [
      hold.row.querySelector(HANDLE),
      hold.row.querySelector(UP),
      hold.row.querySelector(DOWN),
    ]
    if (target !== null && own.some((part) => part?.contains(target))) return
    spent = event
    drop()
  }

  /* Presses and keys --------------------------------------------------------- */

  function click(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (target === null) return
    const handle = target.closest(HANDLE)
    if (handle !== null && list?.contains(handle)) {
      // The click a drag ends with is the drag's, not a press. A click from a key or from
      // assistive technology carries no pointer, so it is always a press.
      if (dragged && event.detail !== 0) {
        dragged = false
        return
      }
      if (hold !== null) {
        drop()
        return
      }
      const row = handle.closest('[data-sortable-item]')
      if (
        row instanceof HTMLElement &&
        row.parentElement === list &&
        movableHandle(row) === handle
      ) {
        lift(row, null)
      }
      return
    }
    if (hold === null || hold.pointer !== null) return
    const up = target.closest(UP)
    const down = target.closest(DOWN)
    if (up !== null && hold.row.contains(up)) nudge(-1, up)
    else if (down !== null && hold.row.contains(down)) nudge(1, down)
  }

  /**
   * Moves the held row by one place from its Button. The Button that reaches an end is disabled
   * by the member, and a disabled Button cannot keep focus, so focus goes to the handle first.
   */
  function nudge(by: number, button: Element) {
    if (hold === null) return
    const to = hold.to + by
    const end = by < 0 ? to <= 0 : to >= hold.rows.length - 1
    if (end && button.contains(doc.activeElement)) movableHandle(hold.row)?.focus()
    moveTo(to)
  }

  function keydown(event: KeyboardEvent) {
    if (hold === null) return
    if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
      return
    }
    if (hold.pointer !== null) return
    const target = event.target instanceof Node ? event.target : null
    if (target === null || !hold.row.contains(target)) return
    const last = hold.rows.length - 1
    const to =
      event.key === 'ArrowUp'
        ? hold.to - 1
        : event.key === 'ArrowDown'
          ? hold.to + 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (to === null) return
    event.preventDefault()
    moveTo(to)
  }

  /** Focus leaving the list drops the held row, so a row is never left held out of sight. */
  function focusout(event: FocusEvent) {
    if (hold === null || hold.pointer !== null) return
    const next = event.relatedTarget
    if (next instanceof Node && !(list as HTMLElement).contains(next)) drop()
  }

  list.addEventListener('pointerdown', pointerdown)
  list.addEventListener('pointermove', pointermove)
  list.addEventListener('pointerup', pointerup)
  list.addEventListener('pointercancel', pointerup)
  list.addEventListener('click', click)
  list.addEventListener('keydown', keydown)
  list.addEventListener('focusout', focusout)

  /* An agent ------------------------------------------------------------------ */

  controllers.set(list, (order) => {
    if (hold !== null) {
      const held = hold
      release()
      hold = null
      held.to = held.from
      step('cancelled', false)
      settle(onScreen(), null)
    }
    first = onScreen()
    focused = null
    commit([...order])
    // A member that keeps the order it had draws nothing, and the places are stale by the next
    // frame.
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      first = null
    })
  })

  return () => {
    if (hold !== null) {
      release()
      for (const row of hold.rows)
        void animateProperty(row, 'translate', '0px 0px', { duration: 0 })
      hold = null
    }
    cancelAnimationFrame(frame)
    controllers.delete(list)
    children?.disconnect()
    sized?.disconnect()
    list.removeEventListener('pointerdown', pointerdown)
    list.removeEventListener('pointermove', pointermove)
    list.removeEventListener('pointerup', pointerup)
    list.removeEventListener('pointercancel', pointerup)
    list.removeEventListener('click', click)
    list.removeEventListener('keydown', keydown)
    list.removeEventListener('focusout', focusout)
  }
}

/**
 * An agent's move: the first id's row takes the place the second id's row holds, as a drag that
 * drops it on that row does, and the rows between move one place toward where it was. It throws
 * on anything else, with why, and the bridge reports the step as failed. The order reaches the
 * member through the same `commit` a person's drop does, and the rows spring to their places.
 */
export function moveSortableRow(
  list: HTMLElement | null | undefined,
  ids: readonly string[],
): void {
  if (!list) throw new Error('The list is not drawn.')
  const run = controllers.get(list)
  if (run === undefined) throw new Error('The list takes no moves yet.')
  const [moved, onto] = ids
  if (ids.length !== 2 || moved === undefined || onto === undefined || moved === onto) {
    throw new Error('Give two ids: the item to move, and the item whose place it takes.')
  }
  const order = rowsOf(list).map(idOf)
  const from = order.indexOf(moved)
  const to = order.indexOf(onto)
  if (from < 0 || to < 0) throw new Error('Both ids must name items of the list.')
  order.splice(from, 1)
  order.splice(to, 0, moved)
  run(order)
}

/**
 * The items in the order `order` gives by id, for every renderer's SortableList. An id the order
 * names that no item has is passed over, and an item the order does not name follows the named
 * ones, in the order of `items`, so a list the application adds to keeps its new rows.
 */
export function sortableOrder<Item extends { id: string }>(
  items: readonly Item[],
  order: readonly string[] | null | undefined,
): Item[] {
  if (order === null || order === undefined) return [...items]
  const byId = new Map(items.map((item) => [item.id, item]))
  const placed = new Set<string>()
  const sorted: Item[] = []
  for (const id of order) {
    const item = byId.get(id)
    if (item === undefined || placed.has(id)) continue
    placed.add(id)
    sorted.push(item)
  }
  for (const item of items) if (!placed.has(item.id)) sorted.push(item)
  return sorted
}
