---
'@polymorph/engine': patch
'@polymorph/registry': patch
---

The theme plugin's `defaultSystem` option, `docs/consuming.md`, `docs/theming.md` and the system
card say where a first visit's mode comes from: the worn system's `defaultMode`. The plugin takes
no mode of its own. An application that wants a house system to open in another mode lists a
system document of its own, the house document under its own `name` with that `defaultMode`, and
names it in `defaultSystem`. Calling `setMode` on a first visit instead stores the mode as the
reader's choice and runs after the first paint. Nothing about the behaviour changes.
