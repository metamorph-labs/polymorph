'use client'

import { animateProperty } from '../motion/animate'
import type { Transition } from '../motion/patterns'
import { agentPress } from './agent'
import {
  blockScroller,
  capturePointer,
  edgeSpeed,
  MOST_PER_FRAME,
  reflowSpring,
  shownBand,
  slopOf,
} from './drag'

/**
 * How a Board's cards move within a column and between columns, for every renderer's Board
 * (`design/components/board.md`). The member draws the columns and their cards and holds where
 * each card is; this reads the document, takes the three ways a person moves a card and reports
 * what to draw. It is SortableList's convention (`sortable.ts`) over several lists, and shares
 * its tolerances, its scrolling and its spring (`drag.ts`).
 *
 * - **A drag.** A pointer pressed on a card's handle and moved past its slop (`slopOf`: four
 *   pixels for a mouse, eight for a finger or a pen) lifts the card. The card follows the pointer
 *   anywhere on the board, the cards of the column it is over make room, and the slot of that
 *   column shows where it will land. Over a column that takes no card it lands back where it
 *   started. Near an edge of the region that scrolls the board, on either axis, the region
 *   scrolls. Releasing the pointer drops it, and Escape puts it back wherever focus is.
 * - **The keys.** A press on the handle, which Space and Enter make on a `<button>`, lifts the
 *   card. ArrowUp and ArrowDown move it by one place, Home and End to the ends of its column,
 *   ArrowLeft and ArrowRight to the column before or after (by the reading direction) at the
 *   same place or that column's end, a second press drops it and Escape puts it back.
 * - **A press without a drag.** The same press lifts the card, and the member draws Move up, Move
 *   down, and the Buttons that move it to the column before and the column after. Each moves it
 *   once, which is the single-pointer path WCAG 2.5.7 asks for. A press on the handle again, or
 *   anywhere outside the held card, drops it, and so does focus leaving the board.
 *
 * A card that opens has a title that takes its press, which is never a drag. A pointer that
 * presses the title and moves past its slop before it lets go is not a press either: its click
 * is stopped before the card's own handlers, so a person who tries to move a card by its body
 * does not open it.
 *
 * A board that scrolls sideways cuts off what passes its edges on both axes, because a box that
 * scrolls on one axis clips on the other too. On such a board the dragged card is drawn inside
 * the board's box: it follows the pointer up to the board's edges and stops there, so it is
 * never cut off. A stacked board does not scroll, and the card follows the pointer past it.
 *
 * Nothing in the document moves while a card is held. The cards are drawn where they will land
 * with `translate`, so focus stays on the handle and the member draws nothing per step; the
 * column the card would land in is given room at its end. A drop reports the board once,
 * through `commit`, and only when a card changed place. When the member draws the new board,
 * each card starts where it was on screen and springs to its new place. A card that changed
 * column is a new element in most renderers, so the spring and the focus follow the card's id.
 *
 * Every move is `sortablelist.reflow`, the spring SortableList's rows move on. At the `none`
 * temperament and under reduced motion it is instant. The card under a pointer follows it
 * without a spring at every setting.
 *
 * The member's hooks, which the recipe and the conformance law read too:
 *
 * - `data-board-column` on each column, a direct child of the board, holds the column's id, and
 *   `data-disabled` on a column no card enters or leaves;
 * - `data-board-list` on the column's list, a direct child of the column, which its cards are
 *   measured in;
 * - `data-board-item` on each card, a direct child of its list, holds the card's id;
 * - `data-board-part="handle"` on the card's handle, a `<button>`, `disabled` for a card that
 *   cannot move;
 * - `data-board-part="title"` on the link or the button that opens a card, which a card that
 *   only reads does not have;
 * - `data-board-part="slot"` on each column's slot, a direct child of the column;
 * - `data-board-part="up"`, `"down"`, `"previous"` and `"next"` around the held card's Buttons.
 *
 * It writes `translate` and `data-settling` on the cards, `data-settling="held"` on the card it
 * drops, `data-receiving` on the column a card would land in from another column and the room
 * at the end of that column's list, and the slot's `translate`, `block-size` and `data-visible`
 * while a pointer drags.
 */

/** What the last step did to the held card, which the member's live region says. */
export type BoardPhase = 'lifted' | 'moved' | 'dropped' | 'cancelled'

/** What the member draws: the card a person holds and what was last said about it. */
export interface BoardStep {
  /** The card a person holds, or held last, by id; `null` before the first step. */
  id: string | null
  /** Whether a person holds the card now. */
  held: boolean
  /** Whether a pointer drags it, so the member draws no Move Buttons. */
  dragging: boolean
  /** The column the card is in, or would land in, by id; `null` before the first step. */
  column: string | null
  /** Where in that column the card is, or would land, counted from 1. */
  position: number
  /** How many cards that column has with the card in it. */
  count: number
  /** The nearest column before that one that takes cards, or `null` for none. */
  previous: string | null
  /** The nearest column after it that takes cards, or `null` for none. */
  next: string | null
  /** What the step did, or `null` before the first step. */
  phase: BoardPhase | null
}

/** The step a member starts from: nothing held, nothing said. */
export const BOARD_REST: BoardStep = {
  id: null,
  held: false,
  dragging: false,
  column: null,
  position: 0,
  count: 0,
  previous: null,
  next: null,
  phase: null,
}

/** Where each card is: each column's id with its cards' ids, in order. */
export type BoardValue = Record<string, string[]>

/** One move, as `onChange` reports it: the card, and its column and index before and after. */
export interface BoardMove {
  id: string
  from: { column: string; index: number }
  to: { column: string; index: number }
}

const COLUMN = 'data-board-column'
const LIST = 'data-board-list'
const ITEM = 'data-board-item'
const HANDLE = '[data-board-part="handle"]'
const SLOT = '[data-board-part="slot"]'
const UP = '[data-board-part="up"]'
const DOWN = '[data-board-part="down"]'
const PREVIOUS = '[data-board-part="previous"]'
const NEXT = '[data-board-part="next"]'
const TITLE = '[data-board-part="title"]'

const childrenWith = (parent: Element, attribute: string): HTMLElement[] =>
  Array.from(parent.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.hasAttribute(attribute),
  )

const idOf = (card: Element) => card.getAttribute(ITEM) ?? ''

/** The handle of a card that can move, or `null` for one that cannot. */
function movableHandle(card: Element): HTMLButtonElement | null {
  const handle = card.querySelector(HANDLE)
  return handle instanceof HTMLButtonElement && !handle.disabled ? handle : null
}

/** A column as the board draws it, measured unmoved when a card is lifted. */
interface Lane {
  id: string
  column: HTMLElement
  list: HTMLElement
  slot: HTMLElement | null
  /** Whether cards enter, leave and move in it. */
  open: boolean
  cards: HTMLElement[]
  /** Each card's offset in the list and its height, in the order of `cards`. */
  tops: number[]
  heights: number[]
  /** Where a first card's top is in the list, for a column with none. */
  start: number
  /** The gap between two cards. */
  gap: number
}

/** The columns in the order the board draws them, each with its list and cards. */
function lanesOf(board: HTMLElement): Lane[] {
  const lanes: Lane[] = []
  for (const column of childrenWith(board, COLUMN)) {
    const [list] = childrenWith(column, LIST)
    if (list === undefined) continue
    const slot = Array.from(column.children).find((child) => child.matches(SLOT))
    lanes.push({
      id: column.getAttribute(COLUMN) ?? '',
      column,
      list,
      slot: slot instanceof HTMLElement ? slot : null,
      open: !column.hasAttribute('data-disabled'),
      cards: childrenWith(list, ITEM),
      tops: [],
      heights: [],
      start: 0,
      gap: 0,
    })
  }
  return lanes
}

/** Measures a lane unmoved: an offset is laid out, and `translate` does not change it. */
function measure(lane: Lane): void {
  const style = getComputedStyle(lane.list)
  lane.tops = lane.cards.map((card) => card.offsetTop)
  lane.heights = lane.cards.map((card) => card.offsetHeight)
  lane.start = parseFloat(style.paddingBlockStart) || 0
  lane.gap = parseFloat(style.rowGap) || 0
}

/** Where each card's id is: every column's ids in order, read from the document. */
function valueOf(lanes: readonly Lane[]): BoardValue {
  return Object.fromEntries(lanes.map((lane) => [lane.id, lane.cards.map(idOf)]))
}

/** A place on the board: a lane, and an index among the cards it holds besides the held one. */
interface Place {
  lane: number
  index: number
}

/** A card held by a person, and the places the cards had when it was lifted. */
interface Hold {
  card: HTMLElement
  id: string
  lanes: Lane[]
  from: Place
  to: Place
  /** The held card's height, which the cards it passes make room by. */
  height: number
  /** How far each other card is drawn from its place. */
  aside: Map<HTMLElement, number>
  /** The lane given room at its end for a card from another lane, or `-1` for none. */
  room: number
  /** Whether the columns are stacked, one under another, rather than side by side. */
  stacked: boolean
  /** Whether the board cuts off what passes its edges, so a dragged card is drawn inside it. */
  clipped: boolean
  /** The drag, when a pointer holds the card. */
  pointer: {
    id: number
    /** Where the pointer is on the viewport. */
    x: number
    y: number
    /** How far right of the card's left edge and below its top the pointer took it. */
    gripX: number
    gripY: number
  } | null
}

interface Press {
  pointerId: number
  handle: HTMLButtonElement
  card: HTMLElement
  x: number
  y: number
  /** How far the pointer moves before the press is a drag (`slopOf`). */
  slop: number
}

/** Each board's controller, so an agent's move reaches it from the board alone. */
const controllers = new WeakMap<HTMLElement, (value: BoardValue, move: BoardMove) => void>()

/**
 * Takes the moves of the cards of `board`, the member's element whose children are its columns.
 * `report` receives each step to draw, and `commit` the new place of every card, with the move
 * that made it, when a drop changes it. Returns the function that stops: it removes every
 * listener and observer and puts a held card back without a report.
 *
 * Without a board, or where there is no document (a server render), it does nothing.
 */
export function attachBoard(
  board: HTMLElement | null | undefined,
  report: (step: BoardStep) => void,
  commit: (value: BoardValue, move: BoardMove) => void,
): () => void {
  if (!board || typeof document === 'undefined') return () => {}
  const doc = board.ownerDocument

  let hold: Hold | null = null
  let press: Press | null = null
  /** The click a drag ends with, which is not a press on the handle. */
  let dragged = false
  /** The press outside the held card that dropped it, which starts nothing else. */
  let spent: Event | null = null
  /** A pointer pressed on a card's title, its slop, and whether it has moved past it since. */
  let titled: { pointerId: number; x: number; y: number; slop: number; moved: boolean } | null =
    null
  /** Where each card was on screen when a commit left it, by id, until the member draws it. */
  let first: Map<string, { x: number; y: number }> | null = null
  /** The card whose handle had focus when a commit left it, which a redraw may take away. */
  let focused: string | null = null
  /** The card a commit dropped, which stays above the rest until it lands. */
  let dropped: string | null = null
  let frame = 0
  let scrolling = 0
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => replace())

  const spring = (): Transition => reflowSpring(board)

  /** Draws `card` moved by `x` and `y`, with a spring or at once. */
  const shift = (card: HTMLElement, x: number, y: number, transition: Transition) => {
    void animateProperty(card, 'translate', `${x}px ${y}px`, transition)
  }

  /** The indexes of a lane's cards other than the held one. */
  const othersOf = (held: Hold, lane: number): number[] =>
    held.lanes[lane]?.cards.flatMap((_, index) =>
      lane === held.from.lane && index === held.from.index ? [] : [index],
    ) ?? []

  /** A card's top in its list once the held card has left its lane, before any room is made. */
  const closed = (held: Hold, lane: number, index: number) => {
    const { tops, gap } = held.lanes[lane] as Lane
    const top = tops[index] as number
    return lane === held.from.lane && index > held.from.index ? top - held.height - gap : top
  }

  /** Where the held card's top lands in the list of `place`'s lane. */
  const landing = (held: Hold, place: Place) => {
    const lane = held.lanes[place.lane] as Lane
    const others = othersOf(held, place.lane)
    const at = others[place.index]
    if (at !== undefined) return closed(held, place.lane, at)
    const last = others[others.length - 1]
    if (last === undefined) return lane.start
    return closed(held, place.lane, last) + (lane.heights[last] as number) + lane.gap
  }

  /** Where the held card is laid out on the viewport, unmoved. */
  const laidOut = (held: Hold) => {
    const lane = held.lanes[held.from.lane] as Lane
    const box = lane.list.getBoundingClientRect()
    return {
      x: box.left + held.card.offsetLeft,
      y: box.top + (lane.tops[held.from.index] as number),
    }
  }

  /** The room a lane is given for the held card: its height, and a gap after a card. */
  const roomIn = (held: Hold, lane: Lane) =>
    `${lane.cards.length > 0 ? held.height + lane.gap : held.height}px`

  /**
   * What the held card's own lane gives back while the card is in another lane of stacked
   * columns: the room the card and its gap take, which the cards after it have closed. The lane's
   * list ends that much sooner, so the columns below it move up as far as the lane with room
   * moves them down, and the page under the board stays where it is. Side by side, the columns
   * are as tall as the tallest, so the lane keeps its end and the board keeps its height.
   */
  const givenBack = (held: Hold, lane: Lane) =>
    `${-(lane.cards.length > 1 ? held.height + lane.gap : held.height)}px`

  /** Writes the room and what the card's own lane gives back, at the held card's height. */
  const writeRoom = (held: Hold) => {
    const lane = held.lanes[held.room]
    const own = held.lanes[held.from.lane]
    if (lane === undefined || own === undefined) return
    lane.list.style.setProperty('padding-block-end', roomIn(held, lane))
    if (held.stacked) own.list.style.setProperty('margin-block-end', givenBack(held, own))
  }

  /** Takes the room back from the lane that has it, and gives the card's own lane its end. */
  const clearRoom = (held: Hold) => {
    const lane = held.lanes[held.room]
    if (lane !== undefined) {
      lane.list.style.removeProperty('padding-block-end')
      lane.column.removeAttribute('data-receiving')
    }
    held.lanes[held.from.lane]?.list.style.removeProperty('margin-block-end')
    held.room = -1
  }

  /** Gives the lane the card would land in from another lane room at its end, and no other. */
  const makeRoom = (held: Hold) => {
    const want = held.to.lane === held.from.lane ? -1 : held.to.lane
    if (want === held.room) return
    clearRoom(held)
    const lane = held.lanes[want]
    if (lane === undefined) return
    held.room = want
    writeRoom(held)
    lane.column.setAttribute('data-receiving', '')
  }

  /** Draws every card where the held card's place puts it. */
  const place = (animate: boolean) => {
    if (hold === null) return
    const held = hold
    makeRoom(held)
    const transition = animate ? spring() : { duration: 0 }
    const { from, to, height } = held
    held.lanes.forEach((lane, at) => {
      lane.cards.forEach((card, index) => {
        if (card === held.card) return
        const after = at === from.lane && index > from.index
        const among = after ? index - 1 : index
        const aside =
          (after ? -(height + lane.gap) : 0) +
          (at === to.lane && among >= to.index ? height + lane.gap : 0)
        if ((held.aside.get(card) ?? 0) === aside) return
        held.aside.set(card, aside)
        shift(card, 0, aside, transition)
      })
    })
    if (held.pointer === null) {
      const target = held.lanes[to.lane] as Lane
      const box = target.list.getBoundingClientRect()
      const home = laidOut(held)
      shift(
        held.card,
        box.left + held.card.offsetLeft - home.x,
        box.top + landing(held, to) - home.y,
        transition,
      )
    }
    held.lanes.forEach((lane, at) => {
      const slot = lane.slot
      if (slot === null) return
      if (held.pointer === null || at !== to.lane) {
        slot.removeAttribute('data-visible')
        return
      }
      slot.style.blockSize = `${height}px`
      const top = `0px ${landing(held, to) + lane.list.offsetTop + lane.list.clientTop}px`
      if (slot.hasAttribute('data-visible'))
        void animateProperty(slot, 'translate', top, transition)
      else {
        void animateProperty(slot, 'translate', top, { duration: 0 })
        slot.setAttribute('data-visible', '')
      }
    })
  }

  /** The nearest lane before (`by` −1) or after (`by` 1) `lane` that takes cards. */
  const openLane = (held: Hold, lane: number, by: -1 | 1): number => {
    for (let at = lane + by; at >= 0 && at < held.lanes.length; at += by) {
      if (held.lanes[at]?.open === true) return at
    }
    return -1
  }

  const step = (phase: BoardPhase, isHeld: boolean) => {
    if (hold === null) return
    const held = hold
    const at = isHeld || phase === 'dropped' ? held.to : held.from
    const previous = held.lanes[openLane(held, at.lane, -1)]
    const next = held.lanes[openLane(held, at.lane, 1)]
    report({
      id: held.id,
      held: isHeld,
      dragging: isHeld && held.pointer !== null,
      column: held.lanes[at.lane]?.id ?? null,
      position: at.index + 1,
      count: othersOf(held, at.lane).length + 1,
      previous: previous?.id ?? null,
      next: next?.id ?? null,
      phase,
    })
  }

  /** The held card's size changed (its Buttons arrived): measure again and redraw. */
  function replace() {
    if (hold === null) return
    hold.lanes.forEach(measure)
    hold.height = hold.card.offsetHeight
    hold.aside.clear()
    writeRoom(hold)
    place(true)
    drag()
  }

  function lift(card: HTMLElement, pointer: Hold['pointer']) {
    const lanes = lanesOf(board as HTMLElement)
    const lane = lanes.findIndex((entry) => entry.cards.includes(card))
    if (lane < 0) return
    lanes.forEach(measure)
    const index = (lanes[lane] as Lane).cards.indexOf(card)
    const tops = lanes.map((entry) => entry.column.getBoundingClientRect().top)
    const overflow = getComputedStyle(board as HTMLElement)
    hold = {
      card,
      id: idOf(card),
      lanes,
      from: { lane, index },
      to: { lane, index },
      height: card.offsetHeight,
      aside: new Map(),
      room: -1,
      stacked: tops.some((top) => Math.abs(top - (tops[0] as number)) > 1),
      clipped: overflow.overflowX !== 'visible' || overflow.overflowY !== 'visible',
      pointer,
    }
    sized?.observe(card)
    doc.addEventListener('pointerdown', outside, true)
    doc.defaultView?.addEventListener('keydown', escaped, true)
    if (pointer !== null) doc.addEventListener('scroll', follow, true)
    step('lifted', true)
  }

  /** Moves the held card to `to`, and brings that place into view. */
  function moveTo(to: Place) {
    if (hold === null) return
    const count = othersOf(hold, to.lane).length
    const next = { lane: to.lane, index: Math.max(0, Math.min(count, to.index)) }
    if (next.lane === hold.to.lane && next.index === hold.to.index) return
    hold.to = next
    place(true)
    if (hold.pointer === null) reveal(hold)
    step('moved', true)
  }

  /** Moves the held card to the column before (`by` −1) or after (`by` 1), at the same place. */
  function moveAcross(by: -1 | 1) {
    if (hold === null) return
    const lane = openLane(hold, hold.to.lane, by)
    if (lane < 0) return
    moveTo({ lane, index: hold.to.index })
  }

  /** Scrolls the board and the region around it so the held card's landing place shows, at once. */
  function reveal(held: Hold) {
    const lane = held.lanes[held.to.lane] as Lane
    const box = board as HTMLElement
    const outer = box.getBoundingClientRect()
    const column = lane.column.getBoundingClientRect()
    if (column.left < outer.left) box.scrollLeft -= outer.left - column.left
    else if (column.right > outer.right)
      box.scrollLeft += Math.min(column.right - outer.right, column.left - outer.left)
    const scroller = blockScroller(box)
    const band = shownBand(scroller)
    const top = lane.list.getBoundingClientRect().top + landing(held, held.to)
    const bottom = top + held.height
    if (top < band.top) scroller.scrollTop -= band.top - top
    else if (bottom > band.bottom) scroller.scrollTop += bottom - band.bottom
  }

  /**
   * Lets go of the held card: every listener and every mark the hold added goes, and the press a
   * drag began with, so a hold that ends before the pointer lifts is not lifted again by its next
   * move.
   */
  function release() {
    if (hold === null) return
    const held = hold
    sized?.unobserve(held.card)
    doc.removeEventListener('pointerdown', outside, true)
    doc.defaultView?.removeEventListener('keydown', escaped, true)
    doc.removeEventListener('scroll', follow, true)
    if (held.pointer !== null) letGo()
    cancelAnimationFrame(scrolling)
    scrolling = 0
    clearRoom(held)
    for (const lane of held.lanes) lane.slot?.removeAttribute('data-visible')
  }

  /** Where every card is on screen now, by id, before the document changes under it. */
  const onScreen = () => {
    const where = new Map<string, { x: number; y: number }>()
    for (const lane of lanesOf(board as HTMLElement)) {
      for (const card of lane.cards) {
        const box = card.getBoundingClientRect()
        where.set(idOf(card), { x: box.left, y: box.top })
      }
    }
    return where
  }

  /**
   * Springs every card from where `from` says it was on screen to where it is laid out now, lets
   * the dropped card stay above the rest until it lands, and gives focus back to the card that
   * had it when the redraw took its element away.
   */
  function settle(from: Map<string, { x: number; y: number }>) {
    const cards = lanesOf(board as HTMLElement).flatMap((lane) => lane.cards)
    // Laid out unmoved first, for every card, so one layout serves the reads below.
    for (const card of cards) void animateProperty(card, 'translate', '0px 0px', { duration: 0 })
    const transition = spring()
    for (const card of cards) {
      const was = from.get(idOf(card))
      const box = card.getBoundingClientRect()
      const x = was === undefined ? 0 : was.x - box.left
      const y = was === undefined ? 0 : was.y - box.top
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) {
        card.style.removeProperty('translate')
        card.removeAttribute('data-settling')
        continue
      }
      card.setAttribute('data-settling', idOf(card) === dropped ? 'held' : '')
      void animateProperty(card, 'translate', '0px 0px', transition, `${x}px ${y}px`).then(
        (landed) => {
          if (!landed) return
          card.style.removeProperty('translate')
          card.removeAttribute('data-settling')
        },
      )
    }
    dropped = null
    if (focused !== null && (doc.activeElement === null || doc.activeElement === doc.body)) {
      const card = cards.find((entry) => idOf(entry) === focused)
      const handle = card?.querySelector(HANDLE)
      if (handle instanceof HTMLElement) handle.focus({ preventScroll: true })
    }
    focused = null
  }

  /** The new place of every card once the held card is at `to`. */
  function moved(held: Hold): BoardValue {
    const value = valueOf(held.lanes)
    const source = value[(held.lanes[held.from.lane] as Lane).id] as string[]
    source.splice(held.from.index, 1)
    const target = value[(held.lanes[held.to.lane] as Lane).id] as string[]
    target.splice(held.to.index, 0, held.id)
    return value
  }

  /** Ends the hold at the place it reached: the board changes when the place does. */
  function drop() {
    if (hold === null) return
    const held = hold
    const where = onScreen()
    release()
    step('dropped', false)
    hold = null
    const same = held.to.lane === held.from.lane && held.to.index === held.from.index
    finish(
      held,
      where,
      same
        ? null
        : {
            value: moved(held),
            move: {
              id: held.id,
              from: { column: (held.lanes[held.from.lane] as Lane).id, index: held.from.index },
              to: { column: (held.lanes[held.to.lane] as Lane).id, index: held.to.index },
            },
          },
    )
  }

  /** Ends the hold where it started. */
  function cancel() {
    if (hold === null) return
    const held = hold
    const where = onScreen()
    release()
    held.to = held.from
    step('cancelled', false)
    hold = null
    finish(held, where, null)
  }

  /**
   * Hands the new board to the member and springs the cards to where it draws them. A member
   * that draws the new board changes the lists' children, which `redrawn` hears; one that keeps
   * the board it had leaves them, and the next frame springs the cards back to their places.
   */
  function finish(
    held: Hold,
    where: Map<string, { x: number; y: number }>,
    change: { value: BoardValue; move: BoardMove } | null,
  ) {
    const active = doc.activeElement
    focused =
      active instanceof HTMLElement && held.card.contains(active) && active.matches(HANDLE)
        ? held.id
        : null
    dropped = held.id
    if (change === null) {
      settle(where)
      return
    }
    first = where
    commit(change.value, change.move)
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (first === null) return
      const from = first
      first = null
      settle(from)
    })
  }

  /**
   * Puts the held card back where it started, says so, and commits nothing: the board changed
   * under it, so the places it measured are gone.
   */
  function putBack() {
    if (hold === null) return
    const held = hold
    const where = onScreen()
    release()
    held.to = held.from
    step('cancelled', false)
    hold = null
    dropped = null
    focused = null
    settle(where)
  }

  /** The member drew the board again: a move springs from where the cards were. */
  const redrawn = (records: MutationRecord[]) => {
    const lists = records.some(
      (record) =>
        record.target === board ||
        (record.target instanceof Element && record.target.hasAttribute(LIST)),
    )
    if (!lists) return
    if (hold !== null) {
      putBack()
      return
    }
    if (first === null) return
    const from = first
    first = null
    cancelAnimationFrame(frame)
    settle(from)
  }
  const children = typeof MutationObserver === 'undefined' ? null : new MutationObserver(redrawn)
  children?.observe(board, { childList: true, subtree: true })

  /* The pointer ------------------------------------------------------------ */

  /** The lane nearest the pointer, inside or beside its column. */
  function laneAt(held: Hold, x: number, y: number): number {
    let best = -1
    let distance = Infinity
    held.lanes.forEach((lane, at) => {
      const box = lane.column.getBoundingClientRect()
      const dx = Math.max(box.left - x, 0, x - box.right)
      const dy = Math.max(box.top - y, 0, y - box.bottom)
      const away = Math.hypot(dx, dy)
      if (away < distance) {
        distance = away
        best = at
      }
    })
    return best
  }

  /**
   * Moves the others aside for where the pointer has the dragged card, and draws the card under
   * the pointer. The card is drawn last, because the room the move gives a lane can move the
   * card's own column.
   */
  function drag() {
    if (hold === null) return
    const held = hold
    const { pointer, height } = held
    if (pointer === null) return
    const { left, top } = drawnAt(held, pointer.x - pointer.gripX, pointer.y - pointer.gripY)
    const over = laneAt(held, pointer.x, pointer.y)
    let to: Place = held.from
    const lane = held.lanes[over]
    if (lane !== undefined && lane.open) {
      const middle = top + height / 2 - lane.list.getBoundingClientRect().top
      let index = 0
      for (const at of othersOf(held, over)) {
        if ((lane.tops[at] as number) + (lane.heights[at] as number) / 2 < middle) index += 1
      }
      to = { lane: over, index }
    }
    if (to.lane !== held.to.lane || to.index !== held.to.index) {
      held.to = to
      place(true)
      step('moved', true)
    }
    const home = laidOut(held)
    shift(held.card, left - home.x, top - home.y, { duration: 0 })
  }

  /**
   * Where the dragged card is drawn for a pointer that puts its top left corner at `left` and
   * `top`: there, or on a board that cuts off what passes its edges, the nearest place inside
   * the board's box.
   */
  function drawnAt(held: Hold, left: number, top: number) {
    if (!held.clipped) return { left, top }
    const box = board as HTMLElement
    const outer = box.getBoundingClientRect()
    const x = outer.left + box.clientLeft
    const y = outer.top + box.clientTop
    return {
      left: Math.max(x, Math.min(x + box.clientWidth - held.card.offsetWidth, left)),
      top: Math.max(y, Math.min(y + box.clientHeight - held.height, top)),
    }
  }

  /** Scrolls the board and the region around it while the pointer is near an edge. */
  function edgeScroll() {
    scrolling = 0
    if (hold === null || hold.pointer === null) return
    const box = board as HTMLElement
    const { x, y } = hold.pointer
    const scroller = blockScroller(box)
    const band = shownBand(scroller)
    const sideways = box.scrollWidth > box.clientWidth
    const outer = box.getBoundingClientRect()
    const width = doc.defaultView?.innerWidth ?? outer.right
    const across = sideways
      ? edgeSpeed(x, Math.max(0, outer.left), Math.min(width, outer.right))
      : 0
    const down = edgeSpeed(y, band.top, band.bottom)
    if (across === 0 && down === 0) return
    const before = [box.scrollLeft, scroller.scrollTop]
    if (across !== 0) box.scrollLeft += across * MOST_PER_FRAME
    if (down !== 0) scroller.scrollTop += down * MOST_PER_FRAME
    if (box.scrollLeft === before[0] && scroller.scrollTop === before[1]) return
    drag()
    scrolling = requestAnimationFrame(edgeScroll)
  }

  /** A scroll of anything around the board while a pointer drags: the pointer is over another place. */
  function follow() {
    drag()
  }

  function pointerdown(event: PointerEvent) {
    dragged = false
    const pressed = event.target instanceof Element ? event.target.closest(TITLE) : null
    titled =
      pressed !== null && board?.contains(pressed) === true
        ? {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            slop: slopOf(event.pointerType),
            moved: false,
          }
        : null
    if (spent === event) return
    if (hold !== null || !event.isPrimary || event.button !== 0) return
    const target = event.target instanceof Element ? event.target : null
    const handle = target?.closest(HANDLE)
    const card = handle?.closest(`[${ITEM}]`)
    if (!(handle instanceof HTMLButtonElement) || !(card instanceof HTMLElement)) return
    if (!board?.contains(card) || movableHandle(card) !== handle) return
    press = {
      pointerId: event.pointerId,
      handle,
      card,
      x: event.clientX,
      y: event.clientY,
      slop: slopOf(event.pointerType),
    }
    capturePointer(handle, event.pointerId)
  }

  function pointermove(event: PointerEvent) {
    if (titled !== null && event.pointerId === titled.pointerId && !titled.moved) {
      titled.moved = Math.hypot(event.clientX - titled.x, event.clientY - titled.y) >= titled.slop
    }
    if (press === null || event.pointerId !== press.pointerId) return
    if (hold === null) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < press.slop) return
      const box = press.card.getBoundingClientRect()
      lift(press.card, {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        gripX: press.x - box.left,
        gripY: press.y - box.top,
      })
      dragged = hold !== null
    }
    if (hold === null || hold.pointer === null) return
    event.preventDefault()
    hold.pointer.x = event.clientX
    hold.pointer.y = event.clientY
    drag()
    if (scrolling === 0) scrolling = requestAnimationFrame(edgeScroll)
  }

  function pointerup(event: PointerEvent) {
    if (press === null || event.pointerId !== press.pointerId) return
    letGo()
    if (hold === null || hold.pointer === null) return
    if (event.type === 'pointercancel') cancel()
    else drop()
  }

  /**
   * Forgets the press on a handle and gives its pointer back. The click a drag ends with stays
   * the drag's, so a pointer that lets go on the handle after a hold ended lifts nothing.
   */
  function letGo() {
    if (press === null) return
    const { handle, pointerId } = press
    press = null
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
  }

  /** A press on the held card's handle or its Buttons is the card's; any other press drops it. */
  function outside(event: PointerEvent) {
    if (hold === null || hold.pointer !== null) return
    const target = event.target instanceof Node ? event.target : null
    const own = [HANDLE, UP, DOWN, PREVIOUS, NEXT].map((part) => hold?.card.querySelector(part))
    if (target !== null && own.some((part) => part?.contains(target))) return
    spent = event
    drop()
  }

  /* Presses and keys --------------------------------------------------------- */

  /**
   * The click a moved press on a card's title ends with, stopped before it reaches the title, so
   * neither the card's handlers nor the browser's navigation take it. A click from a key or from
   * assistive technology carries no pointer, so it always reaches the title.
   */
  function titleClick(event: MouseEvent) {
    const moved = titled?.moved === true
    titled = null
    if (!moved || event.detail === 0) return
    const target = event.target instanceof Element ? event.target.closest(TITLE) : null
    if (target === null || !board?.contains(target)) return
    event.preventDefault()
    event.stopPropagation()
  }

  function click(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (target === null) return
    const handle = target.closest(HANDLE)
    if (handle !== null && board?.contains(handle)) {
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
      const card = handle.closest(`[${ITEM}]`)
      if (card instanceof HTMLElement && movableHandle(card) === handle) lift(card, null)
      return
    }
    if (hold === null || hold.pointer !== null) return
    const held = hold
    const part = (selector: string) => {
      const found = target.closest(selector)
      return found !== null && held.card.contains(found) ? found : null
    }
    const up = part(UP)
    const down = part(DOWN)
    const previous = part(PREVIOUS)
    const next = part(NEXT)
    if (up !== null) nudge(up, () => held.to.index <= 1, { ...held.to, index: held.to.index - 1 })
    else if (down !== null)
      nudge(down, () => held.to.index >= othersOf(held, held.to.lane).length - 1, {
        ...held.to,
        index: held.to.index + 1,
      })
    else if (previous !== null) across(previous, -1)
    else if (next !== null) across(next, 1)
  }

  /**
   * Moves the held card once from one of its Buttons. The Button that reaches an end is disabled
   * by the member, and a disabled Button cannot keep focus, so focus goes to the handle first.
   */
  function nudge(button: Element, last: () => boolean, to: Place) {
    if (hold === null) return
    if (last() && button.contains(doc.activeElement)) movableHandle(hold.card)?.focus()
    moveTo(to)
  }

  function across(button: Element, by: -1 | 1) {
    if (hold === null) return
    const lane = openLane(hold, hold.to.lane, by)
    if (lane < 0) return
    if (openLane(hold, lane, by) < 0 && button.contains(doc.activeElement)) {
      movableHandle(hold.card)?.focus()
    }
    moveAcross(by)
  }

  /**
   * Escape puts the held card back. It is heard on the window before the page's own listeners,
   * so a dialog around the board does not also close on it. A drag hears it wherever focus is,
   * because a mouse press does not focus a button in Safari. A card held by a press or the keys
   * hears it from the board, where focus is, or from nowhere, where Safari leaves focus after a
   * press; Escape in a field elsewhere on the page is that field's.
   */
  function escaped(event: KeyboardEvent) {
    if (hold === null || event.key !== 'Escape') return
    const target = event.target instanceof Node ? event.target : null
    const ours =
      target === null ||
      target === doc.body ||
      target === doc.documentElement ||
      (board as HTMLElement).contains(target)
    if (hold.pointer === null && !ours) return
    event.preventDefault()
    cancel()
  }

  function keydown(event: KeyboardEvent) {
    if (hold === null || hold.pointer !== null) return
    const target = event.target instanceof Node ? event.target : null
    if (target === null || !hold.card.contains(target)) return
    const { lane, index } = hold.to
    const rtl = getComputedStyle(board as HTMLElement).direction === 'rtl'
    const sideways =
      event.key === 'ArrowLeft' ? (rtl ? 1 : -1) : event.key === 'ArrowRight' ? (rtl ? -1 : 1) : 0
    if (sideways !== 0) {
      event.preventDefault()
      moveAcross(sideways)
      return
    }
    const to =
      event.key === 'ArrowUp'
        ? index - 1
        : event.key === 'ArrowDown'
          ? index + 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? othersOf(hold, lane).length
              : null
    if (to === null) return
    event.preventDefault()
    moveTo({ lane, index: to })
  }

  /** Focus leaving the board drops the held card, so a card is never left held out of sight. */
  function focusout(event: FocusEvent) {
    if (hold === null || hold.pointer !== null) return
    const next = event.relatedTarget
    if (next instanceof Node && !(board as HTMLElement).contains(next)) drop()
  }

  board.addEventListener('pointerdown', pointerdown)
  board.addEventListener('pointermove', pointermove)
  board.addEventListener('pointerup', pointerup)
  board.addEventListener('pointercancel', pointerup)
  board.addEventListener('click', click)
  board.addEventListener('click', titleClick, true)
  board.addEventListener('keydown', keydown)
  board.addEventListener('focusout', focusout)

  /* An agent ------------------------------------------------------------------ */

  controllers.set(board, (value, move) => {
    putBack()
    first = onScreen()
    focused = null
    dropped = null
    commit(value, move)
    // A member that keeps the board it had draws nothing, and the places are stale by the next
    // frame.
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      first = null
    })
  })

  return () => {
    if (hold !== null) {
      const held = hold
      release()
      for (const card of held.lanes.flatMap((lane) => lane.cards))
        void animateProperty(card, 'translate', '0px 0px', { duration: 0 })
      hold = null
    }
    letGo()
    cancelAnimationFrame(frame)
    controllers.delete(board)
    children?.disconnect()
    sized?.disconnect()
    board.removeEventListener('pointerdown', pointerdown)
    board.removeEventListener('pointermove', pointermove)
    board.removeEventListener('pointerup', pointerup)
    board.removeEventListener('pointercancel', pointerup)
    board.removeEventListener('click', click)
    board.removeEventListener('click', titleClick, true)
    board.removeEventListener('keydown', keydown)
    board.removeEventListener('focusout', focusout)
  }
}

/**
 * An agent's move. The first id names the card to move; the second names where it goes: a card,
 * whose place it takes as a drag that drops it on that card does, or a column, whose end it goes
 * to. It throws on anything else, with why, and the bridge reports the step as failed. A card
 * already where it is asked to go changes nothing. The board reaches the member through the
 * same `commit` a person's drop does, and the cards spring to their places.
 */
export function moveBoardCard(board: HTMLElement | null | undefined, ids: readonly string[]): void {
  if (!board) throw new Error('The board is not drawn.')
  const run = controllers.get(board)
  if (run === undefined) throw new Error('The board takes no moves yet.')
  const [card, target] = ids
  if (ids.length !== 2 || card === undefined || target === undefined || card === target) {
    throw new Error(
      'Give two ids: the card to move, and the card whose place it takes or a column.',
    )
  }
  const lanes = lanesOf(board)
  const from = lanes.findIndex((lane) => lane.cards.some((entry) => idOf(entry) === card))
  if (from < 0) throw new Error(`"${card}" names no card of the board.`)
  const source = lanes[from] as Lane
  const fromIndex = source.cards.findIndex((entry) => idOf(entry) === card)
  if (!source.open || movableHandle(source.cards[fromIndex] as HTMLElement) === null) {
    throw new Error(`"${card}" cannot be moved.`)
  }
  const value = valueOf(lanes)
  const onto = lanes.findIndex((lane) => lane.cards.some((entry) => idOf(entry) === target))
  const column = onto >= 0 ? onto : lanes.findIndex((lane) => lane.id === target)
  if (column < 0) throw new Error(`"${target}" names no card and no column of the board.`)
  const lane = lanes[column] as Lane
  if (!lane.open) throw new Error(`"${lane.id}" takes no cards.`)
  const ordered = value[source.id] as string[]
  ordered.splice(fromIndex, 1)
  const into = value[lane.id] as string[]
  const index = onto >= 0 ? lane.cards.findIndex((entry) => idOf(entry) === target) : into.length
  if (onto >= 0 && movableHandle(lane.cards[index] as HTMLElement) === null) {
    throw new Error(`"${target}" cannot be moved, so its place is not taken.`)
  }
  if (column === from && index === fromIndex) return
  into.splice(index, 0, card)
  run(value, {
    id: card,
    from: { column: source.id, index: fromIndex },
    to: { column: lane.id, index },
  })
}

/**
 * An agent's press on a card that opens: the card's link or button, pressed with its own
 * `click()`, so the card's `onSelect` runs and the application's router or the browser takes a
 * link, as they take a person's press. It throws for an id that names no card, or a card that only
 * reads, with why, and the bridge reports the step as failed.
 */
export function chooseBoardCard(board: HTMLElement | null | undefined, id: string): void {
  if (!board) throw new Error('The board is not drawn.')
  const card = Array.from(board.querySelectorAll(`[${ITEM}]`)).find((entry) => idOf(entry) === id)
  if (card === undefined) throw new Error(`"${id}" names no card of the board.`)
  const title = card.querySelector(TITLE)
  if (!(title instanceof HTMLAnchorElement) && !(title instanceof HTMLButtonElement)) {
    throw new Error(`"${id}" is a card that only reads, so it does not open.`)
  }
  agentPress(title)
}

/**
 * The columns with their items where `value` puts them, for every renderer's Board. Each column's
 * ids in `value` are read in order: an id no item has, or one already placed, is passed over,
 * and so is a column id no column has. An item `value` does not place stays in the column whose
 * `items` hold it, after the placed ones, in the order of its items. Without `value`, every item
 * is where its column's `items` put it.
 */
export function boardPlacement<Column extends { id: string; items: readonly { id: string }[] }>(
  columns: readonly Column[],
  value: Readonly<Record<string, readonly string[]>> | null | undefined,
): { column: Column; items: Column['items'][number][] }[] {
  type Item = Column['items'][number]
  const byId = new Map<string, Item>()
  for (const column of columns) {
    for (const item of column.items) if (!byId.has(item.id)) byId.set(item.id, item)
  }
  const placed = new Set<string>()
  const drawn = columns.map((column) => {
    const items: Item[] = []
    const named = value !== null && value !== undefined && Object.hasOwn(value, column.id)
    for (const id of named ? (value[column.id] ?? []) : []) {
      const item = byId.get(id)
      if (item === undefined || placed.has(id)) continue
      placed.add(id)
      items.push(item)
    }
    return { column, items }
  })
  for (const entry of drawn) {
    for (const item of entry.column.items) {
      if (placed.has(item.id)) continue
      placed.add(item.id)
      entry.items.push(item)
    }
  }
  return drawn
}
