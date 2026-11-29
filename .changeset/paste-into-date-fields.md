---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

Pasting into a segmented field fills it. Text of more than one character that arrives in a
segment of `DatePicker`, `DateRangePicker`, `TimeInput`, `MonthInput` or `DurationInput` as one
insertion (a paste, a drop, dictated words, a keyboard's suggestion) is read whole and spread
over the segments from the focused one, on every web renderer. It used to go into the focused
segment alone: the React date fields showed every digit in that one segment and kept no date, and
the other fields took the first segment's digits or nothing.

- A date in the locale's own order fills the field with or without separators (`10/12/2026`,
  `10122026`), and an ISO date fills it by name in any locale (`2026-12-10`, and
  `2026-12-10T09:30` where the field shows a time).
- A date written with its month's name in the field's locale fills the month by name, and the
  day and the year by their widths, whatever order the text has them in: `10 Dec 2026`,
  `Dec 10, 2026` and `December 10, 2026` in `en-US` and `en-GB`, `10. Dezember 2026` in `de-DE`.
  A weekday's name before the date is skipped (`Thu, 10 Dec 2026`), and `MonthInput` takes
  `Dec 2026`.
- Text that holds a word the field does not know writes nothing, so digits beside it are never
  read as another date. The words known are the locale's month, weekday and day period names,
  the words its own formats write between a date's parts, and ISO 8601's `T` and `Z`; in
  `DurationInput`, its unit names.
- `DateRangePicker` reads on from its start into its end, so one paste of two dates fills the
  range (`10/12/2026 – 14/12/2026`, `2026-12-10/2026-12-14`, `Dec 10, 2026 – Dec 14, 2026`).
- `TimeInput` takes AM or PM from the text, and reads an hour past twelve on a 24-hour clock in a
  12-hour field. `MonthInput` takes `12/2026` and `2026-12`. `DurationInput` takes `1 12 30`,
  `2h 30m` and ISO 8601's `PT90M`.
- A value a segment cannot hold ends the reading there, a read-only or disabled field takes
  nothing, and no segment shows the raw text. A date the text completes is reported through
  `onChange` once.

Nothing changes for typed keys, and no prop is new. `@polymorph/engine` exports the readers a
vendored or hand-written field uses: `insertedText`, `isSegmentText`, `readSegmentText`,
`typeTextIntoSegments` and `typeTextIntoDuration`. Each foundation re-exports them.
