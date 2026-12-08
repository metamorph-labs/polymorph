import { CalendarDateTime } from '@internationalized/date'
import { cleanup, render, screen, within } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { installTestTheme } from '@polymorph/engine/testing'
import { EventCalendar, type EventCalendarEvent, type EventCalendarProps } from './EventCalendar'

/**
 * EventCalendar in a real browser: the grid's keys and focus, where events are drawn, the
 * current-time line, the hours' scroll and the phone-width forms, which only layout and real
 * focus can show.
 *
 * Every test pins today to Wednesday 15 July 2026 at 10:30 and names its locale, so nothing
 * depends on the day the suite runs or the machine's language. Only `Date` is faked, so the
 * browser's own timers still run.
 */

beforeAll(installTestTheme)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 6, 15, 10, 30))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = (day: number, hour: number, minute = 0) =>
  new CalendarDateTime(2026, 7, day, hour, minute)

const SCHEDULE: EventCalendarEvent[] = [
  {
    id: 'offsite',
    title: 'Team offsite',
    start: at(13, 0),
    end: at(15, 0),
    allDay: true,
    tone: 'accent',
  },
  { id: 'standup', title: 'Standup', start: at(14, 9, 30), end: at(14, 9, 45) },
  { id: 'review', title: 'Design review', start: at(15, 10), end: at(15, 12), tone: 'info' },
  { id: 'interview', title: 'Interview', start: at(15, 11), end: at(15, 12) },
  { id: 'launch', title: 'Launch', start: at(16, 14), end: at(16, 15), tone: 'success' },
]

function calendar(props: Partial<EventCalendarProps> = {}) {
  render(<EventCalendar label="Team schedule" events={SCHEDULE} locale="en-US" {...props} />)
  return screen.getByRole('region', { name: 'Team schedule' })
}

const day = (iso: string) =>
  document.querySelector<HTMLElement>(`[data-event-calendar-part="day"][data-date="${iso}"]`)

const events = (root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-event-calendar-part="event"]'))

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<EventCalendarProps>(true)
  })
})

describe('the month', () => {
  it('is a grid named by its month, opening on today', () => {
    calendar()
    expect(screen.getByRole('grid', { name: 'July 2026' })).toBeTruthy()
    const today = day('2026-07-15') as HTMLElement
    expect(today.getAttribute('aria-current')).toBe('date')
    expect(today.tabIndex).toBe(0)
    expect(day('2026-07-16')?.tabIndex).toBe(-1)
  })

  it('names each day by its date and how many events it holds', () => {
    calendar()
    expect(day('2026-07-15')?.getAttribute('aria-label')).toBe('Wednesday, July 15, 2026, 3 events')
    expect(day('2026-07-16')?.getAttribute('aria-label')).toBe('Thursday, July 16, 2026, 1 event')
    expect(day('2026-07-20')?.getAttribute('aria-label')).toBe('Monday, July 20, 2026, no events')
  })

  it('draws an event that spans days on each of them, in one lane', () => {
    calendar()
    const offsite = events().filter((event) => event.getAttribute('data-event-id') === 'offsite')
    expect(offsite).toHaveLength(3)
    // The same lane: each copy sits at the same height above its day's number.
    const offsets = offsite.map(
      (event) =>
        event.getBoundingClientRect().top - (event.closest('td')?.getBoundingClientRect().top ?? 0),
    )
    expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(1)
    expect(offsite[0]?.hasAttribute('data-after')).toBe(true)
    expect(offsite[1]?.hasAttribute('data-before')).toBe(true)
  })

  it('draws two lanes of a day that has more events than three, and says how many more', () => {
    const busy = ['A', 'B', 'C', 'D', 'E'].map((title, index) => ({
      id: title,
      title,
      start: at(22, 9 + index),
      end: at(22, 10 + index),
    }))
    calendar({ events: busy })
    const cell = day('2026-07-22')?.closest('td') as HTMLElement
    expect(events(cell)).toHaveLength(2)
    expect(cell.textContent).toContain('3 more')
    expect(day('2026-07-22')?.getAttribute('aria-label')).toContain('5 events')
  })

  it('moves the focused day by a day and a week with the arrows, and by a month with Page Down', async () => {
    const onDateChange = vi.fn()
    calendar({ onDateChange })
    ;(day('2026-07-15') as HTMLElement).focus()
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(document.activeElement).toBe(day('2026-07-16')))
    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(document.activeElement).toBe(day('2026-07-23')))
    await userEvent.keyboard('{ArrowLeft}')
    await vi.waitFor(() => expect(document.activeElement).toBe(day('2026-07-22')))
    await userEvent.keyboard('{PageDown}')
    await vi.waitFor(() => expect(document.activeElement).toBe(day('2026-08-22')))
    expect(screen.getByRole('grid', { name: 'August 2026' })).toBeTruthy()
    expect(String(onDateChange.mock.lastCall?.[0])).toBe('2026-08-22')
    expect(day('2026-08-22')?.tabIndex).toBe(0)
  })

  it('opens a day in the day view when the day is pressed', async () => {
    const onViewChange = vi.fn()
    calendar({ onViewChange })
    ;(day('2026-07-16') as HTMLElement).focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(onViewChange).toHaveBeenCalledWith('day'))
    expect(screen.getByRole('region').getAttribute('data-view')).toBe('day')
    expect(screen.getByText('Thursday, July 16, 2026')).toBeTruthy()
  })

  it.skipIf(TAB_PASSES_BUTTONS)(
    'makes only the focused day’s events tab stops, after the day',
    async () => {
      calendar({ onSelect: () => {} })
      ;(day('2026-07-15') as HTMLElement).focus()
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement?.getAttribute('data-event-id')).toBe('offsite')
      await userEvent.keyboard('{Tab}')
      expect(document.activeElement?.getAttribute('data-event-id')).toBe('review')
      const other = events().find((event) => event.getAttribute('data-event-id') === 'launch')
      expect(other?.tabIndex).toBe(-1)
    },
  )
})

describe('the header', () => {
  it('names the period in a live region and moves it with its Buttons', async () => {
    const onDateChange = vi.fn()
    calendar({ onDateChange })
    const header = screen.getByRole('region')
    const period = header.querySelector('[aria-live="polite"]') as HTMLElement
    expect(period.textContent).toBe('July 2026')
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }))
    await vi.waitFor(() => expect(period.textContent).toBe('August 2026'))
    await userEvent.click(screen.getByRole('button', { name: 'Today' }))
    await vi.waitFor(() => expect(period.textContent).toBe('July 2026'))
    expect(onDateChange.mock.calls.map(([date]) => String(date))).toEqual([
      '2026-08-15',
      '2026-07-15',
    ])
  })

  it('switches the view, and follows a controlled view', async () => {
    const onViewChange = vi.fn()
    const { rerender } = render(
      <EventCalendar
        label="Team schedule"
        events={SCHEDULE}
        locale="en-US"
        view="month"
        onViewChange={onViewChange}
      />,
    )
    await userEvent.click(screen.getByRole('radio', { name: 'Week' }))
    expect(onViewChange).toHaveBeenCalledWith('week')
    // Controlled: the view stays until the caller passes the new one.
    expect(screen.getByRole('region').getAttribute('data-view')).toBe('month')
    rerender(
      <EventCalendar
        label="Team schedule"
        events={SCHEDULE}
        locale="en-US"
        view="week"
        onViewChange={onViewChange}
      />,
    )
    expect(screen.getByRole('region').getAttribute('data-view')).toBe('week')
    expect(screen.getByRole('button', { name: 'Next week' })).toBeTruthy()
  })

  it('is busy while loading, and says so', () => {
    calendar({ loading: true })
    expect(screen.getByRole('grid').getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('status').textContent).toContain('Loading events')
  })
})

describe('the week and the day', () => {
  it('reads as a list of events by day', () => {
    calendar({ defaultView: 'week' })
    const wednesday = screen.getByRole('group', { name: 'Wednesday, July 15, 2026, 3 events' })
    expect(wednesday.getAttribute('aria-current')).toBe('date')
    const allDay = within(wednesday).getByRole('list', { name: 'All day' })
    expect(allDay.textContent).toContain('Team offsite')
    const lists = within(wednesday).getAllByRole('list')
    expect(lists.at(-1)?.textContent).toMatch(/Design review\s*10:00\s*AM\s*–\s*12:00\s*PM/)
  })

  it('places a timed event at its time, and shares the width between events that overlap', () => {
    calendar({ defaultView: 'day' })
    const [review, interview] = ['review', 'interview'].map(
      (id) => document.querySelector(`[data-event-id="${id}"]`)?.closest('li') as HTMLElement,
    )
    const hours = document.querySelector('[data-event-calendar-part="hours"]') as HTMLElement
    const hour = hours.getBoundingClientRect().height / 24
    const top = (element: HTMLElement) =>
      element.getBoundingClientRect().top -
      (element.parentElement?.getBoundingClientRect().top ?? 0)
    expect(top(review as HTMLElement)).toBeCloseTo(10 * hour, 0)
    expect((review as HTMLElement).getBoundingClientRect().height).toBeCloseTo(2 * hour, 0)
    expect(top(interview as HTMLElement)).toBeCloseTo(11 * hour, 0)
    const [a, b] = [review, interview].map((element) =>
      (element as HTMLElement).getBoundingClientRect(),
    )
    expect(a?.width).toBeCloseTo(b?.width ?? 0, 0)
    expect(Math.abs((a?.left ?? 0) - (b?.left ?? 0))).toBeGreaterThan((a?.width ?? 0) - 1)
  })

  it('marks the current time on today’s hours', async () => {
    calendar({ defaultView: 'week' })
    const today = screen.getByRole('group', { name: /^Wednesday, July 15/ })
    const line = await vi.waitFor(() => {
      const found = today.querySelector<HTMLElement>('[aria-hidden="true"][style]')
      expect(found).toBeTruthy()
      return found as HTMLElement
    })
    const body = line.parentElement as HTMLElement
    const offset = line.getBoundingClientRect().top - body.getBoundingClientRect().top
    expect(offset / body.getBoundingClientRect().height).toBeCloseTo(10.5 / 24, 2)
  })

  it('opens the hours at the working day, its label whole', async () => {
    calendar({ defaultView: 'day', events: [] })
    const hours = document.querySelector('[data-event-calendar-part="hours"]') as HTMLElement
    // The labels' column is in the gutter, the scroller's first child.
    const scroller = hours.parentElement?.parentElement as HTMLElement
    await vi.waitFor(() =>
      expect(
        Math.abs(scroller.scrollTop - (hours.getBoundingClientRect().height * 7.75) / 24),
      ).toBeLessThan(1),
    )
  })

  it('opens a day from its heading in the week', async () => {
    const onDateChange = vi.fn()
    calendar({ defaultView: 'week', onDateChange })
    await userEvent.click(screen.getByRole('button', { name: 'Friday, July 17, 2026' }))
    expect(screen.getByRole('region').getAttribute('data-view')).toBe('day')
    expect(String(onDateChange.mock.lastCall?.[0])).toBe('2026-07-17')
  })
})

describe('choosing an event', () => {
  it('is a button that reports its id with `onSelect`', async () => {
    const onSelect = vi.fn()
    calendar({ defaultView: 'week', onSelect })
    await userEvent.click(screen.getByRole('button', { name: /^Launch/ }))
    expect(onSelect).toHaveBeenCalledWith('launch')
  })

  it('is a link with an `href`, which `onNavigate` routes', async () => {
    const onNavigate = vi.fn()
    calendar({
      defaultView: 'week',
      events: SCHEDULE.map((event) => ({ ...event, href: `/events/${event.id}` })),
      onNavigate,
    })
    await userEvent.click(screen.getByRole('link', { name: /^Launch/ }))
    expect(onNavigate).toHaveBeenCalledWith('/events/launch')
  })

  it('is text with neither, and no tab stop', () => {
    calendar({ defaultView: 'week' })
    expect(screen.queryByRole('button', { name: /^Launch/ })).toBeNull()
    const launch = document.querySelector('[data-event-id="launch"]') as HTMLElement
    expect(launch.tagName).toBe('SPAN')
    expect(launch.tabIndex).toBe(-1)
  })
})

describe('the locale', () => {
  it('names the period, the days and the hours, and starts the week, in its own way', () => {
    calendar({ defaultView: 'week', locale: 'de-DE' })
    const groups = screen.getAllByRole('group')
    expect(groups[0]?.getAttribute('aria-label')).toMatch(/^Montag, 13\. Juli 2026/)
    expect(document.querySelector('[data-event-calendar-part="hours"]')?.textContent).toContain(
      '13:00',
    )
  })

  it('takes the first day of the week from `firstDayOfWeek`', () => {
    calendar({ firstDayOfWeek: 1 })
    const headers = screen.getAllByRole('columnheader')
    expect(headers[0]?.getAttribute('aria-label')).toBe('Monday')
  })
})

describe('at a phone’s width', () => {
  const narrow = (props: Partial<EventCalendarProps>) => {
    render(
      <div style={{ inlineSize: 360 }}>
        <EventCalendar label="Team schedule" events={SCHEDULE} locale="en-US" {...props} />
      </div>,
    )
  }

  it('draws a mark on each day of the month that has events, in place of its events', () => {
    narrow({})
    const cell = day('2026-07-15')?.closest('td') as HTMLElement
    expect(getComputedStyle(cell.querySelector('ol') as HTMLElement).display).toBe('none')
    const mark = cell.querySelector('span[aria-hidden="true"]') as HTMLElement
    expect(getComputedStyle(mark).display).toBe('block')
    expect(cell.getBoundingClientRect().width).toBeGreaterThan(44)
  })

  it('draws the week’s days one under another', () => {
    narrow({ defaultView: 'week' })
    const [sunday, monday] = screen.getAllByRole('group')
    const a = (sunday as HTMLElement).getBoundingClientRect()
    const b = (monday as HTMLElement).getBoundingClientRect()
    expect(b.top).toBeGreaterThanOrEqual(a.bottom - 1)
    expect(Math.abs(a.width - b.width)).toBeLessThan(1)
  })
})
