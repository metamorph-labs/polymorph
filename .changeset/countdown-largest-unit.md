---
"@polymorph/engine": minor
"@polymorph/react-ui": minor
"@polymorph/vue-ui": minor
"@polymorph/svelte-ui": minor
"@polymorph/solid-ui": minor
"@polymorph/angular-ui": minor
"@polymorph/elements-ui": minor
"@polymorph/native": minor
---

Countdown takes `largestUnit`, `'hour'` (the default) or `'day'`. With `'day'`, a time of a day or
more is written with the days in front of the clock, as the locale abbreviates a number of days
(`5d 01:02:05`), and said with them ("5 days, 1 hour, 2 minutes, 5 seconds"). It is
`largestUnit: .day` in SwiftUI and `largestUnit = PMCountdownLargestUnit.Day` in Compose. Nothing
changes for a Countdown that does not pass it: the hours still count past a day (`121:02:05`).

The spec and `until`'s doc comment on every platform now list the forms `until` is read in. A
time followed by a zone's name in brackets, which `ZonedDateTime.toString()` writes, names no
moment and draws nothing; pass `toInstant().toString()`.
