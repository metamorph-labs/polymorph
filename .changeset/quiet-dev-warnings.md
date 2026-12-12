---
'@polymorph/solid': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/engine': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
'@polymorph/solid-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/conformance': patch
---

A Solid member no longer leaves computations that are never disposed. A prop the caller gives
as a conditional expression is read through a memo, and a member read it outside any owner:
in a `watchEffect` run, in an event handler, in a callback after a promise, and when the agent
bridge read the member's state. Each such read made a memo that stayed subscribed to the
caller's signals, and a development build warned `computations created outside a createRoot`.
A `watchEffect` run is now owned by its member, and a prop read outside an owner is read inside
a root disposed at once.

React's ContextMenu names its menu by the surface it opened from, in the popper and in the
sheet, as the other web renderers do. React's Select and MultiSelect name the list in the sheet
from its first render when a `<label for>` names the field.

An Angular member that is destroyed emits nothing. Combobox reported its blur in a timer, and
RichTextInput reported focus leaving after its field was removed, each after Angular had
destroyed the output (NG0953). `followFieldFocus` reports no leave after it is stopped.

The elements' render queue leaves out an element that has left the document. WebKit orders such
an element against the document by an order of its own, so a part could render before the
member that adopts it and warn that it is outside that member.

DataTable measures its columns in a frame only while it is in the document, and the range
calendar's Escape cancels a span only while its grid is in the document, in the Vue, Svelte,
Solid, Angular and elements renderings.

BarChart in `mode: "diverging"` warns that its data is all one sign only when the data the
application gave is, not when a reader hides one side in the legend.

A states fixture entry may name the development warnings it provokes in `warns`, and
`@polymorph/conformance/warnings` lets a test expect them: each is kept off the console, and the
test fails if one does not come.
