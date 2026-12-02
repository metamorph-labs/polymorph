# DatePicker

A date field with segmented keyboard entry and a Calendar popup.

Behaviour comes from **React Aria** `useDatePicker` / `useDateField` / `useDateSegment` +
`@internationalized/date` (`README-substrates.md` §3.6). The repo's existing Radix positioning
places the popup, and the popup takes no focus scope of its own. The segments keep DOM focus.
The calendar takes focus only when the user opens it from the trigger or with Alt+ArrowDown
(`README-substrates.md` §4's one permitted hand-off: trigger → calendar, owned by Radix as in a
popover). A press on the field opens it too, and leaves focus in the segments, as the A11y
section says.

The field works **without** the popup. The segments are the primary input and the calendar is
an aid. This justifies the calendar's bundle cost (`README-substrates.md` §8): typing,
stepping, validation and serialisation all work without opening the popup, so a keyboard user
never needs the grid.

## Anatomy

```
[field — Input grammar]
  [segments: [dd] [sep] [mm] [sep] [yyyy]]  — locale-ordered
  [calendar trigger: iconOnly ghost "calendar"]
[popup — panel hosting Calendar]
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `defaultValue` / `onChange` | `CalendarDate \| null` | — | `@internationalized/date`, never `Date` (Calendar's law). At `granularity` `'hour' \| 'minute'` the pair is `CalendarDateTime \| null`, the same package's datetime type, still without a time zone. `name` serializes ISO-8601 at the granularity |
| `minValue` / `maxValue` / `isDateUnavailable` | Calendar's | — | forwarded; segment entry outside range marks invalid |
| `locale` / `firstDayOfWeek` | Calendar's | — | locale also orders the segments |
| `granularity` | `'day' \| 'hour' \| 'minute'` | `'day'` | time adds segments, not a new component, and a datetime is the same machinery with more segments. Time granularities append `time-input.md`'s cells after the date segments, dayPeriod included; that spec defines them. The popup stays a month grid. It sets the date part and leaves the time unchanged (the substrate merges them). Time is typed and stepped, never picked. The hour cycle follows the locale here; the `hourCycle` override belongs to TimeInput, not to the datetime |
| `clearable` | `boolean` | `false` | Input's clear affordance; `onChange(null)`, segments return to placeholders |
| `size` / `placeholder-less` | `'sm' \| 'md' \| 'lg'` | `'md'` | no free-text placeholder. Empty segments show their own pattern (`dd`, `mm`, `yyyy`, localized) |
| `disabled` / `invalid` / `name` / `id` | Input's | — | `name` serializes ISO-8601 |
| `presentation` | `'auto' \| 'popover'` | `'auto'` | `'auto'` shows the popup as a sheet below `30rem` (see the sheet section below; conventions §12). `'popover'` keeps the popper at every width. There is no always-`'sheet'` value, because a bottom sheet is wrong on a wide pointer screen and the closed union excludes it |
| `messages` | `{ showCalendar: string; clear: string; chooseDate: string; previousMonth: string; nextMonth: string; empty?: string }` | English | every label the picker uses that `Intl` cannot supply *(the localization seam)*: the trigger, the clear control, the popup's accessible name, Calendar's two month labels, and `empty`, what an unfilled segment says as its value. The two month labels are forwarded to Calendar, so one catalog entry serves both |

The English `messages` are `Show calendar`, `Clear`, `Choose a date`, `Previous month` and
`Next month`. `empty` is optional, so a catalog written before it still fits: left out, an
unfilled segment says `Empty`, which React Aria says in the page's locale on React and a
generated member says in English.

Attributes: field `data-size`, `data-invalid?`, `data-disabled?`,
`data-state="open|closed"` (popup); segments `data-segment="day|month|year"`
(+ `"hour|minute|dayPeriod"` at time granularities),
`data-placeholder?` (unfilled); popup `data-presentation="sheet"` while drawn
as a sheet (per conventions §12).

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| field | Input's container recipe verbatim, content left-aligned as a segment row · gap `2px` around separators · seat `--pm-shadow-control` (`none` disabled), Input's seat row, shared by the field family |
| segment | `text.{size map}` per conventions §2 · `--pm-text-primary` · `font-variant-numeric: var(--pm-font-numeric)` (tabular figures, so segments keep their width as digits change) · padding-inline `2px` · radius `--pm-radius-sm` |
| segment placeholder | `--pm-text-muted` (the unfilled pattern) |
| segment focused | bg `--pm-accent-subtle` · text `--pm-accent-text` (the transient position, using the hover-wash family, not selection: focus is *at* the month, which is not yet chosen) |
| separator | locale's literal (`/`, `.`, `-`) · `--pm-text-muted` |
| calendar trigger | Button `ghost/neutral/{size} iconOnly icon="calendar" label="Show calendar"` · trailing, inside the field (Input's clear-slot geometry) |
| popup panel | Select's panel surface (`--pm-bg-overlay` · `1px --pm-border-subtle` · `--pm-radius-lg` · `--pm-shadow-overlay`) · padding `0` (Calendar brings its own `--pm-space-3`) · popper bottom-**end** aligned to the field, `sideOffset 2` (the grid is wider than the field, and end alignment keeps it under the trigger) |
| popup content | `Calendar` verbatim (`calendar.md`), with no restyling; the value passes both ways |

**The sheet, below `30rem`**: under `presentation="auto"` the popup becomes conventions §12's
sheet: bottom-attached, full-width (the popper alignment rows no longer apply), §12's cap,
safe-area insets, `sheet` motion and `data-presentation="sheet"`. **Calendar sits inside the
sheet verbatim.** The grid, its cells and its month navigation are unchanged from
`calendar.md`. The segments stay the primary input at every width, and the field itself never
becomes a sheet. The one permitted focus hand-off still works in the sheet: trigger → the
calendar's focused day, Escape back to the trigger, and selection closes the sheet and returns
focus to the field. A press on the field opens the sheet the same way, onto the calendar's
focused day, because the sheet covers the field. If it does not, the sheet does not ship (§12).

## FormField integration

As for Input: FormField's label targets the field group (`role="group"` +
`aria-labelledby`), and description and error go through `aria-describedby` on the group.
`invalid` from context colours the container exactly as in Input. Segment-level validity (a
typed `31` in February) appears as the field's `invalid` plus `aria-invalid` on the invalid
segment.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| empty | no value | segments `data-placeholder` |
| filled | `defaultValue` | formatted per locale |
| open | `defaultOpen` | `data-state="open"`; Calendar present with the value selected |
| locale order | `locale="en-US"` vs `"de-DE"` | segment order differs |
| clearable | value + `clearable` | clear present |
| out-of-range typed | beyond `maxValue` | `data-invalid` |
| datetime | `granularity="minute"` + `defaultValue` | time segments after the date, one field |
| invalid / disabled | each | `data-invalid` / `data-disabled` |

`requiredSelectors`: `:focus-visible`, `[data-state="open"]`,
`[data-placeholder]`, `[data-invalid]`, `[data-disabled]`.

## Motion

Popup: Select's `scale-fade`, `surface` class, origin-aware (top-end here). Segment focus
changes `stateFeedback` colour only, because text around a caret must not move. Value changes
never animate the segments, because the digits are data. At `none` or under reduced motion,
the patterns' projections apply.

## Icons

`calendar` (trigger, labelled). Calendar's own `previous`/`next` arrive with it.

## A11y

React Aria's date field pattern: a `role="group"` field, and each segment a
`role="spinbutton"` with `aria-valuetext` (the full formatted value, or `messages.empty` while
the segment is unfilled). Arrows increment and
decrement, digits type through, and left and right move between segments. DOM focus stays in
the segments. The trigger opens the popup on a press, Enter or Space, and so does Alt+ArrowDown in
a segment (React Aria's shortcut); either moves focus to the calendar's focused day.
Escape returns focus to the trigger (Radix popover behaviour; this is the one hand-off).
Selecting a date closes the popup, updates the segments and returns focus to the field.
The clear button clears on a press, Enter or Space, as Input's does, and focus moves to the first
segment, because the button leaves with the value.
`aria-live` on the group announces the completed date once, not per keystroke. RTL orders
segments and popper alignment correctly.

```contract
role field group
role segment spinbutton when filled
key ArrowUp increments on segment when filled
key ArrowDown decrements on segment when filled
key ArrowRight moves-focus-next on segment when filled
key ArrowLeft moves-focus-previous on segment when filled
key Alt+ArrowDown opens on segment
key Enter opens
key Space opens
focus on-open day
key Escape closes when open
focus on-close trigger
key Enter closes on day when open
```

**A press on the field.** A press on the field opens the calendar: a mouse press, a touch tap
or a pen press, on a segment or between or around the segments. Focus stays in the field, so the
person can type the date at once or press a day, and the calendar takes no focus on this path.
Focus is in the pressed segment, or, for a press between or around the segments, in the last
segment before the pressed point, else the field's last segment, and from there back to the
first of the empty segments before it. That is React Aria's rule for a press on its field,
counting segments only: its own rule counts the field's buttons too, and a press on the field's
padding would put focus on the trigger, where typed digits go nowhere. `focus on-open day` holds
for the trigger, Enter, Space and Alt+ArrowDown, and Alt+ArrowDown in a segment moves focus to
the calendar's focused day while the calendar is open.

Focus alone opens nothing: Tab, a script's `focus()`, or the focus a closing calendar returns to
the trigger. A disabled field opens nothing, and a press on the clear button or the trigger
keeps its own action. While the calendar is open, the field is not outside it: a press
on the field leaves it open and does not close it in between, and focus that moves among the
field's segments and buttons keeps it open. Typed digits change the date, and the calendar marks
the date they make. Escape closes the calendar and leaves focus in the field. A press on a day
commits it, closes the calendar and returns focus to the trigger. Focus or a press outside the
field and the calendar closes it, so no calendar is left open behind the page's focus, and a
press on the clear button counts as outside. Tab from the last segment reaches the trigger.

The contract grammar has `click activates` and no word for a press that opens a popup and
leaves focus where it is, so this is `@polymorph/conformance/date-field-press`'s, which every
web renderer's law calls. On iOS and Android a tap on the field opens the platform's own picker.

**Text inserted whole.** Text of more than one character that arrives in a segment as one
insertion (a paste, a drop, dictated words, a keyboard's suggestion, an autofill) is read whole
and spread over the segments, from the focused one on. One inserted character is typed, as a key
is. The rule is the engine's (`packages/engine/src/dates/segment-text.ts`), and every renderer of
every segmented field uses it:

- The text is read as runs of digits and as words, which are runs of letters. Punctuation and
  spaces are separators of any kind, and they are skipped. A segment takes the next run. A run longer than the segment's width, four
  digits for a year and two for any other segment, gives the segment its first digits and leaves
  the rest to the next segment, so `10122026` fills the day, the month and the year in a
  day-first locale. The digits may be the locale's own.
- A run of exactly four digits followed by a run of one or two is a date written year first, as
  ISO 8601 writes it, because no day and no month has four digits. Its runs fill the year, the
  month and the day by name, so `2026-12-10` fills the field in any locale, from any of its date
  segments. At a year the test holds only before anything else is read into the field, because a
  year takes four digits in its own place: the year that ends one date is not the start of the
  next. A `T` after the date starts its time, on a 24-hour clock, which fills the hour and the
  minute where the field shows them (`2026-12-10T09:30`) and is dropped where it does not.
- A word that names a month in the field's locale sets the month by name: a long or a short
  name as `Intl` writes it, in any case, with a full stop or without, or three letters or more
  that begin one month's long name and no other (`Sept`). The runs beside the name fill the day
  and the year by their widths, whatever order the text has them in and whatever order the field
  shows: a run of one or two digits next to the name is the day, and a run of four digits before
  or after them is the year. `10 Dec 2026`, `Dec 10, 2026`, `December 10, 2026` and
  `2026 Dec 10` fill 10 December 2026 in `en-US` and in `en-GB`, and `10. Dezember 2026` fills
  it in `de-DE`, from whichever segment holds focus. A run of two digits is never the year of
  such a date, and a date with no year leaves the year as it was. A time after the date fills
  the time segments where the field shows them (`Dec 10, 2026, 9:30 PM`). Months are named in
  the Gregorian calendar only.
- Every word in the text must be one the reader knows, or the text writes nothing at all. A
  wrong date written without a sign is worse than no date, and digits read beside a word that is
  not understood may mean something else: in `en-US`, the digits of `Dec 10, 2026` alone say 20
  October of the year 26. The words known are a month's name, a weekday's name, a day period's
  name, the words the locale's own formats write between a date's parts (`at` in `en-US`, `de`
  in `es-ES`, `年` in `ja-JP`) and ISO 8601's `T` and `Z`. Every name is the field's locale's.
  An English name in a field of another locale is not read, because `Mar` is the short name of
  Tuesday in French, Spanish and Italian. So `due 10 Dec 2026`, `10/12/2026 UTC` and
  `10 Dec 2026 to 14 Dec 2026` write nothing in `en-GB`, and `Dec 10, 2026` writes nothing in
  `de-DE`.
- A weekday's name is skipped where it stands before a date or after one: `Thu, 10 Dec 2026`.
  Between the runs of one date it writes nothing. A word that names a weekday and a month, as
  `mar` does in `es-ES`, is the month after a run (`10 mar 2026`). Before the date it is the
  weekday when a month's name follows it there (`mar, 10 mar 2026`), and otherwise the text
  writes nothing. A month's name the rule cannot place writes nothing too: `10 – 14 Dec 2026`
  has two runs before one name.
- At a time granularity the day period follows `time-input.md`'s rule: letters that name it set
  it, and an hour a 12-hour field cannot show is read on a 24-hour clock.
- A value its segment cannot hold ends the reading there. The segments read before it keep their
  values, and nothing after it is written, so the field never holds a value typing could not
  give it. A day is held to the month and the year the same text gives, and to the field's own
  where the text gives none: `31/02/2026` writes nothing in a day-first locale, and `2026-02-31`
  writes the year and the month.
- In a date written in digits alone, a year of two digits is the year it says, as a typed one
  is.
- A disabled field takes nothing, and text with no digits and no month's name changes nothing. The browser's own
  insertion is always stopped, so a segment never shows text the field did not write.
- Focus moves to the last segment written, and stays where it is when none was. The field
  reports through the path typing uses: `onChange` once, with the date the text completes, and
  the group's one announcement.

A paste arrives as the browser's `beforeinput` with the input type `insertFromPaste`, no `data`,
and the text under `text/plain` in the event's `dataTransfer`, on Chromium, Firefox and WebKit
alike; dictated words and a keyboard's insertion arrive as `insertText` with the text as `data`.
The engine's `insertedText` reads both. A composition's text cannot be stopped before it is
written, and is not read by this rule.

The contract grammar has keys and clicks and no word for inserted text, so this is
`@polymorph/conformance/segment-text`'s, which every web renderer's test calls. On iOS and Android the field is not
typed (`docs/native.md`), and the platform's own picker takes no text.

## Agent

An agent reads the value, whether the popup is open and whether the field is disabled or
invalid, and sets the value, clears it, and opens and closes the popup. The value is ISO 8601
text in the form the member's value writes itself at its granularity: `2026-07-15` for a day,
`2026-07-15T09:30:00` at `hour` and `minute`, and the empty string while the field holds no
date. The field reports an agent's value through `onChange` as it reports a person's entry,
controlled or not. Text in any other form is refused, and so is a time finer than the field's
segments, which a person cannot enter. A day outside `minValue` and `maxValue`, or one
`isDateUnavailable` refuses, is refused too, with the reason: a person who types one sees the
field marked invalid, and an agent is told why instead of leaving an invalid field. The calendar
button, the clear button and the Calendar in the
popup are the picker's own parts, so the picker withholds them and the bridge lists the
DatePicker in their place. The picker withholds two regions, the field and the popup with its
Calendar, so neither the calendar button nor the Calendar is listed while the popup is open. A
disabled field lists no action.

```agent
state value text
state open boolean as panel present
state disabled boolean as field data-disabled
state invalid boolean as field data-invalid
action set text sets value calls onChange
action clear sets value calls onChange
action open sets open
action close sets open
withholds contents
```
