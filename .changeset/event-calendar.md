---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`EventCalendar` lays events out on the days and hours they fall on, for a team's schedule,
bookings or shifts. It shows a month grid, a week of hours or one day's hours, with a header that
moves to the previous or next period, to today and to another view. Pass `events` with a wall-clock
`start` and `end` each, and `onSelect` or an `href` per event to let people open one. The engine
exports the layout every renderer draws (`eventCalendarLayout`).
