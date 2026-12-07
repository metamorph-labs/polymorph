import { describe, expect, it } from 'vitest'

import { CalendarDate, CalendarDateTime } from '@internationalized/date'

import {
  EVENT_CALENDAR_MONTH_LANES,
  agentCalendarView,
  eventCalendarChoices,
  eventCalendarDate,
  eventCalendarEvents,
  eventCalendarHours,
  eventCalendarKeyDate,
  eventCalendarLayout,
  eventCalendarRange,
  eventCalendarStep,
  eventCalendarTimeOfDay,
  eventCalendarTitle,
  type CalendarLayoutOptions,
} from './event-calendar'

/**
 * EventCalendar's layout, against a fixed today and a fixed locale, so nothing here depends on
 * the day the suite runs or the machine's language. 15 July 2026 is a Wednesday.
 */

const TODAY = new CalendarDate(2026, 7, 15)
const US = { locale: 'en-US', today: TODAY }
const at = (day: number, hour: number, minute = 0) =>
  new CalendarDateTime(2026, 7, day, hour, minute)

const event = (
  id: string,
  start: CalendarDateTime,
  end: CalendarDateTime,
  allDay?: boolean,
): {
  id: string
  title: string
  start: CalendarDateTime
  end: CalendarDateTime
  allDay?: boolean
} => (allDay === undefined ? { id, title: id, start, end } : { id, title: id, start, end, allDay })

describe('the period', () => {
  it('is the month, the locale’s week or the day around the date', () => {
    const range = (view: 'month' | 'week' | 'day', options: CalendarLayoutOptions = US) =>
      Object.values(eventCalendarRange(view, TODAY, options)).map(String)
    expect(range('month')).toEqual(['2026-07-01', '2026-07-31'])
    // A week in the United States starts on Sunday, and in Germany on Monday.
    expect(range('week')).toEqual(['2026-07-12', '2026-07-18'])
    expect(range('week', { ...US, locale: 'de-DE' })).toEqual(['2026-07-13', '2026-07-19'])
    expect(range('week', { ...US, firstDayOfWeek: 1 })).toEqual(['2026-07-13', '2026-07-19'])
    expect(range('day')).toEqual(['2026-07-15', '2026-07-15'])
  })

  it('steps by a month, a week or a day', () => {
    expect(String(eventCalendarStep('month', new CalendarDate(2026, 1, 31), 1))).toBe('2026-02-28')
    expect(String(eventCalendarStep('week', TODAY, -1))).toBe('2026-07-08')
    expect(String(eventCalendarStep('day', TODAY, 1))).toBe('2026-07-16')
  })

  it('is named in the locale’s words', () => {
    expect(eventCalendarTitle('month', TODAY, US)).toBe('July 2026')
    expect(eventCalendarTitle('month', TODAY, { ...US, locale: 'de-DE' })).toBe('Juli 2026')
    expect(eventCalendarTitle('week', TODAY, US)).toMatch(/^Jul 12\s*–\s*18, 2026$/)
    expect(eventCalendarTitle('day', TODAY, US)).toBe('Wednesday, July 15, 2026')
  })
})

describe('the hours and the keys', () => {
  it('labels the hours on the locale’s clock', () => {
    expect(eventCalendarHours('en-US').slice(8, 10)).toEqual(['8 AM', '9 AM'])
    expect(eventCalendarHours('de-DE').slice(8, 10)).toEqual(['08:00', '09:00'])
    expect(eventCalendarHours('en-US')).toHaveLength(24)
  })

  it('reads a date back from its ISO text', () => {
    expect(eventCalendarDate(TODAY.toString())).toEqual(TODAY)
  })

  it('places a time as a fraction of its day', () => {
    expect(eventCalendarTimeOfDay(at(15, 12))).toBe(0.5)
    expect(eventCalendarTimeOfDay(at(15, 6))).toBe(0.25)
  })

  it('moves the focused day by a day, a week, a month and to the week’s edges', () => {
    const key = (name: string, rtl = false) =>
      String(eventCalendarKeyDate(name, TODAY, { ...US, rtl }))
    expect(key('ArrowRight')).toBe('2026-07-16')
    expect(key('ArrowRight', true)).toBe('2026-07-14')
    expect(key('ArrowLeft')).toBe('2026-07-14')
    expect(key('ArrowDown')).toBe('2026-07-22')
    expect(key('ArrowUp')).toBe('2026-07-08')
    expect(key('PageDown')).toBe('2026-08-15')
    expect(key('PageUp')).toBe('2026-06-15')
    expect(key('Home')).toBe('2026-07-12')
    expect(key('End')).toBe('2026-07-18')
    expect(eventCalendarKeyDate('Enter', TODAY, US)).toBeNull()
  })
})

describe('the month', () => {
  it('draws the month’s days in weeks, with the neighbouring months’ days left empty', () => {
    const layout = eventCalendarLayout('month', TODAY, [], US)
    expect(layout.weekdays.map((day) => day.short)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ])
    expect(layout.weeks).toHaveLength(5)
    // 1 July 2026 is a Wednesday.
    expect(layout.weeks[0]?.days.slice(0, 3)).toEqual([null, null, null])
    const today = layout.weeks[2]?.days[3]
    expect(today?.key).toBe('2026-07-15')
    expect(today?.today).toBe(true)
    expect(today?.label).toBe('Wednesday, July 15, 2026')
  })

  it('keeps an event that spans days in one lane across them', () => {
    const layout = eventCalendarLayout(
      'month',
      TODAY,
      [
        event('monday', at(13, 0), at(13, 0), true),
        event('offsite', at(13, 0), at(15, 0), true),
        event('standup', at(14, 9), at(14, 9, 15)),
      ],
      US,
    )
    const week = layout.weeks[2]?.days ?? []
    const lanes = (column: number) =>
      week[column]?.items.map((placed) => `${placed.event.id}:${placed.lane}`)
    // The longer event is laid out first on the day both start.
    expect(lanes(1)).toEqual(['offsite:0', 'monday:1'])
    expect(lanes(2)).toEqual(['offsite:0', 'standup:1'])
    expect(lanes(3)).toEqual(['offsite:0'])
    const offsite = week[2]?.items[0]
    expect([offsite?.before, offsite?.after]).toEqual([true, true])
    expect(week[2]?.items[1]?.time).toBe('9:00 AM')
  })

  it('draws one lane fewer on a day with more events than fit, and counts the rest', () => {
    const many = Array.from({ length: EVENT_CALENDAR_MONTH_LANES + 2 }, (_, at) =>
      event(
        `e${at}`,
        new CalendarDateTime(2026, 7, 15, 9 + at),
        new CalendarDateTime(2026, 7, 15, 10 + at),
      ),
    )
    const day = eventCalendarLayout('month', TODAY, many, US).weeks[2]?.days[3]
    expect(day?.count).toBe(5)
    expect(day?.items).toHaveLength(EVENT_CALENDAR_MONTH_LANES - 1)
    expect(day?.more).toBe(3)
  })

  it('lays out only the events the period holds', () => {
    const layout = eventCalendarLayout(
      'month',
      TODAY,
      [event('june', new CalendarDateTime(2026, 6, 30, 9), new CalendarDateTime(2026, 6, 30, 10))],
      US,
    )
    expect(layout.weeks.flatMap((week) => week.days.flatMap((day) => day?.items ?? []))).toEqual([])
  })
})

describe('the week and the day', () => {
  it('draws a timed event on the hours, and an event of a day or longer above them', () => {
    const layout = eventCalendarLayout(
      'week',
      TODAY,
      [
        event('review', at(15, 9), at(15, 10, 30)),
        event('trip', at(14, 0), at(16, 0), true),
        event('on call', at(15, 8), at(16, 8)),
      ],
      US,
    )
    const wednesday = layout.days[3]
    expect(wednesday?.key).toBe('2026-07-15')
    expect(wednesday?.weekday).toBe('Wed')
    expect(wednesday?.allDay.map((placed) => placed.event.id)).toEqual(['trip', 'on call'])
    expect(wednesday?.lanes).toBe(2)
    expect(wednesday?.count).toBe(3)
    const review = wednesday?.timed[0]
    expect(review?.top).toBe(9 / 24)
    expect(review?.height).toBe(1.5 / 24)
    expect(review?.time).toMatch(/^9:00\s*–\s*10:30\s*AM$/)
  })

  it('shares the width among events that overlap, and gives it back after them', () => {
    const layout = eventCalendarLayout(
      'day',
      TODAY,
      [
        event('a', at(15, 9), at(15, 11)),
        event('b', at(15, 10), at(15, 11)),
        event('c', at(15, 10, 30), at(15, 12)),
        event('d', at(15, 13), at(15, 14)),
      ],
      US,
    )
    const placed = layout.days[0]?.timed.map(
      ({ event: { id }, column, columns }) => `${id} ${column}/${columns}`,
    )
    expect(placed).toEqual(['a 0/3', 'b 1/3', 'c 2/3', 'd 0/1'])
  })

  it('draws an event that crosses midnight on both days, and one that ends at midnight on one', () => {
    const layout = eventCalendarLayout(
      'week',
      TODAY,
      [event('late', at(15, 22), at(16, 2)), event('evening', at(16, 20), at(17, 0))],
      US,
    )
    const [wednesday, thursday, friday] = layout.days.slice(3, 6)
    expect(wednesday?.timed[0]).toMatchObject({ top: 22 / 24, height: 2 / 24, after: true })
    expect(thursday?.timed.map((placed) => placed.event.id)).toEqual(['late', 'evening'])
    expect(thursday?.timed[0]).toMatchObject({ top: 0, height: 2 / 24, before: true })
    expect(friday?.timed).toEqual([])
  })

  it('opens the hours at eight, or at the first event’s hour when it is earlier', () => {
    expect(eventCalendarLayout('day', TODAY, [], US).firstHour).toBe(8)
    expect(
      eventCalendarLayout('day', TODAY, [event('early', at(15, 6), at(15, 7))], US).firstHour,
    ).toBe(6)
    expect(
      eventCalendarLayout('day', TODAY, [event('late', at(15, 14), at(15, 15))], US).firstHour,
    ).toBe(8)
  })
})

describe('what an agent reads', () => {
  const events = [
    { ...event('review', at(15, 9), at(15, 10)), href: '/review' },
    event('lunch', at(15, 12), at(15, 13)),
    event('trip', at(14, 0), at(16, 0), true),
    event('august', new CalendarDateTime(2026, 8, 3, 9), new CalendarDateTime(2026, 8, 3, 10)),
  ]

  it('reads the period’s events in layout order, with ISO times', () => {
    expect(eventCalendarEvents(events, { start: TODAY, end: TODAY })).toEqual([
      {
        id: 'trip',
        title: 'trip',
        start: '2026-07-14T00:00:00',
        end: '2026-07-16T00:00:00',
        allDay: true,
      },
      {
        id: 'review',
        title: 'review',
        start: '2026-07-15T09:00:00',
        end: '2026-07-15T10:00:00',
        allDay: false,
      },
      {
        id: 'lunch',
        title: 'lunch',
        start: '2026-07-15T12:00:00',
        end: '2026-07-15T13:00:00',
        allDay: false,
      },
    ])
  })

  it('chooses among the events drawn that a person can press, each once', () => {
    const layout = eventCalendarLayout('week', TODAY, events, US)
    expect(eventCalendarChoices(layout, (each) => 'href' in each)).toEqual([
      { id: 'review', label: 'review' },
    ])
    expect(eventCalendarChoices(layout, () => true).map((choice) => choice.id)).toEqual([
      'trip',
      'review',
      'lunch',
    ])
  })

  it('takes a view by its name and refuses any other text', () => {
    for (const view of ['month', 'week', 'day'] as const) expect(agentCalendarView(view)).toBe(view)
    for (const text of ['Month', 'year', 'agenda', '']) {
      expect(() => agentCalendarView(text), text).toThrow('is not a view the calendar shows')
    }
  })
})
