---
"@polymorph/native": minor
---

SwiftUI: `PMCalendarDate`, `PMDateRange` and `PMTime` convert to and from Foundation's `Date` in
a calendar's time zone, as the web's `@internationalized/date` values do:
`PMCalendarDate(date, calendar:)` and `date(in:)`, `PMDateRange(start:end:calendar:)`, and
`PMTime(date, calendar:)` and `date(on:calendar:)`. An app no longer writes its own bridge to give
a DatePicker, a DateRangePicker or a TimeInput its value.
