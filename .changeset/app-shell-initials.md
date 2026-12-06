---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

An `AppShell.NavItem` with no `icon` shows its label's initials in a collapsed rail, by Avatar's
rule ("Web dashboard" is WD), in the glyph's place and colours. It drew an empty tile before. The
initials are hidden from assistive technology, because the label already names the row, and the
open rail does not draw them. The Compose rail draws them too.
