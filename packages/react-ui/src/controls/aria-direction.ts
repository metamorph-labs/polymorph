'use client'

import type { KeyboardEvent } from 'react'
import type { CalendarState, RangeCalendarState } from 'react-stately'

/**
 * React Aria takes the direction a control reads in from its locale, never from the `dir` around
 * it. A member follows the `dir` around it (`docs/localisation.md`), so where the two disagree (a
 * page that says `dir="rtl"` with a locale read left to right, or a section that says
 * `dir="ltr"` in a page whose locale is read right to left) the member puts right what React Aria
 * would do the other way. The functions here are the only places that do so.
 */

/** Whether an element is laid out right to left, by the direction its `dir` gives it. */
function rightToLeft(element: Element): boolean {
  return element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl'
}

/**
 * The locale for React Aria in a part that reads in `direction`. It is `locale` itself where the
 * locale is read that way. Otherwise it is the same language and region written in a script read
 * that way (Arabic or Latin), which React Aria reads its direction from. React Aria finds its
 * words by language, so the words stay the reader's; a number may lose its region's grouping.
 * ColorInput's picker takes it, because its drawing, its pointer and its keys all follow React
 * Aria's direction, and none of them writes a date.
 */
export function directedLocale(
  locale: string,
  localeDirection: 'ltr' | 'rtl',
  direction: 'ltr' | 'rtl',
): string {
  if (localeDirection === direction) return locale
  return new Intl.Locale(locale, { script: direction === 'rtl' ? 'Arab' : 'Latn' }).toString()
}

/**
 * ArrowLeft and ArrowRight in a calendar's grid, for the grid's `onKeyDownCapture`. The day drawn
 * on the arrow's side gets the focus, as React Aria moves it when its locale reads the way the
 * grid does. Where React Aria already reads that way, the key is left to it.
 */
export function moveDayAlongLine(
  event: KeyboardEvent<HTMLElement>,
  state: CalendarState | RangeCalendarState,
  localeDirection: 'ltr' | 'rtl',
): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const rtl = rightToLeft(event.currentTarget)
  if (rtl === (localeDirection === 'rtl')) return
  event.preventDefault()
  event.stopPropagation()
  if ((event.key === 'ArrowRight') !== rtl) state.focusNextDay()
  else state.focusPreviousDay()
}

/**
 * ArrowLeft and ArrowRight in a row of date or time segments, for the row's `onKeyDownCapture`.
 * Under a locale read right to left, React Aria moves to the segment drawn nearest on the arrow's
 * side, which is right in a row read either way. Under one read left to right it moves in the
 * order of the document, which is right only in a row read left to right. So a row read right to
 * left under a locale read left to right moves here: ArrowLeft to the next segment in the
 * group, which is drawn to its left, and ArrowRight to the previous one. The group is the field's
 * (`role="group"`), so DateRangePicker's arrows go on from its start to its end.
 */
export function moveSegmentAlongLine(
  event: KeyboardEvent<HTMLElement>,
  localeDirection: 'ltr' | 'rtl',
): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (localeDirection === 'rtl' || !rightToLeft(event.currentTarget)) return
  const from = event.target instanceof Element ? event.target.closest('[data-segment]') : null
  if (from === null) return
  event.preventDefault()
  event.stopPropagation()
  const group = event.currentTarget.closest('[role="group"]') ?? event.currentTarget
  const segments = Array.from(group.querySelectorAll<HTMLElement>('[data-segment]')).filter(
    (segment) => segment.tabIndex >= 0,
  )
  const at = segments.indexOf(from as HTMLElement)
  if (at < 0) return
  segments[event.key === 'ArrowLeft' ? at + 1 : at - 1]?.focus()
}
