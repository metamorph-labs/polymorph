'use client'

import { CalendarDate, CalendarDateTime } from '@internationalized/date'

import { type ComponentStates } from '@polymorph/react'
import { EventCalendar, type EventCalendarEvent, type EventCalendarMessages } from './EventCalendar'

/**
 * States fixture, from `design/components/event-calendar.md`'s States table.
 *
 * Every entry but "today" shows July 2026 around Wednesday the 15th, so a gallery cell does not
 * change with the day it is drawn. The "today" entry shows the reader's own month.
 */

const JULY = new CalendarDate(2026, 7, 15)
const at = (day: number, hour: number, minute = 0) =>
  new CalendarDateTime(2026, 7, day, hour, minute)

/** A team's July: an offsite over three days, meetings, a deadline and a launch. */
const SCHEDULE: EventCalendarEvent[] = [
  { id: 'planning', title: 'Sprint planning', start: at(6, 10), end: at(6, 11, 30) },
  {
    id: 'offsite',
    title: 'Team offsite',
    start: at(13, 0),
    end: at(15, 0),
    allDay: true,
    tone: 'accent',
  },
  { id: 'standup', title: 'Standup', start: at(14, 9, 30), end: at(14, 9, 45) },
  { id: 'review', title: 'Design review', start: at(15, 10), end: at(15, 11, 30), tone: 'info' },
  { id: 'interview', title: 'Interview: Ada Okonkwo', start: at(15, 11), end: at(15, 12) },
  { id: 'launch', title: 'Launch', start: at(16, 14), end: at(16, 15), tone: 'success' },
  {
    id: 'report',
    title: 'Quarter report due',
    start: at(17, 0),
    end: at(17, 0),
    allDay: true,
    tone: 'warning',
  },
  { id: 'incident', title: 'Incident review', start: at(17, 15), end: at(17, 16), tone: 'danger' },
  { id: 'retro', title: 'Retrospective', start: at(24, 16), end: at(24, 17) },
]

/** Five events on the 22nd, more than a day of the month draws. */
const BUSY: EventCalendarEvent[] = [
  ...SCHEDULE,
  ...['Standup', 'Pairing', 'Customer call', 'Lunch with Sam', 'Release check'].map(
    (title, index) => ({
      id: `busy-${index}`,
      title,
      start: at(22, 9 + index * 2),
      end: at(22, 10 + index * 2),
    }),
  ),
]

/** The schedule with every event opening its own page. */
const LINKED: EventCalendarEvent[] = SCHEDULE.map((event) => ({
  ...event,
  href: `#events/${event.id}`,
}))

const GERMAN: EventCalendarMessages = {
  today: 'Heute',
  previousMonth: 'Vorheriger Monat',
  nextMonth: 'Nächster Monat',
  previousWeek: 'Vorherige Woche',
  nextWeek: 'Nächste Woche',
  previousDay: 'Vorheriger Tag',
  nextDay: 'Nächster Tag',
  view: 'Ansicht',
  month: 'Monat',
  week: 'Woche',
  day: 'Tag',
  allDay: 'Ganztägig',
  events: (count) => (count === 1 ? '1 Termin' : `${count} Termine`),
  more: (count) => `${count} weitere`,
  loading: 'Termine werden geladen',
}

const choose = () => {}

export const states: ComponentStates = {
  component: 'EventCalendar',

  entries: [
    {
      name: 'a month of events',
      render: () => (
        <EventCalendar
          label="Team schedule"
          events={SCHEDULE}
          defaultDate={JULY}
          onSelect={choose}
        />
      ),
      expect: { 'aria-label': 'Team schedule', 'data-view': 'month' },
    },
    {
      name: 'a day with more events than fit',
      render: () => (
        <EventCalendar
          label="Team schedule"
          events={BUSY}
          defaultDate={new CalendarDate(2026, 7, 22)}
          onSelect={choose}
        />
      ),
      expect: { 'data-view': 'month' },
    },
    {
      name: 'a week of events',
      render: () => (
        <EventCalendar
          label="Team schedule"
          events={SCHEDULE}
          defaultView="week"
          defaultDate={JULY}
          onSelect={choose}
        />
      ),
      expect: { 'data-view': 'week' },
    },
    {
      name: 'a day of events',
      render: () => (
        <EventCalendar
          label="Team schedule"
          events={SCHEDULE}
          defaultView="day"
          defaultDate={JULY}
          onSelect={choose}
        />
      ),
      expect: { 'data-view': 'day' },
    },
    {
      name: 'events that open their detail',
      render: () => (
        <EventCalendar
          label="Team schedule"
          events={LINKED}
          defaultView="week"
          defaultDate={JULY}
        />
      ),
      expect: { 'data-view': 'week' },
    },
    {
      name: 'events that are only read',
      render: () => <EventCalendar label="Team schedule" events={SCHEDULE} defaultDate={JULY} />,
    },
    {
      name: 'today — the reader’s own month',
      render: () => <EventCalendar label="Team schedule" events={[]} />,
    },
    {
      name: 'loading',
      render: () => <EventCalendar label="Team schedule" events={[]} defaultDate={JULY} loading />,
    },
    {
      name: 'empty — a week with no events',
      render: () => (
        <EventCalendar label="Team schedule" events={[]} defaultView="week" defaultDate={JULY} />
      ),
    },
    {
      name: 'another locale',
      render: () => (
        <EventCalendar
          label="Teamkalender"
          events={SCHEDULE}
          defaultView="week"
          defaultDate={JULY}
          locale="de-DE"
          messages={GERMAN}
          onSelect={choose}
        />
      ),
    },
  ],

  /*
   * The pointer and focus states, a press, today in a period a fixed fixture cannot reach, an
   * event that continues across days, and every tone, each proved to have a recipe and not only
   * a type. `neutral` is the rest tone and sets no attribute.
   */
  requiredSelectors: [
    ':hover',
    ':active',
    ':focus-visible',
    '[data-today]',
    '[data-before]',
    '[data-after]',
    '[data-tone="accent"]',
    '[data-tone="info"]',
    '[data-tone="success"]',
    '[data-tone="warning"]',
    '[data-tone="danger"]',
  ],
}
