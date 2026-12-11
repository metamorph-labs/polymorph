'use client'

import { animateProperty } from '../motion/animate'
import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding, type Transition } from '../motion/patterns'

/**
 * How a touch swipe shows a List row's actions, for every renderer's List.Item
 * (`design/components/list.md`, Actions on a row). The member draws the row, its menu of
 * actions and a tray of buttons at each edge that has an enabled action; this takes the
 * gesture and draws where the row's content and its trays are.
 *
 * - **Only a finger or a pen swipes.** A press of another pointer is left to the browser, and
 *   the row's menu is that pointer's path to the actions.
 * - **The axis is decided in the first pixels.** A press that moves `SLOP` pixels, more across
 *   than down, becomes a swipe and captures the pointer; one that moves more down is the page's
 *   scroll and is let go. The recipe sets `touch-action: pan-y pinch-zoom` on the row, so the
 *   browser scrolls and zooms the page and hands the row only the sideways moves.
 * - **The content follows the finger** with no spring, as far as the tray of the edge it
 *   uncovers is wide and no further. An edge with no tray does not move.
 * - **Release decides.** Past half of the tray's width, or flicked toward it faster than
 *   `FLICK`, the tray settles open; any other release closes it. Nothing runs on a release: an
 *   action runs only from a press on its button, so a destructive one never runs from an
 *   inaccurate gesture.
 * - **An open tray closes** on a press on one of its buttons, after the button's own click;
 *   on a press outside the row; on Escape; on the page scrolling; and on focus moving outside
 *   the row. A press on the open row's content closes it and is not a press on the row: the
 *   click it ends with is cancelled before the row's link or button takes it.
 *
 * Every settle is `list.swipe`, a spring through the motion engine. At the `none` temperament
 * and under reduced motion the row is drawn at its place at once.
 *
 * The member's hooks, which the recipe and the conformance law read too:
 *
 * - each tray is a direct child of the row with `data-swipe-tray="leading"` or `"trailing"`,
 *   and holds the buttons of its edge;
 * - every other direct child of the row is its content, which slides.
 *
 * It writes `data-swipe="leading"` or `"trailing"` on the row while that edge's tray shows, and
 * `translate` on the content and the trays, and removes all of them once the tray has closed.
 */

/** An action as the row's tray and an agent read it: `ListItemAction`'s fields. */
export interface SwipeAction {
  readonly id: string
  readonly label: string
  readonly tone?: string
  readonly disabled?: boolean
  readonly onSelect?: () => void
}

/** A row's actions, read when they are needed, so a row that draws new props is read as it is. */
export interface SwipeActionsRow {
  /** The row's title, which an agent's id for each of its actions begins with. */
  readonly title: () => string
  readonly leading: () => readonly SwipeAction[] | undefined
  readonly trailing: () => readonly SwipeAction[] | undefined
}

/** The most actions a tray shows. The row's menu lists every action. */
export const SWIPE_TRAY_MOST = 3

/**
 * The actions a tray draws: the first `SWIPE_TRAY_MOST` enabled actions of its edge, in order.
 * A disabled action is in the row's menu only.
 */
export function swipeTrayActions<Action extends SwipeAction>(
  actions: readonly Action[] | undefined,
): Action[] {
  return (actions ?? []).filter((action) => action.disabled !== true).slice(0, SWIPE_TRAY_MOST)
}

/**
 * How far, in CSS pixels, a press moves before it is a swipe or the page's scroll. A finger's
 * press drifts by a few pixels, and a press that drifted would otherwise move the row.
 */
const SLOP = 8

/** The speed, in CSS pixels per millisecond, past which a release flicks a tray open or closed. */
const FLICK = 0.3

/** How far back, in milliseconds, a release reads the finger's speed from. */
const SPEED_WINDOW = 100

/**
 * How long, in milliseconds, after a swipe or a press that closed a tray, the click the press
 * ends with is cancelled. A touch's click follows its lift within this.
 */
const CLICK_WINDOW = 600

type Edge = 'leading' | 'trailing'

const TRAY = '[data-swipe-tray]'

/** Each row's actions, so an agent reads them from the list (`listActions`). */
const rows = new WeakMap<Element, SwipeActionsRow>()

/** The actions `attachSwipeActions` holds for a row, or `undefined` for a row with none. */
export function swipeActionsOf(row: Element): SwipeActionsRow | undefined {
  return rows.get(row)
}

interface Press {
  pointerId: number
  x: number
  y: number
  /** The row's offset when the press began, so a swipe on an open row moves it from there. */
  from: number
  /** Whether the press has become a swipe. */
  swiping: boolean
  /** The offsets the swipe drew, with the time of each, for the speed of a release. */
  samples: { at: number; offset: number }[]
}

/**
 * Takes the swipes on `row`, the member's `<li>`, and records its actions for an agent. Returns
 * the function that stops: it removes every listener, forgets the actions and draws the row
 * closed at once.
 *
 * Without a row, or where there is no document (a server render), it does nothing.
 */
export function attachSwipeActions(
  element: HTMLElement | null | undefined,
  actions: SwipeActionsRow,
): () => void {
  if (!element || typeof document === 'undefined') return () => {}
  // Bound once, so the functions below read it as an element.
  const row: HTMLElement = element
  const doc = row.ownerDocument
  rows.set(row, actions)

  /**
   * The row's offset in the writing direction, in CSS pixels: above zero the content has moved
   * toward the row's end and the leading tray shows, below zero toward its start and the
   * trailing tray shows.
   */
  let offset = 0
  /** Where the row last settled, or is settling: 0 closed, else a tray's width either way. */
  let rest = 0
  let press: Press | null = null
  /** Until when, on the event clock, a click on the row's content is cancelled. */
  let cancelClickUntil = 0
  let listening = false

  const rtl = () => getComputedStyle(row).direction === 'rtl'
  const trayOf = (edge: Edge): HTMLElement | null =>
    row.querySelector<HTMLElement>(`:scope > [data-swipe-tray="${edge}"]`)
  /** The tray's laid-out width; `translate` does not change it. Nothing for an edge with no tray. */
  const widthOf = (edge: Edge): number => {
    const tray = trayOf(edge)
    return tray !== null && tray.querySelector('button') !== null ? tray.offsetWidth : 0
  }
  const content = (): HTMLElement[] =>
    Array.from(row.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && !child.hasAttribute('data-swipe-tray'),
    )
  /** Which way on screen an edge's tray leaves the row: +1 to the right, -1 to the left. */
  const outward = (edge: Edge, mirrored: boolean): number =>
    (edge === 'trailing' ? 1 : -1) * (mirrored ? -1 : 1)
  const edgeOf = (at: number): Edge | null => (at > 0 ? 'leading' : at < 0 ? 'trailing' : null)

  const spring = (): Transition => {
    const motion = resolveBinding('list.swipe', readMotionEnvironment(row))
    return motion.kind === 'spring' ? motion.transition : { duration: 0 }
  }

  /**
   * Draws the row at `next`: its content moved by the offset and the shown edge's tray beside
   * it, the other tray out of sight. At zero the edge last shown stays shown, so its tray slides
   * away with the content. Resolves `true` when every part has arrived.
   */
  function draw(next: number, transition: Transition): Promise<boolean> {
    offset = next
    const mirrored = rtl()
    const was = row.getAttribute('data-swipe')
    const shown = edgeOf(next) ?? (was === 'leading' || was === 'trailing' ? was : null)
    if (shown !== null && shown !== was) row.setAttribute('data-swipe', shown)
    const moves: Promise<boolean>[] = content().map((part) =>
      animateProperty(part, 'translate', `${(mirrored ? -1 : 1) * next}px 0px`, transition),
    )
    for (const edge of ['leading', 'trailing'] as const) {
      const tray = trayOf(edge)
      if (tray === null) continue
      const revealed = edge === shown ? Math.abs(next) : 0
      // The edge not shown goes out of sight at once, so a swipe that crosses the row's place
      // never draws the other tray sliding.
      moves.push(
        animateProperty(
          tray,
          'translate',
          `${outward(edge, mirrored) * (tray.offsetWidth - revealed)}px 0px`,
          edge === shown ? transition : { duration: 0 },
        ),
      )
    }
    return Promise.all(moves).then((arrived) => arrived.every(Boolean))
  }

  /**
   * The offset the row is drawn at now, mid-spring included, read from its content, so a press
   * during a settle starts from where the row is on screen.
   */
  function onScreen(): number {
    const [first] = content()
    if (first === undefined) return offset
    const raw = getComputedStyle(first).translate
    const x = raw === '' || raw === 'none' ? 0 : Number.parseFloat(raw)
    return Number.isNaN(x) ? offset : (rtl() ? -1 : 1) * x
  }

  /** Takes the row's parts back to the document's own drawing, once it rests closed. */
  function clean() {
    row.removeAttribute('data-swipe')
    for (const part of content()) part.style.removeProperty('translate')
    for (const edge of ['leading', 'trailing'] as const)
      trayOf(edge)?.style.removeProperty('translate')
  }

  /** Springs the row to `target` and listens for what closes it while it rests open. */
  function settle(target: number) {
    rest = target
    if (target === 0) stopListening()
    else startListening()
    const settling = target
    void draw(target, spring()).then((arrived) => {
      if (arrived && settling === 0 && rest === 0 && press === null && offset === 0) clean()
    })
  }

  function close() {
    if (rest === 0 && offset === 0) return
    settle(0)
  }

  /** Cancels the click the current press ends with, if it lands on the row's content. */
  function cancelNextClick(at: number) {
    cancelClickUntil = at + CLICK_WINDOW
  }

  /* The pointer ------------------------------------------------------------ */

  function pointerdown(event: PointerEvent) {
    cancelClickUntil = 0
    if (!event.isPrimary) return
    const target = event.target instanceof Element ? event.target : null
    // A press on a tray's button is the button's own.
    if (target?.closest(TRAY)) return
    const touch = event.pointerType === 'touch' || event.pointerType === 'pen'
    if (!touch || event.button !== 0) {
      // A press of another pointer on an open row closes it and is not a press on the row.
      if (rest !== 0 || offset !== 0) {
        cancelNextClick(event.timeStamp)
        close()
      }
      return
    }
    press = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: onScreen(),
      swiping: false,
      samples: [],
    }
  }

  function pointermove(event: PointerEvent) {
    if (press === null || event.pointerId !== press.pointerId) return
    if (!press.swiping) {
      const across = Math.abs(event.clientX - press.x)
      const down = Math.abs(event.clientY - press.y)
      if (across < SLOP && down < SLOP) return
      if (down >= across) {
        // The page's scroll: the browser takes the press.
        press = null
        return
      }
      press.swiping = true
      // From here, so the content does not jump by the distance the press took to decide.
      press.x = event.clientX
      try {
        row.setPointerCapture(event.pointerId)
      } catch {
        /* an inactive pointer: nothing to capture */
      }
      stopListening()
    }
    const moved = (rtl() ? -1 : 1) * (event.clientX - press.x)
    const next = Math.max(-widthOf('trailing'), Math.min(widthOf('leading'), press.from + moved))
    press.samples.push({ at: event.timeStamp, offset: next })
    if (press.samples.length > 8) press.samples.shift()
    if (next !== offset) void draw(next, { duration: 0 })
  }

  /** The finger's speed at its release, in the offset's direction, in pixels per millisecond. */
  function speedOf(held: Press, at: number): number {
    const recent = held.samples.filter((sample) => at - sample.at <= SPEED_WINDOW)
    const first = recent[0]
    const last = recent[recent.length - 1]
    if (first === undefined || last === undefined || last.at === first.at) return 0
    return (last.offset - first.offset) / (last.at - first.at)
  }

  function pointerup(event: PointerEvent) {
    if (press === null || event.pointerId !== press.pointerId) return
    const held = press
    press = null
    if (row.hasPointerCapture(event.pointerId)) row.releasePointerCapture(event.pointerId)
    if (!held.swiping) {
      // A tap on an open row closes it, and is not a press on the row.
      if (held.from !== 0) {
        cancelNextClick(event.timeStamp)
        close()
      }
      return
    }
    cancelNextClick(event.timeStamp)
    const edge = edgeOf(offset)
    if (edge === null) {
      settle(0)
      return
    }
    const width = widthOf(edge)
    const toward = (edge === 'leading' ? 1 : -1) * speedOf(held, event.timeStamp)
    const opens =
      event.type !== 'pointercancel' &&
      (toward > FLICK || (toward >= -FLICK && Math.abs(offset) > width / 2))
    settle(opens ? (edge === 'leading' ? width : -width) : 0)
  }

  /** The click a swipe, or a press that closed the tray, ends with is not a press on the row. */
  function click(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest(TRAY)) {
      // The button's own handler runs; the tray closes behind it.
      close()
      return
    }
    if (event.timeStamp > cancelClickUntil) return
    cancelClickUntil = 0
    event.preventDefault()
    event.stopPropagation()
  }

  /** A press on a tray's button keeps focus where it was: the tray is hidden from the tree. */
  function mousedown(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest(TRAY)) event.preventDefault()
  }

  /** A key is never the end of a swipe, so its click (Enter on the row's link) is a press. */
  function keydown() {
    cancelClickUntil = 0
  }

  /* What closes an open tray ----------------------------------------------- */

  function outside(event: PointerEvent) {
    const target = event.target instanceof Node ? event.target : null
    if (target !== null && row.contains(target)) return
    close()
  }

  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape') close()
  }

  function scrolled(event: Event) {
    // A scroll inside the row (a description that scrolls) is not the page's.
    const target = event.target instanceof Node ? event.target : null
    if (target !== null && target !== doc && row.contains(target)) return
    close()
  }

  function focusin(event: FocusEvent) {
    const target = event.target instanceof Node ? event.target : null
    if (target !== null && !row.contains(target)) close()
  }

  function startListening() {
    if (listening) return
    listening = true
    doc.addEventListener('pointerdown', outside, true)
    doc.addEventListener('keydown', escape, true)
    doc.addEventListener('scroll', scrolled, true)
    doc.addEventListener('focusin', focusin, true)
  }

  function stopListening() {
    if (!listening) return
    listening = false
    doc.removeEventListener('pointerdown', outside, true)
    doc.removeEventListener('keydown', escape, true)
    doc.removeEventListener('scroll', scrolled, true)
    doc.removeEventListener('focusin', focusin, true)
  }

  row.addEventListener('pointerdown', pointerdown)
  row.addEventListener('pointermove', pointermove)
  row.addEventListener('pointerup', pointerup)
  row.addEventListener('pointercancel', pointerup)
  row.addEventListener('mousedown', mousedown)
  row.addEventListener('keydown', keydown, true)
  // In the capture phase, so a cancelled click reaches no handler inside the row.
  row.addEventListener('click', click, true)

  return () => {
    stopListening()
    row.removeEventListener('pointerdown', pointerdown)
    row.removeEventListener('pointermove', pointermove)
    row.removeEventListener('pointerup', pointerup)
    row.removeEventListener('pointercancel', pointerup)
    row.removeEventListener('mousedown', mousedown)
    row.removeEventListener('keydown', keydown, true)
    row.removeEventListener('click', click, true)
    if (rows.get(row) === actions) rows.delete(row)
    press = null
    offset = 0
    rest = 0
    for (const part of [...content(), trayOf('leading'), trayOf('trailing')]) {
      if (part !== null) void animateProperty(part, 'translate', '0px 0px', { duration: 0 })
    }
    clean()
  }
}
