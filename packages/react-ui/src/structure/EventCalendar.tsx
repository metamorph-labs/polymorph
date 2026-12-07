'use client'

import type { CalendarDate, CalendarDateTime } from '@internationalized/date'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { useLocale } from 'react-aria'

import {
  agentCalendarView,
  dataFlag,
  eventCalendarChoices,
  eventCalendarEvents,
  eventCalendarHours,
  eventCalendarKeyDate,
  eventCalendarLayout,
  eventCalendarNow,
  eventCalendarStep,
  eventCalendarTimeOfDay,
  eventCalendarToday,
  memberAttr,
  pressEventCalendarEvent,
  revealEventCalendarHour,
  useAgentMember,
  type CalendarLayoutItem,
} from '@polymorph/react'
import styles from '@polymorph/recipes/structure/event-calendar.module.css'
import { Button } from '../controls/Button'
import type { FirstDayOfWeek } from '../controls/Calendar'
import { routeClick } from '../controls/navigate'
import { SegmentedControl } from '../controls/SegmentedControl'
import { Spinner } from './Spinner'

/**
 * Events laid out on the days and hours they fall on (`design/components/event-calendar.md`).
 * A team's schedule, bookings, a content calendar and shifts are such events.
 *
 * It is not Calendar, which is a month grid a person picks one date from and which shows no
 * events, and it is not Timeline, which lists dated events in a column with no grid. A person
 * reads the calendar, moves between periods and views, and chooses an event.
 *
 * Every date is `@internationalized/date`'s, as Calendar's are. An event's times are wall-clock
 * `CalendarDateTime` values with no time zone, as DatePicker's datetime is, so the calendar
 * draws them as given. The engine lays the period out (`eventCalendarLayout`), so every
 * framework's calendar places each event in the same place.
 */

export type EventCalendarView = 'month' | 'week' | 'day'

/** Emphasis only. The title says what the event is; `neutral` is the rest tone. */
export type EventCalendarTone = 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'

export interface EventCalendarEvent {
  /** Stable across renders: the event's identity for `onSelect` and for an agent. */
  id: string
  /** What the event is, in the product's words; its name for every reader. */
  title: string
  /** When it starts, on the reader's wall clock. */
  start: CalendarDateTime
  /** When it ends; an end at midnight ends the day before. With `allDay`, the last day it covers. */
  end: CalendarDateTime
  /** Covers whole days, from `start`'s date to `end`'s, both included, and has no time. */
  allDay?: boolean
  tone?: EventCalendarTone
  /** The event opens its detail: it is a link, and a router takes it through `onNavigate`. */
  href?: string
}

/** The words the calendar writes itself. Pass all of them or none. */
export interface EventCalendarMessages {
  /** The command that shows the period that holds today. */
  today: string
  previousMonth: string
  nextMonth: string
  previousWeek: string
  nextWeek: string
  previousDay: string
  nextDay: string
  /** The view switch's name. */
  view: string
  month: string
  week: string
  day: string
  /** The name of a day's list of events that last the whole day. */
  allDay: string
  /** How many events a day holds, said after its date: "3 events". */
  events: (count: number) => string
  /** The events a day of the month holds and does not draw: "2 more". */
  more: (count: number) => string
  /** The spinner's name while `loading`. */
  loading: string
}

const EVENT_CALENDAR_MESSAGES: EventCalendarMessages = {
  today: 'Today',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousWeek: 'Previous week',
  nextWeek: 'Next week',
  previousDay: 'Previous day',
  nextDay: 'Next day',
  view: 'View',
  month: 'Month',
  week: 'Week',
  day: 'Day',
  allDay: 'All day',
  events: (count) => (count === 0 ? 'no events' : count === 1 ? '1 event' : `${count} events`),
  more: (count) => `${count} more`,
  loading: 'Loading events',
}

export interface EventCalendarProps {
  /** The events to draw. The calendar draws those that fall in the period it shows. */
  events: EventCalendarEvent[]
  /** The calendar's accessible name, such as "Team schedule". */
  label: string
  /** The month grid, a week of hours, or one day's. */
  view?: EventCalendarView
  defaultView?: EventCalendarView
  onViewChange?: (view: EventCalendarView) => void
  /** The day the period is shown around, and the month's focused day. Defaults to today. */
  date?: CalendarDate
  defaultDate?: CalendarDate
  onDateChange?: (date: CalendarDate) => void
  /** An event without an `href` is picked: it is a button, and this receives its id. */
  onSelect?: (id: string) => void
  /** The app's router, for every event with an `href`, as on Link. */
  onNavigate?: (href: string) => void
  /** The events of the period are on their way: the calendar is busy and says so. */
  loading?: boolean
  /** Names the period, the days and the hours, and decides the week's first day and the clock. */
  locale?: string
  /** Overrides the locale's first day of the week. */
  firstDayOfWeek?: FirstDayOfWeek
  messages?: EventCalendarMessages
}

const VIEWS: readonly EventCalendarView[] = ['month', 'week', 'day']

/** Whether the calendar is hydrated: false in a server render and while hydrating, as Countdown reads it. */
const subscribeNothing = () => () => {}
const inBrowser = () => true
const onServer = () => false

/** The custom properties a drawn event's place is written in, which the recipe reads. */
const placeOf = (item: CalendarLayoutItem<EventCalendarEvent>, hours: boolean): CSSProperties => {
  const place: Record<string, number> = hours
    ? {
        '--pm-event-calendar-top': item.top,
        '--pm-event-calendar-length': item.height,
        '--pm-event-calendar-column': item.column,
        '--pm-event-calendar-columns': item.columns,
      }
    : { '--pm-event-calendar-lane': item.lane + 1 }
  return place as CSSProperties
}

export function EventCalendar({
  events,
  label,
  view: viewProp,
  defaultView = 'month',
  onViewChange,
  date: dateProp,
  defaultDate,
  onDateChange,
  onSelect,
  onNavigate,
  loading = false,
  locale: localeProp,
  firstDayOfWeek,
  messages = EVENT_CALENDAR_MESSAGES,
}: EventCalendarProps) {
  const { locale: appLocale } = useLocale()
  const locale = localeProp ?? appLocale
  const [ownView, setOwnView] = useState<EventCalendarView>(defaultView)
  const view = viewProp ?? ownView
  const [ownDate, setOwnDate] = useState<CalendarDate>(() => defaultDate ?? eventCalendarToday())
  const date = dateProp ?? ownDate
  const dateKey = date.toString()
  // Read once for the whole render, so every day agrees on which one is today.
  const layout = eventCalendarLayout(view, date, events, {
    locale,
    firstDayOfWeek,
    today: eventCalendarToday(),
  })
  const hours = useMemo(() => eventCalendarHours(locale), [locale])

  /*
   * The current time, read once the calendar is hydrated and again each minute while the hours
   * are drawn. A server render has no clock of the reader's, so it draws no current-time line.
   */
  const hydrated = useSyncExternalStore(subscribeNothing, inBrowser, onServer)
  const [, setMinutes] = useState(0)
  useEffect(() => {
    if (view === 'month') return
    const timer = setInterval(() => setMinutes((minutes) => minutes + 1), 60_000)
    return () => clearInterval(timer)
  }, [view])
  const nowAt = hydrated && view !== 'month' ? eventCalendarTimeOfDay(eventCalendarNow()) : null

  const changeView = (next: EventCalendarView) => {
    if (next === view) return
    setOwnView(next)
    onViewChange?.(next)
  }
  const changeDate = (next: CalendarDate) => {
    if (next.compare(date) === 0) return
    setOwnDate(next)
    onDateChange?.(next)
  }
  const step = (by: number) => changeDate(eventCalendarStep(view, date, by))
  const openDay = (day: CalendarDate) => {
    changeDate(day)
    changeView('day')
  }

  /*
   * A key that moves the month's focused day changes the date, and focus follows it once the
   * day is drawn, in the next month when the key left this one.
   */
  const grid = useRef<HTMLTableElement>(null)
  const moving = useRef(false)
  useEffect(() => {
    if (!moving.current) return
    moving.current = false
    grid.current
      ?.querySelector<HTMLElement>(`[data-event-calendar-part="day"][data-date="${dateKey}"]`)
      ?.focus()
  }, [dateKey])
  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const next = eventCalendarKeyDate(event.key, date, {
      locale,
      firstDayOfWeek,
      rtl: getComputedStyle(event.currentTarget).direction === 'rtl',
    })
    if (next === null) return
    event.preventDefault()
    moving.current = true
    changeDate(next)
  }

  // The hours open at the working day, each time a view of hours or its period is shown.
  const scroller = useRef<HTMLDivElement>(null)
  const period = layout.start.toString()
  const { firstHour } = layout
  useEffect(() => {
    if (view !== 'month') revealEventCalendarHour(scroller.current, firstHour)
  }, [view, period, firstHour])

  /*
   * The spec's `agent` fence. An agent reads the view, the period, its events and the events a
   * person can press, moves the period, switches the view and chooses an event, each through
   * the calendar's own handlers. The header's Buttons and view switch are the calendar's own
   * parts, so the calendar withholds them.
   */
  const root = useRef<HTMLElement>(null)
  const header = useRef<HTMLDivElement>(null)
  const chooses = (event: EventCalendarEvent) => event.href !== undefined || onSelect !== undefined
  useAgentMember({
    member: 'EventCalendar',
    element: () => root.current,
    state: () => ({
      view,
      start: layout.start.toString(),
      end: layout.end.toString(),
      events: eventCalendarEvents(events, layout),
      items: eventCalendarChoices(layout, chooses),
    }),
    actions: {
      previous: () => step(-1),
      next: () => step(1),
      today: () => changeDate(eventCalendarToday()),
      view: { argument: 'text', run: (text) => changeView(agentCalendarView(text)) },
      choose: { argument: 'id', run: (id) => pressEventCalendarEvent(root.current, id) },
    },
    withholds: () => header.current,
  })

  const named = (day: { label: string; count: number }) =>
    `${day.label}, ${messages.events(day.count)}`

  /** One drawn event: a link, a button, or text when it neither opens nor is picked. */
  const drawEvent = (
    item: CalendarLayoutItem<EventCalendarEvent>,
    hours: boolean,
    stop: boolean,
  ) => {
    const { event } = item
    const shared = {
      className: styles.event,
      'data-event-calendar-part': 'event',
      'data-event-id': event.id,
      'data-tone': event.tone === undefined || event.tone === 'neutral' ? undefined : event.tone,
      ...dataFlag('before', item.before),
      ...dataFlag('after', item.after),
    }
    // On the hours the title leads and the time follows it, as in Timeline. A month's line is
    // the start time, then the title, as a calendar's line is read.
    const words = hours ? (
      <>
        <span className={styles.title}>{event.title}</span>
        {item.time === '' ? null : <span className={styles.time}>{item.time}</span>}
      </>
    ) : (
      <>
        {item.time === '' ? null : <span className={styles.time}>{item.time}</span>}
        <span className={styles.title}>{event.title}</span>
      </>
    )
    if (event.href !== undefined) {
      return (
        <a
          {...shared}
          href={event.href}
          tabIndex={stop ? undefined : -1}
          onClick={routeClick(event.href, onNavigate)}
        >
          {words}
        </a>
      )
    }
    if (onSelect !== undefined) {
      return (
        <button
          {...shared}
          type="button"
          tabIndex={stop ? undefined : -1}
          onClick={() => onSelect(event.id)}
        >
          {words}
        </button>
      )
    }
    return <span {...shared}>{words}</span>
  }

  const previousLabel =
    view === 'month'
      ? messages.previousMonth
      : view === 'week'
        ? messages.previousWeek
        : messages.previousDay
  const nextLabel =
    view === 'month' ? messages.nextMonth : view === 'week' ? messages.nextWeek : messages.nextDay

  return (
    <section
      ref={root}
      className={styles.root}
      aria-label={label}
      data-view={view}
      {...memberAttr('EventCalendar')}
    >
      <div ref={header} className={styles.header}>
        {/* Live, because the days below cannot announce a new period themselves. */}
        <span className={styles.period} aria-live="polite">
          {layout.title}
        </span>
        {loading ? <Spinner size="sm" label={messages.loading} /> : null}
        <div className={styles.controls}>
          <div className={styles.nav}>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={messages.today}
              onClick={() => changeDate(eventCalendarToday())}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="previous"
              label={previousLabel}
              onClick={() => step(-1)}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="next"
              label={nextLabel}
              onClick={() => step(1)}
            />
          </div>
          <SegmentedControl
            size="sm"
            label={messages.view}
            value={view}
            options={VIEWS.map((each) => ({ value: each, label: messages[each] }))}
            onChange={(next) => changeView(agentCalendarView(next))}
          />
        </div>
      </div>

      {view === 'month' ? (
        <table
          ref={grid}
          role="grid"
          className={styles.month}
          aria-label={layout.title}
          aria-busy={loading ? 'true' : undefined}
          onKeyDown={keyDown}
        >
          <thead>
            <tr>
              {layout.weekdays.map((weekday) => (
                // The short name on screen, the long one as the column's name.
                <th key={weekday.long} scope="col" aria-label={weekday.long}>
                  {weekday.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {layout.weeks.map((week) => (
              <tr key={week.key}>
                {week.days.map((day, column) =>
                  day === null ? (
                    // A day of a neighbouring month: the cell only holds the column, as Calendar's.
                    <td key={`${week.key}-${column}`} className={styles.outside} />
                  ) : (
                    <td
                      key={day.key}
                      role="gridcell"
                      className={styles.cell}
                      {...dataFlag('today', day.today)}
                    >
                      {/* The day's one control. Its target covers the cell, under the events,
                          so a press anywhere else in the day opens it. */}
                      <button
                        type="button"
                        className={styles.day}
                        data-event-calendar-part="day"
                        data-date={day.key}
                        tabIndex={day.key === dateKey ? 0 : -1}
                        aria-label={named(day)}
                        aria-current={day.today ? 'date' : undefined}
                        onFocus={() => changeDate(day.date)}
                        onClick={() => openDay(day.date)}
                      >
                        {day.day}
                      </button>
                      {day.count > 0 ? <span className={styles.mark} aria-hidden="true" /> : null}
                      {day.items.length > 0 ? (
                        <ol className={styles.lanes}>
                          {day.items.map((item) => (
                            <li key={item.key} className={styles.lane} style={placeOf(item, false)}>
                              {drawEvent(item, false, day.key === dateKey)}
                            </li>
                          ))}
                        </ol>
                      ) : null}
                      {day.more > 0 ? (
                        // The day's name says how many events it holds, so this is for the eye.
                        <span className={styles.more} aria-hidden="true">
                          {messages.more(day.more)}
                        </span>
                      ) : null}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div
          ref={scroller}
          className={styles.hours}
          data-days={layout.days.length}
          aria-busy={loading ? 'true' : undefined}
        >
          {/* The hour labels are for the eye: each event says its own time. */}
          <div className={styles.gutter} aria-hidden="true">
            <span className={styles.corner} />
            <span className={styles.clock} data-event-calendar-part="hours">
              {hours.map((hour, at) => (
                <span key={at} className={styles.hour}>
                  {at === 0 ? null : hour}
                </span>
              ))}
            </span>
          </div>
          {layout.days.map((day) => (
            <div
              key={day.key}
              role="group"
              className={styles.column}
              aria-label={named(day)}
              aria-current={day.today ? 'date' : undefined}
              {...dataFlag('today', day.today)}
            >
              <div className={styles.head}>
                {view === 'week' ? (
                  <button
                    type="button"
                    className={styles.heading}
                    data-event-calendar-part="heading"
                    aria-label={day.label}
                    onClick={() => openDay(day.date)}
                  >
                    <span className={styles.weekday}>{day.weekday}</span>
                    <span className={styles.number}>{day.day}</span>
                  </button>
                ) : (
                  <span className={styles.heading} aria-hidden="true">
                    <span className={styles.weekday}>{day.weekday}</span>
                    <span className={styles.number}>{day.day}</span>
                  </span>
                )}
                {day.allDay.length > 0 ? (
                  <ol
                    className={styles.lanes}
                    aria-label={messages.allDay}
                    style={{ '--pm-event-calendar-lanes': day.lanes } as CSSProperties}
                  >
                    {day.allDay.map((item) => (
                      <li key={item.key} className={styles.lane} style={placeOf(item, false)}>
                        {drawEvent(item, false, true)}
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
              <div className={styles.body}>
                {day.timed.length > 0 ? (
                  <ol className={styles.timed}>
                    {day.timed.map((item) => (
                      <li key={item.key} className={styles.slot} style={placeOf(item, true)}>
                        {drawEvent(item, true, true)}
                      </li>
                    ))}
                  </ol>
                ) : null}
                {day.today && nowAt !== null ? (
                  <span
                    className={styles.now}
                    aria-hidden="true"
                    style={{ '--pm-event-calendar-top': nowAt } as CSSProperties}
                  />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
