---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A press on a `DatePicker`'s or a `DateRangePicker`'s field opens its calendar, on every web
renderer. It used to focus a segment and open nothing, so only the calendar button opened it.

- A mouse press, a touch tap or a pen press opens it, on a segment or between or around the
  segments. Focus stays in the field: in the pressed segment, or, for a press between or around
  the segments, in a segment (the last one before the press, else the field's last, and back to
  the first empty one). The calendar takes no focus on this path, so the person can type the date
  at once, and the calendar marks the date they type, or press a day.
- Focus alone opens nothing: Tab, a script's `focus()`, or focus returned to the field. A
  disabled field opens nothing. The clear button and the calendar button keep what they do.
- While the calendar is open, a press on the field leaves it open. Escape closes it and leaves
  focus in the field. A press on a day commits it, closes the calendar and moves focus to the
  calendar button, as before. Focus or a press outside the field and the calendar closes it.
- The calendar button, Enter, Space and Alt+ArrowDown still move focus to the calendar's day.
  Alt+ArrowDown in a segment while the calendar is open moves focus there too.
- Below `30rem`, where the calendar is a sheet, a press on the field opens the sheet with focus
  on the calendar's day, as the calendar button does.

No prop is new and none changed.
