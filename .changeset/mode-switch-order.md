---
"@polymorph/react-ui": patch
"@polymorph/vue-ui": patch
"@polymorph/svelte-ui": patch
"@polymorph/solid-ui": patch
"@polymorph/angular-ui": patch
"@polymorph/elements-ui": patch
"@polymorph/native": patch
---

ModeSwitch takes `order`: the three modes in the order its segments are drawn, each once, such as
`['system', 'light', 'dark']`. It reorders and never removes a mode, because a ModeSwitch without
System is a light and dark toggle, and one without a pinned mode offers no choice. An order that
leaves a mode out or names one twice draws the default order, with a development warning.
Without `order` the segments are Light, Dark and System, as before. The arrow keys and an agent's
list of choices follow the order drawn.

Compose: `PMModeSwitch` takes `order: List<PMModePreference>?`. iOS has no ModeSwitch.
