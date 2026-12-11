'use client'

import {
  createCalendar,
  getLocalTimeZone,
  today,
  toCalendarDateTime,
} from '@internationalized/date'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useDateField, useDateSegment, useLocale } from 'react-aria'
import { flushSync } from 'react-dom'
import { useDateFieldState, type DateFieldState, type DateSegment } from 'react-stately'

import {
  type ControlSize,
  type DateFieldDraft,
  type DateFieldPart,
  type DateFieldValue,
  type DateSegmentType,
  dateFieldValue,
  insertedText,
  isSegmentText,
  readSegmentText,
  type TextField,
  timeOfDraft,
} from '@polymorph/react'

import { moveSegmentAlongLine } from './aria-direction'

/**
 * The segment components shared by the date and time fields. DatePicker, TimeInput and
 * DateRangePicker use the same segments, so the behaviour is written here once instead of three
 * times.
 *
 * The styling is deliberately *not* shared. Every member passes its own stylesheet's classes,
 * because the completeness law checks each member's own CSS module source. This is also why
 * DatePicker restates Input's container instead of composing it. The row has one implementation,
 * and each member owns its recipe.
 */

/**
 * The three classes a segment row needs from its member's own stylesheet.
 * `undefined` is allowed because CSS-module lookups are index-signature reads under
 * `noUncheckedIndexedAccess`. A missing class renders as no class, and the selectors law catches
 * a stylesheet that lost one.
 */
export interface SegmentStyles {
  segments: string | undefined
  segment: string | undefined
  separator: string | undefined
}

/**
 * One segment, or the locale's own separator between two.
 *
 * Validity belongs to the *field*, not to a segment. This follows from React Aria, and is not an
 * omission. `useDateFieldState` clamps each segment to its calendar's range as it is typed, so a
 * `31` in February is never entered and no segment is ever invalid on its own. Only the value can
 * be wrong, and the value carries `data-invalid`.
 *
 * `empty` is what an unfilled segment says as its value, where the host gives a word for it.
 * Without one, the segment says React Aria's word, which React Aria says in the page's locale.
 * A segment React Aria draws with no value text (a text box on iOS, which VoiceOver cannot focus
 * as a spinbutton) keeps none.
 */
export function Segment({
  segment,
  state,
  disabled,
  styles,
  empty,
}: {
  segment: DateSegment
  state: DateFieldState
  disabled: boolean
  styles: SegmentStyles
  empty?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { segmentProps } = useDateSegment(segment, state, ref)
  const said =
    empty !== undefined && segment.isPlaceholder && segmentProps['aria-valuetext'] != null
      ? { 'aria-valuetext': empty }
      : {}

  if (segment.type === 'literal') {
    return (
      <span className={styles.separator} aria-hidden="true">
        {segment.text}
      </span>
    )
  }

  return (
    <div
      {...segmentProps}
      {...said}
      ref={ref}
      className={styles.segment}
      data-segment={segment.type}
      data-placeholder={segment.isPlaceholder ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
    >
      {segment.text}
    </div>
  )
}

/** What a row's listener reads: the row's latest state, and the locale that names its day period. */
interface RowState {
  state: DateFieldState
  locale: string
}

/**
 * Every mounted segment row, by its element, so text inserted in one row can go on into the
 * row after it in the same group: DateRangePicker's start and end are two rows with a state each.
 */
const ROWS = new WeakMap<Element, { current: RowState }>()

/** The segment types the engine's reader of text fills. A segment of another type, an era, is left as it is. */
const READ: readonly string[] = ['year', 'month', 'day', 'hour', 'minute', 'dayPeriod']

/** The segments a reader edits, as React Aria's state holds them. */
const editable = (state: DateFieldState): DateSegment[] =>
  state.segments.filter((segment) => segment.type !== 'literal' && segment.isEditable)

/** What a row holds now, by segment, as the engine's reader takes a draft. */
function draftOf(state: DateFieldState): DateFieldDraft {
  const draft: Partial<Record<DateSegmentType, number>> = {}
  for (const segment of editable(state)) {
    if (!segment.isPlaceholder && segment.value != null && READ.includes(segment.type)) {
      draft[segment.type as DateSegmentType] = segment.value
    }
  }
  return draft
}

/** A row as the engine's reader of text takes a field. */
function textField({ state, locale }: RowState): TextField {
  return {
    locale,
    draft: draftOf(state),
    gregorian: state.calendar.identifier === 'gregory',
    segments: editable(state)
      .filter((segment) => READ.includes(segment.type))
      .map((segment) => ({
        type: segment.type as DateSegmentType,
        min: segment.minValue ?? 0,
        max: segment.maxValue ?? 0,
      })),
  }
}

/**
 * The value of a row whose every segment `draft` fills, for the state's `setValue`, or `null`
 * while a segment is empty or the draft names a day its month does not have. One `setValue`
 * reports a whole pasted date once. A segment at a time, React Aria reports each date the
 * field passes through on the way, as it does for typed digits.
 */
function wholeValue({ state, locale }: RowState, draft: DateFieldDraft) {
  if (state.calendar.identifier !== 'gregory') return null
  const types = editable(state).map((segment) => segment.type)
  if (types.some((type) => !READ.includes(type) || draft[type as DateSegmentType] === undefined)) {
    return null
  }
  const parts = types.filter((type): type is DateFieldPart => type !== 'dayPeriod')
  const options = { locale, parts, hourCycle: types.includes('dayPeriod') ? 12 : 24 } as const
  if (!types.includes('year')) {
    // A time field's state holds its time on a date, and reports the time alone. The seconds
    // the field does not show are the value's own.
    const kept = state.value !== null && 'hour' in state.value ? state.value : null
    const time = timeOfDraft(draft, options, kept)
    if (time === null) return null
    return toCalendarDateTime(today(getLocalTimeZone())).set({
      ...time,
      second: kept?.second ?? 0,
      millisecond: kept?.millisecond ?? 0,
    })
  }
  const value = dateFieldValue(draft, options, state.value as DateFieldValue | null)
  // The date types hold a day inside its month, so a day they moved is one the month lacks.
  return value === null || value.day !== draft.day ? null : value
}

/**
 * Text that arrives in a segment as one insertion of several characters: a paste, a drop,
 * dictated words, a keyboard's suggestion or an autofill. React Aria's segment reads every
 * insertion as one key, so the text of a pasted date would be refused or misread. The row
 * reads it whole instead, by the engine's rule (`readSegmentText`), and spreads it over the
 * segments from the focused one, then over the rows after this one in the same group.
 *
 * The row listens in the capture phase and stops the event, so React Aria's own listener on the
 * segment never sees it. React's `onBeforeInput` is not the browser's `beforeinput`, so the
 * listener is the browser's. One character is left to React Aria, which types it as a key, and
 * so is a composition's text, which the browser writes before any listener can stop it: React
 * Aria restores the segment after it.
 *
 * A paste carries its text in the event's `dataTransfer` and has no `data`: `insertedText`
 * reads both. The browser's own insertion is always stopped, so no segment shows the raw text.
 *
 * A row the text fills is set through `setValue` once. A row it fills in part is set a segment
 * at a time, and `flushSync` renders between two segments, because React Aria's `setSegment`
 * starts from the state of the last render. Focus moves to the last segment written.
 */
/**
 * Rounds of a date field's segment rows. Each round draws the rows again from the value, which
 * empties what a person has half filled; a form's reset starts one. A new round mounts new
 * segments, so the one that had focus, if any, hands it to the segment at its place in the new
 * rows, before paint. A reset a script starts while a person is typing in the field keeps them
 * typing there.
 */
export function useSegmentRounds(root: RefObject<HTMLElement | null>): [number, () => void] {
  const [round, setRound] = useState(0)
  const focused = useRef<number | null>(null)
  useLayoutEffect(() => {
    const at = focused.current
    focused.current = null
    if (at === null || root.current === null) return
    root.current.querySelectorAll<HTMLElement>('[data-segment]')[at]?.focus()
  }, [round, root])
  function redraw(): void {
    const segments = root.current?.querySelectorAll('[data-segment]') ?? []
    const at = Array.from(segments).findIndex((segment) => segment === document.activeElement)
    if (at >= 0 && focused.current === null) focused.current = at
    setRound((last) => last + 1)
  }
  return [round, redraw]
}

export function useSegmentText(
  row: RefObject<HTMLElement | null>,
  state: DateFieldState,
  locale: string,
): void {
  const latest = useRef<RowState>({ state, locale })
  // Before paint, as every event that reads it arrives after, and inside each `flushSync`.
  useLayoutEffect(() => {
    latest.current = { state, locale }
  })

  useEffect(() => {
    const element = row.current
    if (element === null) return
    ROWS.set(element, latest)
    const listen = (event: Event) => {
      const target =
        event.target instanceof HTMLElement
          ? event.target.closest<HTMLElement>('[data-segment]')
          : null
      const type = target?.dataset['segment']
      if (target === null || type === undefined || !READ.includes(type)) return
      const text = insertedText(event as InputEvent)
      if (!isSegmentText(text, (event as InputEvent).inputType)) return
      event.preventDefault()
      event.stopPropagation()
      if (latest.current.state.isDisabled || latest.current.state.isReadOnly) return

      // This row and the rows after it in the group, in reading order.
      const group = element.closest('[role="group"]') ?? element
      const rows: Element[] = []
      for (const segment of group.querySelectorAll('[data-segment]')) {
        let owner: Element | null = segment
        while (owner !== null && !ROWS.has(owner)) owner = owner.parentElement
        if (owner !== null && !rows.includes(owner)) rows.push(owner)
      }
      const held = (at: number) => ROWS.get(rows[at] as Element)?.current
      const fields = rows.map((_, at) => textField(held(at) as RowState))
      const read = readSegmentText(text, fields, {
        field: rows.indexOf(element),
        type: type as DateSegmentType,
      })

      rows.forEach((_, at) => {
        const writes = read.writes.filter((write) => write.field === at)
        const before = held(at)
        if (writes.length === 0 || before === undefined) return
        const draft = { ...draftOf(before.state) }
        for (const write of writes) draft[write.type] = write.value
        const whole = wholeValue(before, draft)
        if (whole !== null) {
          flushSync(() => before.state.setValue(whole))
          return
        }
        for (const write of writes) {
          flushSync(() => held(at)?.state.setSegment(write.type, write.value))
        }
      })

      if (read.last === undefined) return
      rows[read.last.field]
        ?.querySelector<HTMLElement>(`[data-segment="${read.last.type}"]`)
        ?.focus()
    }
    element.addEventListener('beforeinput', listen, true)
    return () => {
      element.removeEventListener('beforeinput', listen, true)
      ROWS.delete(element)
    }
  }, [row])
}

/**
 * A date-segment row. `useDateFieldState` needs the resolved locale and the field props together,
 * and the recipes style the row. A segment row is Input's content, laid out as digits rather than
 * text.
 *
 * DatePicker renders one row and DateRangePicker renders two. The range halves carry `name`
 * (React Aria injects `startName`/`endName`), so the row also renders React Aria's hidden
 * serialization input when one is requested: ISO-8601, `useDateField`'s `inputProps` unchanged.
 */
export function DateSegments({
  fieldProps,
  locale,
  size,
  disabled,
  styles,
  empty,
}: {
  fieldProps: Parameters<typeof useDateField>[0]
  locale: string
  size: ControlSize
  disabled: boolean
  styles: SegmentStyles
  /** What an unfilled segment says as its value, where the host gives it (`Segment`). */
  empty?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  // React Aria's direction, which it takes from the provider's locale (`aria-direction.ts`).
  const { direction: localeDirection } = useLocale()
  const state = useDateFieldState({ ...fieldProps, locale, createCalendar })
  const { fieldProps: rowProps, inputProps } = useDateField(fieldProps, state, ref)
  useSegmentText(ref, state, locale)

  return (
    <div
      {...rowProps}
      ref={ref}
      className={styles.segments}
      data-size={size}
      onKeyDownCapture={(event) => moveSegmentAlongLine(event, localeDirection)}
    >
      {state.segments.map((segment, index) => (
        <Segment
          key={`${segment.type}-${index}`}
          segment={segment}
          state={state}
          disabled={disabled}
          styles={styles}
          empty={empty}
        />
      ))}
      {inputProps.name == null ? null : <input {...inputProps} />}
    </div>
  )
}
