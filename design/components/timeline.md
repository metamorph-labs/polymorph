# Timeline

A vertical list of dated past events, such as a ticket's history or an audit trail of who
did what and when. It has no substrate: it is a list, a marker column and a rule.

Timeline shows *what already happened*; Stepper shows where the reader is in a flow they
are still going through. Every entry is in the past. Nothing is active or upcoming. An entry
is read, or it opens its own detail: an order's tracking step opens the shipment, an audit
entry opens the change it records, an activity entry opens the thing it is about. An entry
that opens its detail takes `href` or `onSelect`, and it is then one control, whose title is
the link or the button. Opening an event does not act on it, because a past event cannot be
changed. An entry with neither is text and is no control. A row that changes something is
not an event: that command is a Button or a Menu beside the Timeline.

Timeline displays time but does not format it. An entry's `time` is a string the
application has already formatted, for example with Relay's `relativeTime`, an `Intl`
call, or "14 Mar". If the component chose a date format, it would be making a product
decision inside the vocabulary, and every product would need a way to override it.

## Anatomy

```
[root — <ol>]
  [event <li>]*
    [marker — mark: dot | Icon; rule ↓]   (aria-hidden)
    [copy: [title — <a> | <button> | text] [time] [detail?]]
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `events` | `TimelineEvent[]` | required | in the order they should be read; Timeline draws the sequence it is handed and never sorts it. Empty renders nothing |
| `label` | `string` | required | names the list for a reader — "Ticket history", not "Timeline" |
| `onNavigate` | `(href: string) => void` | — | the routing seam (`link.md` §Routing) for every event with an `href`: a click the browser would follow in this tab goes to `onNavigate(href)` instead of the browser. Without it, the application's navigation given to `PageTransitions` takes the click, and with neither the browser follows the link |

```ts
interface TimelineEvent {
  title: string // what happened, in the product's words; the name of its link or button
  time: string // already formatted by the application
  detail?: string // the body — a reply's first line, the reason for a change
  icon?: IconRole // absent draws a plain dot
  tone?: 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'
  href?: string // the event opens its detail: the title is an `<a href>` whose target covers the row
  onSelect?: () => void // the event is picked: without `href` the title is a `<button>` whose target covers the row; with `href` it is also called on every click of the link, one that opens a new tab included, so a router uses `onNavigate`
  current?: boolean // the event whose detail is open, at most one per Timeline; no effect on an event that is only read
}
```

Attributes: each event carries `data-mark="dot|icon"`; a toned event also carries
`data-tone`. Neutral is the rest tone and sets no attribute. An event that opens its detail
or is picked has `data-interactive`, the name List.Item, Table.Row and Card use. The current
event has `data-current`, and its link or button has `aria-current`: `page` on a link, `true`
on a button. An event that is only read carries neither, with `current` or without: it has no
link or button to carry `aria-current`, and a filled row would say to the eye what nothing
says to a screen reader.

These are List.Item's three props, with List.Item's meaning, so the two read as one family.
`onNavigate` is on the Timeline and not on each event, because the events are data and one
Timeline has one router. A Timeline picks one event at most.

## The interactive event

One element takes an event's press: the title's `<a>` or `<button>`, stretched over the
event's row by a pseudo-element. The row is not a control of its own, so there is one tab stop
and one name per event, and the time and the detail follow the name in reading order.

- **The marker column is under the target.** A press on the mark or the rule beside an event
  is a press on that event.
- **An event holds no control of its own.** Its `detail` is a string, so nothing inside the
  row has to stay above the target, and nothing a person could press inside it is lost.
- **Text under the target cannot be drag-selected.** List and Card accept the same cost for
  the same pattern.
- **Every event takes the same box.** In a Timeline with at least one interactive event, every
  event is drawn on a surface with room inside it for the fill and the focus mark, the events
  that are read included, so the marks stay on one axis and the rail is one line.

## Recipes (exact tokens)

Tone adds emphasis and never carries meaning. The marker column is `aria-hidden`, so a
signal carried only by the mark would not reach screen-reader users. `title` says what
happened and the colour matches it. Stepper's number follows the same rule.

| Part | Tokens |
| --- | --- |
| marker column | `--pm-space-6` wide; mark and rule share its centre |
| mark, icon | `--pm-space-6` square · radius `--pm-radius-pill` · Icon `sm` |
| mark, dot | `--pm-space-3` square · radius `--pm-radius-pill` · offset `calc((--pm-space-6 - --pm-space-3) / 2)`, which centres both mark types on one axis at every density |
| mark neutral | icon: bg `--pm-neutral-subtle`, `1px solid --pm-border-default`, glyph `--pm-text-secondary` · dot: `--pm-border-strong` |
| mark accent | icon: bg `--pm-accent-subtle`, border `--pm-accent-bg`, glyph `--pm-accent-text` · dot: `--pm-accent-bg` |
| mark status | icon: bg `<tone>.subtle`, border `<tone>.border`, glyph `<tone>.text` · dot: `<tone>.solid` — for `info`, `success`, `warning`, `danger` |
| rule | `1px` of `--pm-border-subtle`, `--pm-space-2` clear of the mark, absent on the last event |
| title | `text.sm` quartet · `--pm-text-primary` |
| time | `text.xs` quartet · `--pm-text-muted` · top gap `2px` |
| detail | `text.sm` quartet · `--pm-text-secondary` · top gap `--pm-space-2` |
| spacing | copy's bottom padding `--pm-space-5` on all but the last event; the rule spans it, so it reaches the next mark whatever the copy's height · marker ↔ copy `--pm-space-3` |
| interactive Timeline | a Timeline with at least one interactive event: every event has `--pm-space-2` padding on every side, the events are `--pm-space-1` apart, and the copy has no bottom padding. The rule runs on through the event's bottom padding and the gap, and from the next event's top edge down to its mark, so it still reaches every mark |
| title, interactive | the link or the button draws the title's recipe: no underline, no box of its own, start-aligned. Its own focus mark is suppressed, because the event draws it |
| interactive event | radius `--pm-radius-md` · `cursor: pointer` |
| interactive event, hover or pressed | bg `--pm-bg-subtle` |
| current event | bg `--pm-selection-surface` · hovered or pressed, `--pm-selection-surface-hover`, which is the same colour in an achromatic system · the text and the marks keep their colours, because the contrast law holds every text role on the selected surface. Selection takes precedence over hover, as in List and Table |
| focus | the shared mark's tokens on the event's edge, drawn inside it at every system's offset (`outline-offset: calc(var(--pm-focus-width) * -1)`), because the events are `--pm-space-1` apart and a mark outside one would reach the next |

The copy is one column on purpose. A timestamp beside the title would be a second column
that must collapse at some width, and a history often ends up in a narrow aside. This
layout works at every width.

**On iOS and Android**: an interactive event is a `Link` or a Button on iOS and one clickable
node on Android, as List's row is, read as its title, its time and its detail, and selected
while it is current. It is at least the hit target tall, 44 points and 48dp, and its copy takes
that height, so the rule still reaches the event's edge. Android has no link role for a control,
so an event with an `href` is announced as the action it is.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| a history | 4 events, mixed marks and tones | `aria-label="Ticket history"` |
| dots only | no `icon` on any event | every event `data-mark="dot"`, no `data-tone` |
| every tone | one event per tone, icon marks | the six marks |
| detail | with and without `detail` | — |
| one event | a single entry | no rule drawn |
| empty | `events={[]}` | renders nothing |
| events that open their detail | 4 events, three with `href`, one read between them | three links; `data-interactive` on their events only |
| the event whose detail is open is current | 3 events with `href`, the first `current` | first link `aria-current="page"` |
| events that are picked | 3 events with `onSelect`, the first `current` | buttons; first `aria-current="true"` |

`requiredSelectors`: `[data-mark="dot"]`, `[data-mark="icon"]`,
`[data-tone="accent"]`, `[data-tone="info"]`, `[data-tone="success"]`,
`[data-tone="warning"]`, `[data-tone="danger"]`, `[data-interactive]:hover`,
`:focus-visible`, `[data-current]`.

Each tone value is listed so that it is proved to have a recipe and not only a type.
`neutral` is the exception, on purpose: it is the rest tone, sets no attribute, and its
recipe is the base rule. An event that is read has no pseudo-class state, because nothing in
it can be hovered, focused or pressed. An interactive event is hovered, focused and pressed,
so those states are listed with the current one.

## Motion

None for an event that is read, because past events do not change. Entries arrive with the
page that fetched them, so there is no entrance to animate. An interactive event's fill
changes over `--pm-motion-duration-control` with `--pm-motion-easing-standard`, the shared
colour feedback. Nothing moves: the event does not scale on a press, and the rail and the
marks stay where they are in every state.

## Icons

Any `IconRole`, always decorative: the marker is `aria-hidden` and the title carries the
text. Relay uses `comment` for a reply, `user` for an assignment, `edit` for a field
change and `confirm` for a resolution.

## A11y

`<ol>` named by `label`, one `<li>` per event. The marker column (mark and rule) is
`aria-hidden`: a coloured dot cannot be read out, and it holds nothing a screen-reader user
would miss. Reading order matches the visual order: what happened, when it happened, then the
detail a reader may skip.

An event that is read has no interactive descendants and is not focusable. The title of an
interactive event is a real `<a href>` or `<button>`, named by the title text alone; the time
and the detail follow it in reading order. Enter opens a link, and Enter or Space presses a
button. Tab moves from one interactive event to the next and passes over the events that are
read. The current event is marked by `aria-current`, and by its fill as well as a colour.

An empty Timeline renders nothing rather than an empty list. Saying "nothing here" is
EmptyState's job and the page's decision, not this component's.

```contract
role root list
name root from label
role link link when events that open their detail
name link from children when events that open their detail
key Enter activates on link when events that open their detail
key Tab moves-focus-next on link when events that open their detail
attr link aria-current=page when the event whose detail is open is current
role button button when events that are picked
attr button aria-current=true when events that are picked
```

## Agent

An agent reads the events a person can open or pick and the current one, and opens or picks
an event, as it picks a List's item. The Timeline reads them from its own list in the
document, with List's functions, so the two read an id the same way. Each event with `href`
or `onSelect` is a choice whose id is its `href`, or its title when it has none, and whose
label is its title. Two events that would share an id are each a choice, because each is a row
a person presses: the second takes ` (2)` after the id and the third ` (3)`. `current` is the
id of the event whose link or button carries `aria-current`, or `null` when none does.

An event that is only read is not a choice: it has no link or button, so a person cannot press
it. A Timeline whose events are all read is not listed. Its words are the page's text, which an
agent reads there, and a person operates nothing in it. Its element is the list only while the
list holds a choice, so the bridge lists the Timeline once an interactive event is drawn and
leaves it out again when none is.

`choose` presses the event's link or button with its own click, so `onSelect` runs, and
`onNavigate`, the application's navigation or the browser takes a link, as for a person's
press; a link the browser follows leaves the page the agent acts on. The current event stays a
link or a button, so choosing it is allowed.

```agent
state items choices when events that open their detail
state current id when events that are picked
action choose id presses title when events that open their detail
```
