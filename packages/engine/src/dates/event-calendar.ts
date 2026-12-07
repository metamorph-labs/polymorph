/**
 * EventCalendar's dates and layout, as data (`design/components/event-calendar.md`): the period
 * a view shows, its name, the days it draws, where each event falls on them, the hour labels,
 * the key that moves the focused day, and what an agent reads. Every renderer draws the layout
 * this module returns, so every framework's calendar places an event on the same day, in the
 * same lane and at the same height.
 *
 * Every date is `@internationalized/date`'s, never a JS `Date`, as Calendar's are. An event's
 * `start` and `end` are `CalendarDateTime` values: wall-clock times with no time zone, as
 * DatePicker's datetime is. The calendar draws them as given, so an application that holds
 * instants converts them to the reader's wall clock first. Today and the current time are the
 * reader's, in the reader's time zone. Names come from `Intl` in the caller's locale; the
 * module writes no word of its own. Beyond those, only the DOM helpers at the end read the
 * document.
 */

import {
  type CalendarDate,
  type CalendarDateTime,
  DateFormatter,
  endOfMonth,
  getLocalTimeZone,
  now as nowIn,
  parseDate,
  startOfMonth,
  startOfWeek,
  toCalendarDate,
  toCalendarDateTime,
  today as todayIn,
} from '@internationalized/date'

import { agentPress } from '../conventions/agent'

/** What the calendar shows: a month grid, a week of hour columns, or one day's. */
export type CalendarLayoutView = 'month' | 'week' | 'day'

/** The first day of the week, Sunday `0` to Saturday `6`, as Calendar's `firstDayOfWeek` is. */
export type CalendarLayoutWeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** What the layout reads of an event. A member's event type adds its own fields. */
export interface CalendarLayoutEntry {
  id: string
  title: string
  start: CalendarDateTime
  end: CalendarDateTime
  allDay?: boolean
}

export interface CalendarLayoutOptions {
  /** Names the period, the days and the hours, and decides the first day of the week and the hour cycle. */
  locale: string
  /** Overrides the locale's first day of the week. */
  firstDayOfWeek?: CalendarLayoutWeekStart
  /** The reader's today; a renderer passes the day it read once for the whole render. */
  today?: CalendarDate
}

/** One event drawn on one day. */
export interface CalendarLayoutItem<Event extends CalendarLayoutEntry> {
  event: Event
  /** The event's id and the day's, unique within one layout. */
  key: string
  /** The row the event takes in its day, the same row on every day it spans. */
  lane: number
  /** The event began on an earlier day, so its start edge is not drawn. */
  before: boolean
  /** The event goes on to a later day, so its end edge is not drawn. */
  after: boolean
  /**
   * In the month: the start time, on the day a timed event starts, else empty. In the week and
   * the day: the time from start to end, for an event drawn on the hours, else empty.
   */
  time: string
  /** On the hours: where the event starts and how long it is, as fractions of the day. */
  top: number
  height: number
  /** On the hours: which of the columns events that overlap share it takes, and how many there are. */
  column: number
  columns: number
}

/** One day of the month grid. */
export interface CalendarLayoutMonthDay<Event extends CalendarLayoutEntry> {
  date: CalendarDate
  /** The date as ISO 8601 text, `2026-07-15`. */
  key: string
  /** The day of the month. */
  day: number
  /** The whole date in the locale's words, "Wednesday, July 15, 2026". */
  label: string
  today: boolean
  /** How many events fall on the day, the ones not drawn included. */
  count: number
  /** The events drawn, by lane. */
  items: CalendarLayoutItem<Event>[]
  /** How many events fall on the day and are not drawn. */
  more: number
}

/** One day of the week view or the day view. */
export interface CalendarLayoutHoursDay<Event extends CalendarLayoutEntry> {
  date: CalendarDate
  key: string
  day: number
  label: string
  /** The weekday's short name, "Wed". */
  weekday: string
  today: boolean
  count: number
  /** The events of a whole day or longer, by lane. */
  allDay: CalendarLayoutItem<Event>[]
  /** How many lanes the whole-day events take across the view, so every day's row is as tall. */
  lanes: number
  /** The events drawn on the hours, in time order. */
  timed: CalendarLayoutItem<Event>[]
}

export interface CalendarLayout<Event extends CalendarLayoutEntry> {
  view: CalendarLayoutView
  /** The period's first and last day. */
  start: CalendarDate
  end: CalendarDate
  /** The period's name: "July 2026", "Jul 13 – 19, 2026", "Wednesday, July 15, 2026". */
  title: string
  /** The month's column headers, from the week's first day: a short name and the whole one. */
  weekdays: { short: string; long: string }[]
  /** The month's weeks; a day of a neighbouring month is `null`, an empty cell. Empty outside the month view. */
  weeks: { key: string; days: (CalendarLayoutMonthDay<Event> | null)[] }[]
  /** The days of the week view or the day view. Empty in the month view. */
  days: CalendarLayoutHoursDay<Event>[]
  /** The hour of the day the hours open at: eight, or the first event's hour when earlier. */
  firstHour: number
}

/** How many lanes a day of the month draws. A day with more events draws one fewer and says how many more. */
export const EVENT_CALENDAR_MONTH_LANES = 3

/** The hour the working day starts at, which the hours open at. */
const WORKING_HOUR = 8

/**
 * The least length an event on the hours is laid out with, in minutes. A short event is drawn
 * one line tall, so two that sit closer than this would overlap on the screen; they share the
 * width instead.
 */
const LEAST_MINUTES = 30

const DAY_MINUTES = 24 * 60

const WEEK_START = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

const weekStart = (day: CalendarLayoutWeekStart | undefined) =>
  day === undefined ? undefined : WEEK_START[day]

/** One formatter per locale and options. A layout formats every day, and `Intl` is slow to build. */
const formatters = new Map<string, DateFormatter>()

function formatter(locale: string, options: Intl.DateTimeFormatOptions): DateFormatter {
  const key = `${locale} ${JSON.stringify(options)}`
  let found = formatters.get(key)
  if (found === undefined) {
    // The values are wall-clock values with no zone, so they are formatted as UTC, where no
    // daylight-saving change moves them.
    found = new DateFormatter(locale, { ...options, timeZone: 'UTC' })
    formatters.set(key, found)
  }
  return found
}

const instant = (value: CalendarDate | CalendarDateTime): Date => value.toDate('UTC')

const LONG_DATE: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}

const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }

/** The reader's today, in the reader's time zone. */
export function eventCalendarToday(): CalendarDate {
  return todayIn(getLocalTimeZone())
}

/**
 * The date a calendar holds as its ISO 8601 text (`2026-07-15`). A renderer whose state turns a
 * date's class into a plain object holds the text and reads the date back through this.
 */
export function eventCalendarDate(key: string): CalendarDate {
  return parseDate(key)
}

/** The reader's wall-clock time now, in the reader's time zone. */
export function eventCalendarNow(): CalendarDateTime {
  return toCalendarDateTime(nowIn(getLocalTimeZone()))
}

/** Where a time falls in its day, as a fraction: the current-time line's place on the hours. */
export function eventCalendarTimeOfDay(time: CalendarDateTime): number {
  return (time.hour * 60 + time.minute) / DAY_MINUTES
}

/** The period's first and last day for a view, around a date. */
export function eventCalendarRange(
  view: CalendarLayoutView,
  date: CalendarDate,
  options: CalendarLayoutOptions,
): { start: CalendarDate; end: CalendarDate } {
  if (view === 'month') return { start: startOfMonth(date), end: endOfMonth(date) }
  if (view === 'day') return { start: date, end: date }
  const start = startOfWeek(date, options.locale, weekStart(options.firstDayOfWeek))
  return { start, end: start.add({ days: 6 }) }
}

/** The date a step to the next (`1`) or previous (`-1`) period moves to: a month, a week or a day. */
export function eventCalendarStep(
  view: CalendarLayoutView,
  date: CalendarDate,
  step: number,
): CalendarDate {
  if (view === 'month') return date.add({ months: step })
  if (view === 'week') return date.add({ weeks: step })
  return date.add({ days: step })
}

/** The period's name in the locale's words. */
export function eventCalendarTitle(
  view: CalendarLayoutView,
  date: CalendarDate,
  options: CalendarLayoutOptions,
): string {
  if (view === 'month') {
    return formatter(options.locale, { month: 'long', year: 'numeric' }).format(instant(date))
  }
  if (view === 'day') return formatter(options.locale, LONG_DATE).format(instant(date))
  const { start, end } = eventCalendarRange(view, date, options)
  return formatter(options.locale, { month: 'short', day: 'numeric', year: 'numeric' }).formatRange(
    instant(start),
    instant(end),
  )
}

/**
 * The hour labels down the side of the hours, one per hour from midnight: "9 AM" where the
 * locale's clock has twelve hours, "09:00" where it has twenty-four.
 */
export function eventCalendarHours(locale: string): string[] {
  const twelve = ['h11', 'h12'].includes(
    new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle ?? '',
  )
  const format = formatter(
    locale,
    twelve ? { hour: 'numeric' } : { hour: '2-digit', minute: '2-digit' },
  )
  return Array.from({ length: 24 }, (_, hour) =>
    format.format(new Date(Date.UTC(2026, 0, 1, hour))),
  )
}

/**
 * The date a key moves the month's focused day to, or `null` for a key that moves nothing: the
 * arrows by a day and a week, Page Up and Page Down by a month, Home and End to the week's
 * edges. The left and right arrows follow the writing direction, as Calendar's do.
 */
export function eventCalendarKeyDate(
  key: string,
  date: CalendarDate,
  options: CalendarLayoutOptions & { rtl?: boolean },
): CalendarDate | null {
  const forward = options.rtl === true ? -1 : 1
  switch (key) {
    case 'ArrowRight':
      return date.add({ days: forward })
    case 'ArrowLeft':
      return date.add({ days: -forward })
    case 'ArrowDown':
      return date.add({ weeks: 1 })
    case 'ArrowUp':
      return date.add({ weeks: -1 })
    case 'PageDown':
      return date.add({ months: 1 })
    case 'PageUp':
      return date.add({ months: -1 })
    case 'Home':
      return startOfWeek(date, options.locale, weekStart(options.firstDayOfWeek))
    case 'End':
      return startOfWeek(date, options.locale, weekStart(options.firstDayOfWeek)).add({ days: 6 })
    default:
      return null
  }
}

/* -------------------------------------------------------------------------- */
/* Where events fall                                                          */
/* -------------------------------------------------------------------------- */

const ms = (value: CalendarDateTime): number => instant(value).getTime()

/** An event's days and how it is drawn. */
interface Span<Event extends CalendarLayoutEntry> {
  event: Event
  /** The event's place in the caller's list, which breaks the last tie. */
  index: number
  first: CalendarDate
  last: CalendarDate
  /** A whole day or longer: drawn with the day's whole-day events, never on the hours. */
  long: boolean
}

function spanOf<Event extends CalendarLayoutEntry>(event: Event, index: number): Span<Event> {
  const first = toCalendarDate(event.start)
  const allDay = event.allDay === true
  let last: CalendarDate
  if (allDay) {
    // A whole-day event covers its end's date too.
    last = toCalendarDate(event.end)
  } else if (event.end.compare(event.start) <= 0) {
    last = first
  } else {
    // A timed event ends at its end, so an end at midnight leaves the day it begins untouched.
    const end = toCalendarDate(event.end)
    const midnight = event.end.compare(toCalendarDateTime(end)) === 0
    last = midnight ? end.subtract({ days: 1 }) : end
  }
  if (last.compare(first) < 0) last = first
  return {
    event,
    index,
    first,
    last,
    long: allDay || ms(event.end) - ms(event.start) >= DAY_MINUTES * 60_000,
  }
}

/**
 * The order events are laid out and read in: the earlier first day first, then the longer, then
 * a whole-day event before a timed one, then the earlier start, then the caller's order.
 */
function order<Event extends CalendarLayoutEntry>(a: Span<Event>, b: Span<Event>): number {
  return (
    Math.sign(a.first.compare(b.first)) ||
    Math.sign(b.last.compare(b.first) - a.last.compare(a.first)) ||
    Number(b.long) - Number(a.long) ||
    Math.sign(ms(a.event.start) - ms(b.event.start)) ||
    a.index - b.index
  )
}

const covers = <Event extends CalendarLayoutEntry>(span: Span<Event>, date: CalendarDate) =>
  span.first.compare(date) <= 0 && span.last.compare(date) >= 0

/**
 * Lays a row of days out in lanes: each event takes the lowest lane free on every day of the
 * row it covers, so an event that spans days stays in one lane across them. A `null` day is an
 * empty cell, which no event covers. Returns, per day of the row, the events on it with their
 * lanes, by lane.
 */
function laneRow<Event extends CalendarLayoutEntry>(
  days: readonly (CalendarDate | null)[],
  spans: readonly Span<Event>[],
): { span: Span<Event>; lane: number }[][] {
  const placed: { span: Span<Event>; lane: number }[][] = days.map(() => [])
  const taken: boolean[][] = []
  for (const span of [...spans].sort(order)) {
    const columns = days.flatMap((date, column) =>
      date !== null && covers(span, date) ? [column] : [],
    )
    if (columns.length === 0) continue
    let lane = 0
    while (columns.some((column) => taken[lane]?.[column] === true)) lane += 1
    taken[lane] ??= []
    for (const column of columns) {
      ;(taken[lane] as boolean[])[column] = true
      placed[column]?.push({ span, lane })
    }
  }
  return placed.map((day) => day.sort((a, b) => a.lane - b.lane))
}

function item<Event extends CalendarLayoutEntry>(
  span: Span<Event>,
  date: CalendarDate,
  lane: number,
  time: string,
): CalendarLayoutItem<Event> {
  return {
    event: span.event,
    key: `${span.event.id}@${date.toString()}`,
    lane,
    before: span.first.compare(date) < 0,
    after: span.last.compare(date) > 0,
    time,
    top: 0,
    height: 0,
    column: 0,
    columns: 1,
  }
}

/** The events on the hours of one day, in time order, each with its place and its share of the width. */
function hoursOf<Event extends CalendarLayoutEntry>(
  date: CalendarDate,
  spans: readonly Span<Event>[],
  locale: string,
): CalendarLayoutItem<Event>[] {
  const opens = toCalendarDateTime(date)
  const from = ms(opens)
  const minutes = (value: CalendarDateTime) =>
    Math.min(DAY_MINUTES, Math.max(0, (ms(value) - from) / 60_000))
  const range = formatter(locale, TIME)
  const laid = spans
    .filter((span) => !span.long && covers(span, date))
    .map((span) => {
      const start = minutes(span.event.start)
      const end = Math.max(start, minutes(span.event.end))
      return {
        span,
        start,
        end,
        reach: Math.min(DAY_MINUTES, Math.max(end, start + LEAST_MINUTES)),
      }
    })
    .sort((a, b) => a.start - b.start || b.end - a.end || a.span.index - b.span.index)

  // Events that overlap, directly or through another, form a cluster and share its width: each
  // takes the first column free at its start.
  const items: CalendarLayoutItem<Event>[] = []
  let cluster: { entry: (typeof laid)[number]; column: number }[] = []
  let columnsEnd: number[] = []
  let clusterEnd = -1
  const close = () => {
    for (const { entry, column } of cluster) {
      const drawn = item(
        entry.span,
        date,
        0,
        ms(entry.span.event.end) > ms(entry.span.event.start)
          ? range.formatRange(instant(entry.span.event.start), instant(entry.span.event.end))
          : range.format(instant(entry.span.event.start)),
      )
      drawn.top = entry.start / DAY_MINUTES
      drawn.height = (entry.end - entry.start) / DAY_MINUTES
      drawn.column = column
      drawn.columns = columnsEnd.length
      items.push(drawn)
    }
    cluster = []
    columnsEnd = []
  }
  for (const entry of laid) {
    if (entry.start >= clusterEnd) close()
    let column = columnsEnd.findIndex((end) => end <= entry.start)
    if (column === -1) column = columnsEnd.length
    columnsEnd[column] = entry.reach
    cluster.push({ entry, column })
    clusterEnd = Math.max(clusterEnd, entry.reach)
  }
  close()
  return items
}

/**
 * The layout of a view around a date: the period, its name, and every event on the days it
 * draws. The month lays each week out in lanes and draws at most `EVENT_CALENDAR_MONTH_LANES`
 * of a day's; the week and the day draw every event, a whole day or longer in lanes above the
 * hours and the rest on them.
 */
export function eventCalendarLayout<Event extends CalendarLayoutEntry>(
  view: CalendarLayoutView,
  date: CalendarDate,
  events: readonly Event[],
  options: CalendarLayoutOptions,
): CalendarLayout<Event> {
  const { locale } = options
  const today = options.today ?? eventCalendarToday()
  const { start, end } = eventCalendarRange(view, date, options)
  const spans = events
    .map((event, index) => spanOf(event, index))
    .filter((span) => span.first.compare(end) <= 0 && span.last.compare(start) >= 0)
  const long = formatter(locale, LONG_DATE)
  const starts = formatter(locale, TIME)
  const named = (day: CalendarDate) => ({
    date: day,
    key: day.toString(),
    day: day.day,
    label: long.format(instant(day)),
    today: day.compare(today) === 0,
  })
  const firstHour = Math.min(
    WORKING_HOUR,
    ...spans
      .filter((span) => !span.long && span.first.compare(start) >= 0)
      .map((span) => span.event.start.hour),
  )
  const layout: CalendarLayout<Event> = {
    view,
    start,
    end,
    title: eventCalendarTitle(view, date, options),
    weekdays: [],
    weeks: [],
    days: [],
    firstHour,
  }

  if (view === 'month') {
    const first = startOfWeek(start, locale, weekStart(options.firstDayOfWeek))
    const short = formatter(locale, { weekday: 'short' })
    const whole = formatter(locale, { weekday: 'long' })
    layout.weekdays = Array.from({ length: 7 }, (_, offset) => {
      const day = instant(first.add({ days: offset }))
      return { short: short.format(day), long: whole.format(day) }
    })
    for (let week = first; week.compare(end) <= 0; week = week.add({ weeks: 1 })) {
      const days = Array.from({ length: 7 }, (_, offset) => {
        const day = week.add({ days: offset })
        return day.month === start.month ? day : null
      })
      const rows = laneRow(days, spans)
      layout.weeks.push({
        key: week.toString(),
        days: days.map((day, column) => {
          if (day === null) return null
          const on = rows[column] ?? []
          const lanes = on.reduce((most, { lane }) => Math.max(most, lane + 1), 0)
          const limit =
            lanes > EVENT_CALENDAR_MONTH_LANES
              ? EVENT_CALENDAR_MONTH_LANES - 1
              : EVENT_CALENDAR_MONTH_LANES
          const items = on
            .filter(({ lane }) => lane < limit)
            .map(({ span, lane }) =>
              item(
                span,
                day,
                lane,
                !span.long && span.first.compare(day) === 0
                  ? starts.format(instant(span.event.start))
                  : '',
              ),
            )
          return { ...named(day), count: on.length, items, more: on.length - items.length }
        }),
      })
    }
    return layout
  }

  const days = Array.from({ length: end.compare(start) + 1 }, (_, offset) =>
    start.add({ days: offset }),
  )
  const wholeDays = laneRow(
    days,
    spans.filter((span) => span.long),
  )
  const lanes = wholeDays.reduce(
    (most, day) => day.reduce((deepest, { lane }) => Math.max(deepest, lane + 1), most),
    0,
  )
  const weekday = formatter(locale, { weekday: 'short' })
  layout.days = days.map((day, column) => {
    const allDay = (wholeDays[column] ?? []).map(({ span, lane }) => item(span, day, lane, ''))
    const timed = hoursOf(day, spans, locale)
    return {
      ...named(day),
      weekday: weekday.format(instant(day)),
      count: allDay.length + timed.length,
      allDay,
      lanes,
      timed,
    }
  })
  return layout
}

/**
 * The events of a period an agent reads, in the order the calendar lays them out, each with its
 * times as ISO 8601 text: `2026-07-15T09:30:00`.
 */
export function eventCalendarEvents<Event extends CalendarLayoutEntry>(
  events: readonly Event[],
  range: { start: CalendarDate; end: CalendarDate },
): { id: string; title: string; start: string; end: string; allDay: boolean }[] {
  return events
    .map((event, index) => spanOf(event, index))
    .filter((span) => span.first.compare(range.end) <= 0 && span.last.compare(range.start) >= 0)
    .sort(order)
    .map(({ event }) => ({
      id: event.id,
      title: event.title,
      start: event.start.toString(),
      end: event.end.toString(),
      allDay: event.allDay === true,
    }))
}

/** The view an agent names; throws on any other text, because a person can choose no other. */
export function agentCalendarView(text: string): CalendarLayoutView {
  if (text === 'month' || text === 'week' || text === 'day') return text
  throw new Error(`"${text}" is not a view the calendar shows: month, week or day.`)
}

/**
 * The events a person can choose in a layout: each event drawn that `chooses` says opens or is
 * picked, once, in the order it is first drawn. An event the month does not draw, behind a
 * day's count of more, is not a choice until its day is shown.
 */
export function eventCalendarChoices<Event extends CalendarLayoutEntry>(
  layout: CalendarLayout<Event>,
  chooses: (event: Event) => boolean,
): { id: string; label: string }[] {
  const drawn =
    layout.view === 'month'
      ? layout.weeks.flatMap((week) => week.days.flatMap((day) => day?.items ?? []))
      : layout.days.flatMap((day) => [...day.allDay, ...day.timed])
  const seen = new Set<string>()
  const choices: { id: string; label: string }[] = []
  for (const { event } of drawn) {
    if (seen.has(event.id) || !chooses(event)) continue
    seen.add(event.id)
    choices.push({ id: event.id, label: event.title })
  }
  return choices
}

/* -------------------------------------------------------------------------- */
/* In the document                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Presses the first drawn event with an id, the link or the button a person presses, with its
 * own click, so the calendar's `onSelect`, its router or the browser takes it. Throws for an id
 * no event drawn has.
 */
export function pressEventCalendarEvent(root: Element | null | undefined, id: string): void {
  const found = Array.from(
    root?.querySelectorAll<HTMLElement>('a[data-event-id], button[data-event-id]') ?? [],
  ).find((element) => element.getAttribute('data-event-id') === id)
  if (found === undefined) throw new Error(`No event the calendar shows has the id "${id}".`)
  agentPress(found)
}

/**
 * Scrolls the hours so the given hour is near the top of what the scroller shows, just below
 * its sticky head: the working day on open. The hours are the first element in the scroller marked
 * `data-event-calendar-part="hours"`, whose height is the whole day's. The head sits directly
 * above the hours and sticks over them, so the scroll offset is the hour's place in the hours.
 */
export function revealEventCalendarHour(
  scroller: HTMLElement | null | undefined,
  hour: number,
): void {
  const hours = scroller?.querySelector<HTMLElement>('[data-event-calendar-part="hours"]')
  if (!scroller || !hours) return
  // A quarter of an hour above it, so the hour's label, centred on its line, shows whole.
  scroller.scrollTop = Math.max(0, (hours.offsetHeight * (hour - 0.25)) / 24)
}
