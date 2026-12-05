/**
 * How a resizable AppShell's rail moves, for every renderer's AppShell
 * (`design/archetypes/app-shell.md`, The rail's handle). The shell draws the handle on the rail's
 * end edge and holds the width the reader gave the rail; these read the document and turn a key
 * or a pointer into the next width.
 *
 * A width is the rail's width as drawn, in CSS pixels. Its bounds are the recipe's: the least an
 * open rail is drawn at and the most, which the recipe draws two boxes as wide as, because the
 * shell's tokens belong to its stylesheet and no script names them. A folded rail is drawn at its
 * folded width, which is below the least, and a key or a drag that widens it opens it at the least
 * or more.
 *
 * The keys are SplitPane's: ArrowRight and ArrowLeft move by two hundredths of the frame, PageUp
 * and PageDown by a tenth, and Home and End go to the least and the most. The arrows follow the
 * writing direction, so the arrow toward the rail's end widens it. A drag follows the pointer from
 * where it went down, so the edge stays under it. A press that moves less than `SLOP` is not a
 * drag: its click folds or opens the rail.
 */

/** The classes the recipe gives the boxes that measure the rail's bounds. */
export interface RailBounds {
  /** A box as wide as the least an open rail is drawn at. */
  readonly least: string | undefined
  /** A box as wide as the most. */
  readonly most: string | undefined
}

/** The rail's width as drawn, the bounds an open rail moves within, and the frame's width. */
export interface RailSpan {
  readonly width: number
  readonly least: number
  readonly most: number
  /** Whether the rail is folded: the frame carries `data-collapsed`. */
  readonly folded: boolean
  /** The frame's width, of which a key's step is a share. */
  readonly region: number
}

/** Arrow steps, and page steps, as shares of the frame: SplitPane's. */
const STEP = 0.02
const PAGE_STEP = 0.1

/**
 * How far, in CSS pixels, a pointer moves before a press becomes a drag. A hand's press drifts by
 * a pixel or two, and a press that drifted would otherwise resize the rail instead of folding it.
 */
const SLOP = 4

/** The width of a box the recipe sizes, drawn in the frame out of sight and taken away again. */
function measure(frame: Element, className: string | undefined): number {
  const probe = frame.ownerDocument.createElement('div')
  probe.className = className ?? ''
  frame.append(probe)
  const length = probe.getBoundingClientRect().width
  probe.remove()
  return length
}

/** The rail: the frame's navigation, its own child. */
const railOf = (frame: Element) => frame.querySelector(':scope > nav')

/**
 * The rail's width and bounds, read from the document, or nothing when the frame draws no rail.
 * The most is never below the least, so a frame too narrow for both gives the least.
 */
export function railSpan(frame: Element | null | undefined, bounds: RailBounds): RailSpan | null {
  if (frame === null || frame === undefined) return null
  const rail = railOf(frame)
  if (rail === null) return null
  const least = Math.round(measure(frame, bounds.least))
  return {
    width: Math.round(rail.getBoundingClientRect().width),
    least,
    most: Math.max(least, Math.round(measure(frame, bounds.most))),
    folded: frame.hasAttribute('data-collapsed'),
    region: frame.getBoundingClientRect().width,
  }
}

/**
 * Writes the handle's value and bounds on it, from the rail as drawn: `aria-valuenow`,
 * `aria-valuemin` and `aria-valuemax`, in pixels. A folded rail's value is its folded width, which
 * is also its least, because nothing narrows it further. It writes only a value that differs.
 */
export function markRailHandle(
  frame: Element | null | undefined,
  handle: Element | null | undefined,
  bounds: RailBounds,
): void {
  if (handle === null || handle === undefined) return
  const span = railSpan(frame, bounds)
  if (span === null) return
  // While the rail folds or opens it is drawn between its two widths, so the bounds take it in.
  const min = span.folded ? span.width : Math.min(span.least, span.width)
  const max = Math.max(span.most, span.width)
  for (const [name, value] of [
    ['aria-valuenow', span.width],
    ['aria-valuemin', min],
    ['aria-valuemax', max],
  ] as const) {
    if (handle.getAttribute(name) !== String(value)) handle.setAttribute(name, String(value))
  }
}

const clamp = (span: RailSpan, width: number) =>
  Math.round(Math.min(span.most, Math.max(span.least, width)))

/** Whether the frame is drawn right to left, so the rail's end is its left edge. */
const rtl = (frame: Element) => getComputedStyle(frame).direction === 'rtl'

/**
 * The width a key on the handle moves the rail to, or nothing for a key it does not take. A key
 * it takes is the handle's own, so the caller prevents its default. On a folded rail the keys
 * that narrow do nothing, and the keys that widen give a width the caller opens the rail at.
 * Enter is the caller's: it folds or opens the rail, as a press does.
 */
export function railWidthForKey(
  frame: Element | null | undefined,
  event: KeyboardEvent,
  bounds: RailBounds,
): number | null {
  const span = railSpan(frame, bounds)
  if (span === null || frame === null || frame === undefined) return null
  const grow = rtl(frame) ? 'ArrowLeft' : 'ArrowRight'
  const shrink = rtl(frame) ? 'ArrowRight' : 'ArrowLeft'
  switch (event.key) {
    case grow:
      return clamp(span, span.width + span.region * STEP)
    case shrink:
      return span.folded ? null : clamp(span, span.width - span.region * STEP)
    case 'PageUp':
      return clamp(span, span.width + span.region * PAGE_STEP)
    case 'PageDown':
      return span.folded ? null : clamp(span, span.width - span.region * PAGE_STEP)
    case 'Home':
      return span.folded ? null : span.least
    case 'End':
      return span.most
    default:
      return null
  }
}

/**
 * A press in progress, by its handle: where the pointer went down, the rail then, and whether it
 * has moved far enough to be a drag.
 */
const drags = new WeakMap<
  Element,
  { readonly x: number; readonly span: RailSpan; moved: boolean }
>()

/** The handles whose last press was a drag, until the click its release makes is read. */
const dragged = new WeakSet<Element>()

/**
 * Starts a press on the handle: captures the pointer, so the handle follows it wherever it goes,
 * and keeps where it went down. A pointer other than the primary button's starts nothing. The
 * handle is passed, because a framework that delegates its events reports another element as the
 * event's `currentTarget`.
 */
export function beginRailDrag(
  frame: Element | null | undefined,
  event: PointerEvent,
  handle: Element | null | undefined,
  bounds: RailBounds,
): void {
  if (handle === null || handle === undefined) return
  dragged.delete(handle)
  if (event.button !== 0) return
  const span = railSpan(frame, bounds)
  if (span === null) return
  event.preventDefault()
  // A pointer that lifted before this ran cannot be captured; its press is over.
  try {
    handle.setPointerCapture(event.pointerId)
  } catch {
    /* an inactive pointer; nothing to capture */
  }
  drags.set(handle, { x: event.clientX, span, moved: false })
}

/**
 * The width the pointer has dragged the rail to, or nothing: when no press is in progress, while
 * the pointer has not yet moved `SLOP` from where it went down, and while it is toward the start
 * of a folded rail, which nothing narrows. On a folded rail a width is one the caller opens the
 * rail at.
 */
export function railDragWidth(
  frame: Element | null | undefined,
  event: PointerEvent,
  handle: Element | null | undefined,
): number | null {
  if (handle === null || handle === undefined || frame === null || frame === undefined) return null
  const drag = drags.get(handle)
  if (drag === undefined) return null
  const distance = (event.clientX - drag.x) * (rtl(frame) ? -1 : 1)
  if (!drag.moved) {
    if (Math.abs(distance) < SLOP) return null
    drag.moved = true
  }
  if (drag.span.folded && distance <= 0) return null
  return clamp(drag.span, drag.span.width + distance)
}

/**
 * Ends a press: releases the pointer and returns the width the rail was dragged to, or nothing
 * when no press was in progress or it was not a drag. A drag's release also clicks the handle, so
 * a drag that ends here, and is not cancelled, makes `railPress` refuse that click.
 */
export function endRailDrag(
  frame: Element | null | undefined,
  event: PointerEvent,
  handle: Element | null | undefined,
): number | null {
  if (handle === null || handle === undefined) return null
  const drag = drags.get(handle)
  if (drag === undefined) return null
  const width = railDragWidth(frame, event, handle)
  drags.delete(handle)
  if (drag.moved && event.type !== 'pointercancel') dragged.add(handle)
  if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
  return width
}

/**
 * Whether a click on the handle is a press of its own, which folds or opens the rail, and not the
 * click a drag's release makes. A click from the keyboard or an assistive technology has no
 * press before it, and is the handle's own.
 */
export function railPress(handle: Element | null | undefined): boolean {
  if (handle === null || handle === undefined) return false
  if (!dragged.has(handle)) return true
  dragged.delete(handle)
  return false
}
