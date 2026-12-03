/**
 * How a DataTable's column separators move, for every renderer's DataTable
 * (`design/components/data-table.md`, Resizing). The table draws the separators and holds the
 * widths; these read the document and turn a key or a pointer into the next width.
 *
 * A width is the width of the column's header box, in CSS pixels: the box the recipe sizes the
 * column from (`data-table.module.css`). Its least is one of `--pm-space-10`, or the column's own
 * width when that is less, so a narrow column is never made wider by a step down. Its most is the
 * width of the region the table is drawn in.
 *
 * The keys are SplitPane's: ArrowRight and ArrowLeft move by two hundredths of the region,
 * PageUp and PageDown by a tenth, and Home and End go to the least and the most. The arrows
 * follow the writing direction, so the arrow toward the column's end widens it. A drag follows
 * the pointer from where it went down, so the separator stays under it.
 */

/** A column's width and the bounds a separator moves it within. */
export interface ColumnSpan {
  readonly width: number
  readonly min: number
  readonly max: number
}

/** Arrow steps, and page steps, as shares of the region: SplitPane's. */
const STEP = 0.02
const PAGE_STEP = 0.1

/** One of `--pm-space-10` in pixels, read through an element sized by it. */
function least(root: Element): number {
  const probe = root.ownerDocument.createElement('div')
  probe.style.inlineSize = 'var(--pm-space-10)'
  probe.style.position = 'absolute'
  probe.style.visibility = 'hidden'
  root.append(probe)
  const length = probe.getBoundingClientRect().width
  probe.remove()
  return length
}

/** The header box of a column, by its key. */
function headerBox(root: Element, key: string): Element | null {
  return root.querySelector(`thead [data-column="${CSS.escape(key)}"]`)
}

/** A column's span, with one of `--pm-space-10` already read. */
function spanOf(root: Element, key: string, unit: number): ColumnSpan | null {
  const box = headerBox(root, key)
  const port = root.querySelector('table[role="grid"]')?.parentElement
  if (box === null || port === null || port === undefined) return null
  const width = Math.round(box.getBoundingClientRect().width)
  const max = Math.max(width, Math.round(port.clientWidth))
  return { width, min: Math.min(width, Math.round(unit)), max }
}

/**
 * A column's width and bounds, read from the document, or nothing when the table draws no such
 * column. The region is the grid's scroll port.
 */
export function columnSpan(root: Element | null | undefined, key: string): ColumnSpan | null {
  if (root === null || root === undefined) return null
  return spanOf(root, key, least(root))
}

/**
 * Writes each separator's value and bounds on it, from its column as drawn: `aria-valuenow`,
 * `aria-valuemin` and `aria-valuemax`, in pixels. A separator names its column's key by
 * `data-resizes`. It writes only a value that differs.
 */
export function markColumnSeparators(root: Element | null | undefined): void {
  if (root === null || root === undefined) return
  const separators = Array.from(root.querySelectorAll('thead [role="separator"]'))
  if (separators.length === 0) return
  const unit = least(root)
  for (const separator of separators) {
    const key = separator.getAttribute('data-resizes')
    const span = key === null ? null : spanOf(root, key, unit)
    if (span === null) continue
    for (const [name, value] of [
      ['aria-valuenow', span.width],
      ['aria-valuemin', span.min],
      ['aria-valuemax', span.max],
    ] as const) {
      if (separator.getAttribute(name) !== String(value))
        separator.setAttribute(name, String(value))
    }
  }
}

const clamp = (span: ColumnSpan, width: number) =>
  Math.round(Math.min(span.max, Math.max(span.min, width)))

/**
 * The width a key on a column's separator moves the column to, or nothing for a key the
 * separator does not take. A key it takes is the separator's own, so the caller prevents its
 * default.
 */
export function columnWidthForKey(
  root: Element | null | undefined,
  key: string,
  event: KeyboardEvent,
): number | null {
  const span = columnSpan(root, key)
  if (span === null || root === null || root === undefined) return null
  const region = span.max
  const rtl = getComputedStyle(root).direction === 'rtl'
  const grow = rtl ? 'ArrowLeft' : 'ArrowRight'
  const shrink = rtl ? 'ArrowRight' : 'ArrowLeft'
  switch (event.key) {
    case grow:
      return clamp(span, span.width + region * STEP)
    case shrink:
      return clamp(span, span.width - region * STEP)
    case 'PageUp':
      return clamp(span, span.width + region * PAGE_STEP)
    case 'PageDown':
      return clamp(span, span.width - region * PAGE_STEP)
    case 'Home':
      return span.min
    case 'End':
      return span.max
    default:
      return null
  }
}

/** A drag in progress, by its separator: where the pointer went down and the span then. */
const drags = new WeakMap<Element, { readonly x: number; readonly span: ColumnSpan }>()

/**
 * Starts a drag on a column's separator: captures the pointer, so the separator follows it
 * wherever it goes, and keeps where it went down. A pointer other than the primary button's
 * starts nothing. The separator is passed, because a framework that delegates its events
 * reports another element as the event's `currentTarget`.
 */
export function beginColumnDrag(
  root: Element | null | undefined,
  key: string,
  event: PointerEvent,
  separator: Element,
): void {
  if (event.button !== 0) return
  const span = columnSpan(root, key)
  if (span === null) return
  event.preventDefault()
  // A pointer that lifted before this ran cannot be captured; its drag is over.
  try {
    separator.setPointerCapture(event.pointerId)
  } catch {
    /* an inactive pointer; nothing to capture */
  }
  drags.set(separator, { x: event.clientX, span })
}

/** The width the pointer has dragged a column to, or nothing when no drag is in progress. */
export function columnDragWidth(
  root: Element | null | undefined,
  event: PointerEvent,
  separator: Element,
): number | null {
  const drag = drags.get(separator)
  if (drag === undefined || root === null || root === undefined) return null
  const along = getComputedStyle(root).direction === 'rtl' ? -1 : 1
  return clamp(drag.span, drag.span.width + (event.clientX - drag.x) * along)
}

/**
 * Ends a drag: releases the pointer and returns the width the column was dragged to, or nothing
 * when no drag was in progress.
 */
export function endColumnDrag(
  root: Element | null | undefined,
  event: PointerEvent,
  separator: Element,
): number | null {
  if (!drags.has(separator)) return null
  const width = columnDragWidth(root, event, separator)
  drags.delete(separator)
  if (separator.hasPointerCapture(event.pointerId)) separator.releasePointerCapture(event.pointerId)
  return width
}
