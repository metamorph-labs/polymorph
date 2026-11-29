---
'@polymorph/engine': minor
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': minor
---

A Timeline event can open its detail or be picked, as a List item can. Each `TimelineEvent` takes
three optional fields with List.Item's meaning: `href` makes the title a link, `onSelect` makes it a
button (or runs beside the link's click), and `current` marks the event whose detail is open, with
`aria-current` (`page` on a link, `true` on a button) and `data-current`. The link's or the
button's target covers the event's row, so each event is one tab stop named by its title, and the
row carries `data-interactive`. The Timeline takes `onNavigate`, the routing seam for every event
with an `href`; without it the application's navigation given to `PageTransitions` routes the
click, in React and in Vue, Svelte, Solid, Angular and the elements alike, and with neither the
browser follows the link.

A Timeline with an interactive event draws every event on the same box: `--pm-space-2` inside on
every side, `--pm-space-1` between events, the rule carried through to every mark. An interactive
event washes in `--pm-bg-subtle` under the pointer or a press, the current one is filled with the
selected surface, and the focus mark is drawn on the event's edge. A Timeline whose events take
none of the new fields is drawn, announced and server-rendered exactly as before: no control, no
tab stop, no client component in React, and no entry for an agent.

An agent on the page reads the events a person can open or pick, and the current one, and chooses
one, as it picks a List's item (`state items`, `state current`, `action choose`). The engine's
`listItems`, `currentListItem` and `chooseListItem` read an `<ol>` as they read a `<ul>`.

The SwiftUI and Compose Timelines take the same fields (`PMTimelineEvent.href`, `onSelect`,
`current`, `PMTimelineProps.onNavigate`): an event is a `Link` or a Button on iOS and one clickable
node on Android, selected while current, at least the hit target tall.
