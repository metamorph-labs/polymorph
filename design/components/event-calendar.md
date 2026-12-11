# EventCalendar

Events laid out on the days and hours they fall on: a team's schedule, bookings, a content
calendar, shifts. It shows one period at a time in one of three views, a month grid, a week of
hours or one day's hours, and a header that names the period, moves to the previous and next
period and to today, and switches the view. A person reads it, moves through it and chooses an
event.

It is not **Calendar** (`calendar.md`), which is a month grid a person picks one date from and
which shows no events; a date a form needs is Calendar's or DatePicker's. It is not **Timeline**
(`timeline.md`), which lists dated events in one column in the order given, with no grid and no
period; a record of what happened is a Timeline. EventCalendar places events by their own dates
and draws the days around them.

It rests on no substrate. Its dates are `@internationalized/date` values, as Calendar's are,
and the engine lays each period out (`eventCalendarLayout` in `@polymorph/engine`): the days a
view draws, where each event falls on them and the names of the period, the days and the hours.
Every renderer draws that layout, so an event falls in the same place in every framework.

**Time zones.** An event's `start` and `end` are `CalendarDateTime` values: a wall-clock time
with no time zone, as DatePicker's datetime is. The calendar draws them as given. An application
that stores instants converts them to the reader's wall clock first (`toZoned`, then
`toCalendarDateTime`). Today and the current time are the reader's, in the reader's time zone.

**Not in this version:** dragging an event to move it or to change its length; recurring events,
which the application expands into one event per occurrence; columns per resource or room;
showing two time zones; and choosing an empty slot to create an event. A product that creates
events puts its own "New event" Button beside the calendar, which every reader reaches with
every input; a press on an empty hour would need a second keyboard model over the hours to be
more than a pointer's shortcut.

## Anatomy

```
[root <section>, named by label; data-view]
  [header]
    [period — live] [Spinner while loading]
    [controls: [today Button] [previous Button] [next Button] [view SegmentedControl]]
  month:
  [grid <table role=grid>, named by the period]
    [weekday <th>]*
    [week <tr>]* — [cell <td> [day <button>] [mark] [lanes <ol> [event]*] [more]]*
  week, day:
  [hours — scrolls]
    [gutter: [corner] [clock: [hour]*]]                                   (aria-hidden)
    [column role=group]* — [head: [heading] [lanes <ol> "All day" [event]*]]
                           [body: [timed <ol> [slot [event]]*] [now]]
```

An event is an `<a href>` when it has an `href`, a `<button>` when the calendar has `onSelect`,
and text otherwise. A day of the month is one `<button>` whose target covers its cell; its
events sit above the target and take their own presses.

## API

```ts
interface EventCalendarProps {
  events: EventCalendarEvent[] // the events to draw; the calendar draws those that fall in the period it shows, in its own order (below), so the caller need not sort them
  label: string // the calendar's accessible name, such as "Team schedule"
  view?: 'month' | 'week' | 'day' // with `defaultView` (`'month'`) and `onViewChange`: the month grid, a week of hours or one day's
  defaultView?: 'month' | 'week' | 'day'
  onViewChange?: (view: 'month' | 'week' | 'day') => void
  date?: CalendarDate // with `defaultDate` (today) and `onDateChange`: the day the period is shown around, and the month's focused day, as Calendar's `focusedValue` is its month's
  defaultDate?: CalendarDate
  onDateChange?: (date: CalendarDate) => void
  onSelect?: (id: string) => void // an event without an `href` is picked: it is a button, and this receives its `id`
  onNavigate?: (href: string) => void // the routing seam (`link.md`, Routing) for every event with an `href`
  loading?: boolean // the period's events are on their way: the hours or the grid are busy and the header shows a Spinner; the events given are still drawn
  locale?: string // names the period, the days and the hours, and decides the week's first day and the clock; the app's by default, as Calendar's
  firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 // overrides the locale's, as Calendar's
  messages?: EventCalendarMessages // English by default; all keys or none, so one calendar never shows two languages
}

interface EventCalendarEvent {
  id: string // stable: the event's identity for `onSelect` and for an agent
  title: string // what the event is, in the product's words; its name for every reader
  start: CalendarDateTime // on the reader's wall clock
  end: CalendarDateTime // a timed event ends at `end`, so an end at midnight leaves that day untouched; an end before the start is the start
  allDay?: boolean // covers whole days, from `start`'s date to `end`'s, both included; the times are not read
  tone?: 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger' // emphasis only
  href?: string // the event opens its own page: it is a link
}

interface EventCalendarMessages {
  today: string // "Today"
  previousMonth: string // the previous Button's name, per view: "Previous month"
  nextMonth: string // "Next month"
  previousWeek: string // "Previous week"
  nextWeek: string // "Next week"
  previousDay: string // "Previous day"
  nextDay: string // "Next day"
  view: string // the view switch's name, "View"
  month: string // the view switch's three options: "Month"
  week: string // "Week"
  day: string // "Day"
  allDay: string // the name of a day's list of whole-day events, "All day"
  events: (count: number) => string // a day's count, after its date: "no events", "1 event", "3 events"
  more: (count: number) => string // the events a day of the month does not draw: "2 more"
  loading: string // the Spinner's name, "Loading events"
}
```

`onSelect` takes the event's `id`, not a handler per event, because the events are data. An
event with an `href` is a link and is never also a button; a router takes it through
`onNavigate`, the application's navigation (`PageTransitions`) or the browser, as Link's does.
An event with neither, in a calendar without `onSelect`, is text and no control.

**The order.** Events are laid out and read in one order: the earlier first day first, then the
longer, then a whole-day event before a timed one, then the earlier start, then the caller's
order. A day of the month lays out its events in lanes, and an event keeps its lane on every day
of the week it spans; the reading order is the lane order, which is the order on the screen.

**Where an event is drawn.** In the month every event is drawn on each day it covers. In the
week and the day, an event of a whole day, and a timed event of 24 hours or longer, is drawn in
the day's head with the whole-day events, in lanes across the view; every other timed event is
drawn on the hours of each day it touches, from its start to its end on that day. Timed events
that overlap, directly or through another, share the day's width in equal columns; each takes
the first column free at its start, and an event under 30 minutes is laid out as 30 minutes long,
the height it is drawn at.

**More than fit.** A day of the month draws three lanes. A day whose events need more draws two
and says how many more there are ("3 more"); the day's name says how many it holds, and pressing
the day opens it in the day view, where every event is drawn. A popover of the day's events was
considered and left out: the day view shows them with their times, at every width, with nothing
to dismiss.

Attributes: root `data-view="month|week|day"`; a month cell, a week or day column `data-today?`;
an event `data-tone` (absent for `neutral`, the rest tone), `data-before?` when it began on an
earlier day and `data-after?` when it goes on to a later one, `data-event-id`; the grid and the
hours `aria-busy="true"` while `loading`.

## Recipes (exact tokens)

The root is a size container. Below `34rem` the month draws a mark in place of each day's events
and the week draws its days one under another as lists (Phone width, below).

| Part | Tokens |
| --- | --- |
| root | column · gap `--pm-space-4` · `container-type: inline-size` |
| header | wraps · gap `--pm-space-3` · centred on the cross axis |
| period | `text.lg` quartet · `--pm-text-primary` · `font-variant-numeric: var(--pm-font-numeric)` · the Spinner beside it while `loading` · the controls at the header's end, and on a line of their own at the start on a phone |
| controls | today `outline/neutral/sm` · previous and next `ghost/neutral/sm iconOnly` · gap `--pm-space-1` among the three · view switch SegmentedControl `sm` · gap `--pm-space-3` |
| grid | full width · fixed columns · bg `--pm-bg-surface` |
| weekday | `text.xs` quartet · `--pm-text-muted` · centred · padding `--pm-space-2` `--pm-space-1` · the locale's short name, the long one as its accessible name |
| cell | at least `--pm-space-6` + `--pm-space-3` + four lanes and three `--pm-space-1` gaps tall · border `1px solid --pm-border-subtle` · top-aligned |
| cell of a neighbouring month | empty · bg `--pm-bg-subtle` (Calendar draws none of another month's days) |
| day | `--pm-space-6` square at the cell's start · `text.xs` quartet · `--pm-text-secondary` · radius `--pm-radius-pill` · tabular figures · its target covers the cell |
| day hovered or pressed | the cell's bg `--pm-bg-subtle` |
| today | the day's border `1px solid --pm-accent-bg` · text `--pm-accent-text`: a border and a colour, never a fill, as Calendar's today |
| lane | one row of `text.xs` line height plus `--pm-space-2` · rows `--pm-space-1` apart · an empty lane keeps its height, so a spanning event stays level across its days |
| event | `text.xs` quartet · one line, the title ending in an ellipsis · padding-inline `--pm-space-2` · margin-inline `--pm-space-1` · radius `--pm-radius-sm` · start rule `2px` |
| event on a later day of a span | in the month and the week from `34rem`: the band only, with no margin or rule at its start, so the event reads as one bar · its words are drawn on its first day of each week and stay in every day's element for its name · at phone width every day says them |
| event neutral | bg `--pm-neutral-subtle` · text `--pm-text-primary` · time `--pm-text-secondary` · rule `--pm-border-strong` |
| event toned | bg `<tone>.subtle` · title and time `<tone>.text` · rule `<tone>.solid` (`--pm-accent-bg` for accent) |
| event hovered | bg `<tone>.subtleHover`; neutral, which has no hover step, takes the accent wash: bg `--pm-accent-subtle`, text `--pm-accent-text` |
| event pressed | neutral bg `--pm-accent-subtle-active`; a tone keeps its hover fill |
| event continuing | no margin, no rule and no radius on the side it continues from or to, so the days of one event join |
| more | `text.xs` quartet · `--pm-text-secondary` · padding `--pm-space-1` `--pm-space-3` 0 |
| hours | bg `--pm-bg-surface` · border `1px solid --pm-border-subtle` · radius `--pm-radius-md` · at most ten hours tall, then scrolls · in print: every hour is drawn and nothing scrolls |
| hour | `--pm-space-8` tall · the gutter `--pm-space-8` wide · label `text.xs` quartet · `--pm-text-muted` · end-aligned · centred on its line · midnight unlabelled |
| head | sticks to the top of the hours · bg `--pm-bg-surface` · border-bottom `1px solid --pm-border-subtle` · padding-block `--pm-space-2` · every head as tall as the tallest |
| heading | weekday `text.xs` `--pm-text-muted` over the number `text.lg` `--pm-text-primary`, a `--pm-control-height-sm` circle · padding `--pm-space-1` `--pm-space-3` · radius `--pm-radius-md` · hovered or pressed bg `--pm-bg-subtle` (the week's heading is a button) |
| today's heading | the number's border `1px solid --pm-accent-bg` · text `--pm-accent-text` |
| body | 24 hours tall · a `1px` line of `--pm-border-subtle` at each hour · column border-start `1px solid --pm-border-subtle` |
| slot | at its start and as long as the event, at least one lane · its share of the width · `--pm-space-1` clear of the next column |
| event on the hours | title over time, each on one line · padding `--pm-space-1` `--pm-space-2` · the title stays whole and the time is cut first |
| now | `2px` of `--pm-accent-bg` across today's hours at the current minute, above the events |
| focus | the shared mark's tokens: on a day, on the cell's edge, inside it, because the cells touch; on an event and a heading, `focusRing` |

**Phone width** (the root under `34rem`). The month keeps its grid: each cell is
`--pm-hit-target` tall, its day's number centred, and a day with events draws a `--pm-space-2`
dot under it (`--pm-text-muted`, `--pm-accent-bg` today) in place of its events, its count of
more and its events' tab stops; its name still says how many events it holds, and pressing it
opens the day. The week draws its days one under another: each day is its heading, `--pm-space-9`
wide, beside its whole-day events and then its timed events, each with its time at the end of
its line, with no hours and no current-time line. A seven-column week of timed events is
unreadable at 320 to 480 pixels, and a strip of days over one day's hours would make a week view
that shows one day. The day view keeps its hours, which one column holds at any width.

Every length is logical, so a right-to-left page mirrors the grid, the hours, the gutter and the
events' rules, and the previous and next glyphs mirror as Calendar's do.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| a month of events | July 2026, a team's events, `onSelect` | `data-view="month"`; events are buttons; the offsite drawn on its three days |
| a day with more events than fit | five events on the 22nd | two drawn, "3 more" |
| a week of events | `defaultView="week"` | `data-view="week"`; whole-day events in the heads, the rest on the hours, two sharing the width |
| a day of events | `defaultView="day"` | `data-view="day"`; the heading is text |
| events that open their detail | every event with an `href`, in the week | events are links |
| events that are only read | no `onSelect`, no `href` | events are text, no tab stops |
| today — the reader's own month | no `defaultDate` | today's day `aria-current="date"`, `data-today` |
| loading | `loading` | `aria-busy="true"` on the grid; a Spinner named "Loading events" |
| empty — a week with no events | `events={[]}`, the week | the days are drawn, each named with "no events" |
| another locale | `locale="de-DE"`, German `messages`, the week | Monday first, German names, a 24-hour clock |

An empty period draws its days, because a person moves from an empty week to the next, and each
day's name says it has no events. A calendar with no events at all says nothing of its own:
"Nothing scheduled" is the page's EmptyState, as Timeline leaves its empty case to the page.

`requiredSelectors`: `:hover`, `:active`, `:focus-visible`, `[data-today]`, `[data-before]`,
`[data-after]`, `[data-tone="accent"]`, `[data-tone="info"]`, `[data-tone="success"]`,
`[data-tone="warning"]`, `[data-tone="danger"]`.

## Motion

Nothing moves. A new period replaces the old one in place: a grid of thirty-five days or a week
of hours sliding in would move every event a person was reading, and Calendar's month slide
moves a grid with no content. The hours open scrolled to the working day without animating. An
event, a day and a heading change their colours under the pointer over
`--pm-motion-duration-control` with `--pm-motion-easing-standard`, the shared colour feedback;
none scales on a press.

## Icons

`previous` and `next`, on the header's icon-only Buttons, named by `messages` per view
("Previous month", "Next week"). The glyphs mirror in a right-to-left page. No event draws an
icon: its tone is emphasis and its title is its meaning.

## A11y

The root is a `<section>` named by `label`, so it is a region. The period's name is
`aria-live="polite"`, because the days below cannot say that the period changed.

**The month** is a grid (`<table role="grid">`), named by the period, with a column header per
weekday named by its long name. Each day is one `<button>` named by its date and its count of
events ("Wednesday, July 15, 2026, 3 events"), with `aria-current="date"` on today. One day is a
tab stop, the focused day, which is `date`. The arrows move it by a day and a week, mirrored in a
right-to-left page; Page Up and Page Down by a month; Home and End to the week's edges, as
Calendar's grid. A move out of the month shows the next or previous month, and focus follows the
day. Focus on a day makes it the date. Enter, Space or a press opens the day in the day view.
After the focused day, Tab reaches that day's events in order; the other days' events are no tab
stops, so the grid is one stop plus the day a person is on. A day's count of more is for the eye
(`aria-hidden`), because its name says the count.

**The week and the day** read as lists of events by day. Each day is a group named by its date
and its count, with `aria-current="date"` on today. In it, a list named "All day" holds its
whole-day events, then a list holds its timed events, each named by its title and followed by
its time ("Design review, 10:00 – 11:30 AM"). In the week a day's heading is a button named by
its date, which opens the day. The hour labels and the current-time line are hidden from
assistive software: each event says its own time.

Every event a person can choose is a link or a button, reached by Tab in the order it is read.
An event that is only read is text. Tone never carries meaning: the title says what the event is.
While `loading`, the grid or the hours are `aria-busy` and the Spinner, a status, says
`messages.loading`.

```contract
role root region
name root from label
announces live:polite when a month of events
role grid grid when a month of events
key ArrowRight moves-focus-next on day when a month of events
key ArrowLeft moves-focus-previous on day when a month of events
key Enter activates on day when a month of events
role event button when a week of events
key Enter activates on event when a week of events
role event link when events that open their detail
announces busy when loading
```

## Agent

An agent reads the view, the period on screen, the events in it and the events a person can
choose there, and it moves the period, switches the view and chooses an event, as a person does
with the header and the events. `view` is `month`, `week` or `day`. `start` and `end` are the
period's first and last days as ISO 8601 text, `2026-07-15`. `events` lists every event the
period holds, in the calendar's order, each with its `id`, `title`, `start` and `end` as ISO 8601
text (`2026-07-15T09:30:00`) and `allDay`. `items` lists the events drawn that a person can
press, each once, by `id` with its title: an event of the month behind a day's count of more is
not a choice until its day is shown, as a person must open the day to press it.

`previous`, `next` and `today` move the period as the header's Buttons do, and `onDateChange`
reports the new date. `view` takes `month`, `week` or `day` and refuses any other text, and
`onViewChange` reports it. `choose` presses the event's link or button with its own click, so
`onSelect`, `onNavigate`, the application's navigation or the browser takes it as a person's
press; a link the browser follows leaves the page. The header's Buttons and view switch are the
calendar's own parts, so the calendar withholds them and the bridge lists the EventCalendar in
their place. The days are not actions: a day is a place a person looks, and an agent reads the
events of the period instead.

```agent
state view text as root data-view
state start text
state end text
state events list
state items choices
action previous calls onDateChange
action next calls onDateChange
action today calls onDateChange
action view text sets view calls onViewChange
action choose id presses event when a week of events
withholds contents
```
