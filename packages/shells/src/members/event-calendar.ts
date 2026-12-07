import {
  cond,
  describeMember,
  each,
  el,
  flag,
  identity,
  js,
  lit,
  member,
  run,
  text,
  when,
  type Expr,
  type FixtureValue,
  type Node,
} from '../dsl'

import { BROWSER_LANGUAGE, LANGUAGE, readBrowserLanguage } from '../date-field'
import { NAVIGATES_HERE, routeTo } from './link'

/** A fixed day, so a gallery cell does not change with the day it is drawn. */
const day = (month: number, date: number) => js(`new CalendarDate(2026, ${month}, ${date})`)

const JULY = day(7, 15)

/** A wall-clock time in July 2026. */
const at = (date: number, hour: number, minute = 0) =>
  js(`new CalendarDateTime(2026, 7, ${date}, ${hour}, ${minute})`)

/** A team's July: an offsite over three days, meetings, a deadline and a launch. */
const SCHEDULE: { readonly [key: string]: FixtureValue }[] = [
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
const BUSY = [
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
const LINKED = SCHEDULE.map((event) => ({ ...event, href: `#events/${String(event.id)}` }))

const GERMAN = {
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
  events: js("(count: number) => (count === 1 ? '1 Termin' : `${count} Termine`)"),
  more: js('(count: number) => `${count} weitere`'),
  loading: 'Termine werden geladen',
}

const CHOOSE = js('() => {}')

/** The English the calendar writes when the caller passes no `messages`. */
const ENGLISH = `{ today: 'Today', previousMonth: 'Previous month', nextMonth: 'Next month', previousWeek: 'Previous week', nextWeek: 'Next week', previousDay: 'Previous day', nextDay: 'Next day', view: 'View', month: 'Month', week: 'Week', day: 'Day', allDay: 'All day', events: (count: number) => (count === 0 ? 'no events' : count === 1 ? '1 event' : \`\${count} events\`), more: (count: number) => \`\${count} more\`, loading: 'Loading events' }`

/**
 * One drawn event, `item` a layout item: a link when the event has an `href`, a button when the
 * caller listens for `select`, and text otherwise. `hours` orders its words: on the hours the
 * title leads and the time follows it; a month's line is the start time, then the title. `stop`
 * is whether the event is a tab stop.
 */
const drawEvent = (item: string, hours: boolean, stop: Expr | null): Node => {
  const shared = {
    'data-event-calendar-part': lit('event'),
    'data-event-id': `${item}.event.id`,
    // Neutral is the rest tone and sets no attribute.
    'data-tone': `${item}.event.tone === undefined || ${item}.event.tone === 'neutral' ? undefined : ${item}.event.tone`,
    'data-before': flag(`${item}.before`),
    'data-after': flag(`${item}.after`),
  }
  const time = cond(`${item}.time !== ''`, [
    el('span', { part: 'time', class: ['time'] }, [text(`${item}.time`)]),
  ])
  const title = el('span', { part: 'title', class: ['title'] }, [text(`${item}.event.title`)])
  const words = hours ? [title, time] : [time, title]
  return cond(
    `${item}.event.href !== undefined`,
    [
      el(
        'a',
        {
          part: 'event',
          class: ['event'],
          attrs: {
            ...shared,
            href: `${item}.event.href`,
            ...(stop === null ? {} : { tabindex: `(${stop}) ? undefined : -1` }),
          },
          on: { click: run(`route($event, ${item}.event.href)`) },
        },
        words,
      ),
    ],
    'listening.select',
    [
      el(
        'button',
        {
          part: 'event',
          class: ['event'],
          attrs: {
            ...shared,
            type: lit('button'),
            ...(stop === null ? {} : { tabindex: `(${stop}) ? undefined : -1` }),
          },
          on: { click: { emit: 'select', args: [`${item}.event.id`] } },
        },
        words,
      ),
    ],
    [el('span', { part: 'event', class: ['event'], attrs: shared }, words)],
  )
}

/** A day's heading on the hours: its weekday over its number. */
const headingWords = [
  el('span', { part: 'weekday', class: ['weekday'] }, [text('day.weekday')]),
  el('span', { part: 'number', class: ['number'] }, [text('day.day')]),
]

/**
 * EventCalendar (`design/components/event-calendar.md`): events laid out on
 * the days and hours they fall on, one period at a time, in a month grid, a
 * week of hours or one day's hours.
 *
 * No machine draws it. The engine lays the period out
 * (`eventCalendarLayout`): the days a view draws, where each event falls on
 * them and the names of the period, the days and the hours, so every
 * framework's calendar places each event where React's does. The month's keys
 * are the engine's too (`eventCalendarKeyDate`): a key that moves the focused
 * day changes the date, and focus follows the day once it is drawn.
 *
 * Every date is `@internationalized/date`'s, as Calendar's are, and an event's
 * times are wall-clock `CalendarDateTime` values with no time zone. The
 * locale is the caller's, else `en-US` until the calendar mounts and the
 * browser's language after, as Calendar's. The current time is read after
 * mount and each minute while the hours are drawn, so a server render draws
 * no current-time line.
 *
 * An event is a link when it has an `href`, which the routing seam takes
 * (`link.ts`), a button when the caller listens for `select`, and text
 * otherwise.
 */
export default describeMember({
  member: 'EventCalendar',
  dir: 'structure',
  recipe: 'structure/event-calendar',
  types: {
    EventCalendarView: "'month' | 'week' | 'day'",
    EventCalendarTone: "'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'",
    EventCalendarEvent:
      '{ id: string; title: string; start: CalendarDateTime; end: CalendarDateTime; allDay?: boolean; tone?: EventCalendarTone; href?: string }',
    EventCalendarMessages:
      '{ today: string; previousMonth: string; nextMonth: string; previousWeek: string; nextWeek: string; previousDay: string; nextDay: string; view: string; month: string; week: string; day: string; allDay: string; events: (count: number) => string; more: (count: number) => string; loading: string }',
  },
  uses: ['CalendarDate'],
  defaults: { defaultView: lit('month'), loading: 'false' },
  state: {
    ...BROWSER_LANGUAGE,
    ownView: 'defaultView',
    // The calendar's own date as ISO text, because a framework's state may turn a date's class
    // into a plain object; `eventCalendarDate` reads it back.
    ownDay: '(defaultDate ?? eventCalendarToday()).toString()',
    // Counts the minutes since mount, so the current-time line moves each minute.
    tick: '0',
    // Where the current-time line is drawn, as a fraction of the day: read after mount, while the
    // hours are drawn, because a server render has no clock of the reader's.
    nowAt: 'null as number | null',
    // Whether a key moved the focused day, so focus follows the day once it is drawn.
    moving: 'false',
  },
  derived: {
    say: `messages ?? ${ENGLISH}`,
    language: LANGUAGE,
    // The view and the date on screen: the caller's when controlled, else the calendar's own.
    shownView: 'view ?? ownView',
    shownDate: 'date ?? eventCalendarDate(ownDay)',
    dateKey: 'shownDate.toString()',
    // Read once for the whole layout, so every day agrees on which one is today.
    layout:
      'eventCalendarLayout(shownView, shownDate, events, { locale: language, firstDayOfWeek, today: eventCalendarToday() })',
    hours: 'eventCalendarHours(language)',
    viewOptions:
      "(['month', 'week', 'day'] as const).map((option) => ({ value: option, label: say[option] }))",
    previousLabel:
      "shownView === 'month' ? say.previousMonth : shownView === 'week' ? say.previousWeek : say.previousDay",
    nextLabel:
      "shownView === 'month' ? say.nextMonth : shownView === 'week' ? say.nextWeek : say.nextDay",
    named:
      '(day: { label: string; count: number }): string => `${day.label}, ${say.events(day.count)}`',
    changeView:
      "(next: EventCalendarView): void => { if (next === shownView) return; ownView = next; emit('viewChange', next) }",
    changeDate:
      "(next: CalendarDate): void => { if (next.compare(shownDate) === 0) return; ownDay = next.toString(); emit('dateChange', next) }",
    step: '(by: number): void => changeDate(eventCalendarStep(shownView, shownDate, by))',
    openDay: "(day: CalendarDate): void => { changeDate(day); changeView('day') }",
    keyDown:
      "(event: KeyboardEvent): void => { if (event.altKey || event.ctrlKey || event.metaKey) return; const next = eventCalendarKeyDate(event.key, shownDate, { locale: language, firstDayOfWeek, rtl: getComputedStyle(event.target as Element).direction === 'rtl' }); if (next === null) return; event.preventDefault(); moving = true; changeDate(next) }",
    // Whether a person can press an event: it opens its page, or the caller picks it.
    chooses:
      '(event: EventCalendarEvent): boolean => event.href !== undefined || listening.select === true',
    navigatesHere: NAVIGATES_HERE,
    route: `(event: MouseEvent, href: string | undefined): void => { if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
  },
  // The spec's `agent` fence. An agent reads the view, the period, its events and the events a
  // person can press, moves the period, switches the view and chooses an event, each through the
  // calendar's own functions. The header's Buttons and view switch are the calendar's own parts,
  // so the calendar withholds them.
  agent: {
    on: 'root',
    state: {
      view: 'shownView',
      start: 'layout.start.toString()',
      end: 'layout.end.toString()',
      events: 'eventCalendarEvents(events, layout)',
      items: 'eventCalendarChoices(layout, chooses)',
    },
    actions: {
      previous: 'step(-1)',
      next: 'step(1)',
      today: 'changeDate(eventCalendarToday())',
      view: { argument: 'text', run: 'changeView(agentCalendarView(value))' },
      choose: { argument: 'id', run: 'pressEventCalendarEvent(root, value)' },
    },
    withholds: 'header',
  },
  effects: [
    // The browser's language, after mount.
    readBrowserLanguage(),
    // A minute passes: the timer is set again each time the count moves.
    { watch: 'tick', delay: '60000', run: 'tick = tick + 1' },
    // The current time, read after mount, when the view changes and each minute.
    {
      watch: '`${shownView} ${tick}`',
      run: "nowAt = shownView === 'month' ? null : eventCalendarTimeOfDay(eventCalendarNow())",
    },
    // A key that moved the focused day: focus follows it, in the next month when it left this one.
    {
      watch: 'dateKey',
      mount: false,
      run: 'moving && ((moving = false), grid?.querySelector<HTMLElement>(`[data-event-calendar-part="day"][data-date="${dateKey}"]`)?.focus())',
    },
    // The hours open at the working day, each time a view of hours or its period is shown.
    {
      watch: '`${shownView} ${layout.start.toString()} ${layout.firstHour}`',
      run: "shownView !== 'month' && revealEventCalendarHour(scroller, layout.firstHour)",
    },
  ],
  template: el(
    'section',
    {
      part: 'root',
      ref: 'root',
      class: ['root'],
      attrs: { 'aria-label': 'label', 'data-view': 'shownView', ...identity('EventCalendar') },
    },
    [
      el('div', { part: 'header', ref: 'header', class: ['header'] }, [
        // Live, because the days below cannot announce a new period themselves.
        el('span', { part: 'period', class: ['period'], attrs: { 'aria-live': lit('polite') } }, [
          text('layout.title'),
        ]),
        cond('loading', [member('Spinner', { size: lit('sm'), label: 'say.loading' })]),
        el('div', { part: 'controls', class: ['controls'] }, [
          el('div', { part: 'nav', class: ['nav'] }, [
            member(
              'Button',
              {
                variant: lit('outline'),
                tone: lit('neutral'),
                size: lit('sm'),
                label: 'say.today',
              },
              { on: { click: run('changeDate(eventCalendarToday())') } },
            ),
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                size: lit('sm'),
                iconOnly: 'true',
                icon: lit('previous'),
                label: 'previousLabel',
              },
              { on: { click: run('step(-1)') } },
            ),
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                size: lit('sm'),
                iconOnly: 'true',
                icon: lit('next'),
                label: 'nextLabel',
              },
              { on: { click: run('step(1)') } },
            ),
          ]),
          member(
            'SegmentedControl',
            { size: lit('sm'), label: 'say.view', value: 'shownView', options: 'viewOptions' },
            { on: { change: run('changeView(agentCalendarView($event))') } },
          ),
        ]),
      ]),
      cond(
        "shownView === 'month'",
        [
          el(
            'table',
            {
              part: 'grid',
              ref: 'grid',
              class: ['month'],
              attrs: {
                role: lit('grid'),
                'aria-label': 'layout.title',
                'aria-busy': when('loading', lit('true')),
              },
              on: { keydown: run('keyDown($event)') },
            },
            [
              el('thead', {}, [
                el('tr', {}, [
                  each('layout.weekdays', 'weekday', 'weekday.long', [
                    // The short name on screen, the long one as the column's name.
                    el('th', { attrs: { scope: lit('col'), 'aria-label': 'weekday.long' } }, [
                      text('weekday.short'),
                    ]),
                  ]),
                ]),
              ]),
              el('tbody', {}, [
                each('layout.weeks', 'week', 'week.key', [
                  el('tr', {}, [
                    each(
                      'week.days',
                      'day',
                      'day === null ? `${week.key}-${column}` : day.key',
                      [
                        cond(
                          'day === null',
                          // A day of a neighbouring month: the cell only holds the column.
                          [el('td', { class: ['outside'] })],
                          [
                            el(
                              'td',
                              {
                                part: 'cell',
                                class: ['cell'],
                                attrs: { role: lit('gridcell'), 'data-today': flag('day.today') },
                              },
                              [
                                // The day's one control. Its target covers the cell, under the
                                // events, so a press anywhere else in the day opens it.
                                el(
                                  'button',
                                  {
                                    part: 'day',
                                    class: ['day'],
                                    attrs: {
                                      type: lit('button'),
                                      'data-event-calendar-part': lit('day'),
                                      'data-date': 'day.key',
                                      tabindex: 'day.key === dateKey ? 0 : -1',
                                      'aria-label': 'named(day)',
                                      'aria-current': when('day.today', lit('date')),
                                    },
                                    on: {
                                      focus: run('changeDate(day.date)'),
                                      click: run('openDay(day.date)'),
                                    },
                                  },
                                  [text('day.day')],
                                ),
                                cond('day.count > 0', [
                                  el('span', {
                                    part: 'mark',
                                    class: ['mark'],
                                    attrs: { 'aria-hidden': lit('true') },
                                  }),
                                ]),
                                cond('day.items.length > 0', [
                                  el('ol', { part: 'lanes', class: ['lanes'] }, [
                                    each('day.items', 'item', 'item.key', [
                                      el(
                                        'li',
                                        {
                                          part: 'lane',
                                          class: ['lane'],
                                          geometry: {
                                            '--pm-event-calendar-lane': 'String(item.lane + 1)',
                                          },
                                        },
                                        [drawEvent('item', false, 'day.key === dateKey')],
                                      ),
                                    ]),
                                  ]),
                                ]),
                                // The day's name says how many events it holds, so this is for
                                // the eye.
                                cond('day.more > 0', [
                                  el(
                                    'span',
                                    {
                                      part: 'more',
                                      class: ['more'],
                                      attrs: { 'aria-hidden': lit('true') },
                                    },
                                    [text('say.more(day.more)')],
                                  ),
                                ]),
                              ],
                            ),
                          ],
                        ),
                      ],
                      'column',
                    ),
                  ]),
                ]),
              ]),
            ],
          ),
        ],
        [
          el(
            'div',
            {
              part: 'hours',
              ref: 'scroller',
              class: ['hours'],
              attrs: {
                'data-days': 'layout.days.length',
                'aria-busy': when('loading', lit('true')),
              },
            },
            [
              // The hour labels are for the eye: each event says its own time.
              el(
                'div',
                { part: 'gutter', class: ['gutter'], attrs: { 'aria-hidden': lit('true') } },
                [
                  el('span', { part: 'corner', class: ['corner'] }),
                  el(
                    'span',
                    {
                      part: 'clock',
                      class: ['clock'],
                      attrs: { 'data-event-calendar-part': lit('hours') },
                    },
                    [
                      each(
                        'hours',
                        'hour',
                        'at',
                        [
                          el('span', { part: 'hour', class: ['hour'] }, [
                            cond('at !== 0', [text('hour')]),
                          ]),
                        ],
                        'at',
                      ),
                    ],
                  ),
                ],
              ),
              each('layout.days', 'day', 'day.key', [
                el(
                  'div',
                  {
                    part: 'column',
                    class: ['column'],
                    attrs: {
                      role: lit('group'),
                      'aria-label': 'named(day)',
                      'aria-current': when('day.today', lit('date')),
                      'data-today': flag('day.today'),
                    },
                  },
                  [
                    el('div', { part: 'head', class: ['head'] }, [
                      cond(
                        "shownView === 'week'",
                        [
                          el(
                            'button',
                            {
                              part: 'heading',
                              class: ['heading'],
                              attrs: {
                                type: lit('button'),
                                'data-event-calendar-part': lit('heading'),
                                'aria-label': 'day.label',
                              },
                              on: { click: run('openDay(day.date)') },
                            },
                            headingWords,
                          ),
                        ],
                        [
                          el(
                            'span',
                            {
                              part: 'heading',
                              class: ['heading'],
                              attrs: { 'aria-hidden': lit('true') },
                            },
                            headingWords,
                          ),
                        ],
                      ),
                      cond('day.allDay.length > 0', [
                        el(
                          'ol',
                          {
                            part: 'lanes',
                            class: ['lanes'],
                            attrs: { 'aria-label': 'say.allDay' },
                            geometry: { '--pm-event-calendar-lanes': 'String(day.lanes)' },
                          },
                          [
                            each('day.allDay', 'item', 'item.key', [
                              el(
                                'li',
                                {
                                  part: 'lane',
                                  class: ['lane'],
                                  geometry: { '--pm-event-calendar-lane': 'String(item.lane + 1)' },
                                },
                                [drawEvent('item', false, null)],
                              ),
                            ]),
                          ],
                        ),
                      ]),
                    ]),
                    el('div', { part: 'body', class: ['body'] }, [
                      cond('day.timed.length > 0', [
                        el('ol', { part: 'timed', class: ['timed'] }, [
                          each('day.timed', 'item', 'item.key', [
                            el(
                              'li',
                              {
                                part: 'slot',
                                class: ['slot'],
                                geometry: {
                                  '--pm-event-calendar-top': 'String(item.top)',
                                  '--pm-event-calendar-length': 'String(item.height)',
                                  '--pm-event-calendar-column': 'String(item.column)',
                                  '--pm-event-calendar-columns': 'String(item.columns)',
                                },
                              },
                              [drawEvent('item', true, null)],
                            ),
                          ]),
                        ]),
                      ]),
                      cond('day.today && nowAt !== null', [
                        el('span', {
                          part: 'now',
                          class: ['now'],
                          attrs: { 'aria-hidden': lit('true') },
                          geometry: {
                            '--pm-event-calendar-top': 'String(nowAt)',
                          },
                        }),
                      ]),
                    ]),
                  ],
                ),
              ]),
            ],
          ),
        ],
      ),
    ],
  ),
  states: [
    {
      name: 'a month of events',
      props: { label: 'Team schedule', events: SCHEDULE, defaultDate: JULY, onSelect: CHOOSE },
      expect: { 'aria-label': 'Team schedule', 'data-view': 'month' },
    },
    {
      name: 'a day with more events than fit',
      props: { label: 'Team schedule', events: BUSY, defaultDate: day(7, 22), onSelect: CHOOSE },
      expect: { 'data-view': 'month' },
    },
    {
      name: 'a week of events',
      props: {
        label: 'Team schedule',
        events: SCHEDULE,
        defaultView: 'week',
        defaultDate: JULY,
        onSelect: CHOOSE,
      },
      expect: { 'data-view': 'week' },
    },
    {
      name: 'a day of events',
      props: {
        label: 'Team schedule',
        events: SCHEDULE,
        defaultView: 'day',
        defaultDate: JULY,
        onSelect: CHOOSE,
      },
      expect: { 'data-view': 'day' },
    },
    {
      name: 'events that open their detail',
      props: { label: 'Team schedule', events: LINKED, defaultView: 'week', defaultDate: JULY },
      expect: { 'data-view': 'week' },
    },
    {
      name: 'events that are only read',
      props: { label: 'Team schedule', events: SCHEDULE, defaultDate: JULY },
    },
    { name: 'today — the reader’s own month', props: { label: 'Team schedule', events: [] } },
    {
      name: 'loading',
      props: { label: 'Team schedule', events: [], defaultDate: JULY, loading: true },
    },
    {
      name: 'empty — a week with no events',
      props: { label: 'Team schedule', events: [], defaultView: 'week', defaultDate: JULY },
    },
    {
      name: 'another locale',
      props: {
        label: 'Teamkalender',
        events: SCHEDULE,
        defaultView: 'week',
        defaultDate: JULY,
        locale: 'de-DE',
        messages: GERMAN,
        onSelect: CHOOSE,
      },
    },
  ],
})
