---
'@polymorph/react-ui': patch
'@polymorph/recipes': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`ToolCall` and `Plan` take a `stopped` status, so a reply the reader stopped leaves no call or
step running. A stopped call or step draws the muted `stop` glyph, is not busy and says "Stopped";
a Plan's status line names a stopped step as it names a failed one. When a run is stopped, set
its running calls and steps to `stopped` and the steps that never started to `skipped`.
`messages.status.stopped` is optional, so a catalog written before it still type-checks and says
the English word for it. On iOS and Android the status enums gain `.stopped` / `Stopped`; a Swift
`switch` over `PMToolCallStatus` or `PMPlanStatus` needs the new case.
