---
"@polymorph/react-ui": patch
"@polymorph/vue-ui": patch
"@polymorph/svelte-ui": patch
"@polymorph/solid-ui": patch
"@polymorph/angular-ui": patch
"@polymorph/elements-ui": patch
"@polymorph/recipes": patch
"@polymorph/native": patch
---

FilterBar can fold its filters behind one control: one optional prop, `fold`. `fold="narrow"`
keeps the filters in the row from a `36rem` bar, as compact fields of one width, and below it
puts them behind an outline "Filters" Button that opens them in Popover's sheet presentation (a
bottom sheet on a phone, a panel anchored to the Button where there is room). `fold="always"`
folds them at every width. The search field, the clear control and the result count stay in the
row, so the clear control still says that something is filtered. The bar measures its own width,
so a bar in a narrow pane folds whatever the window. Without `fold` the bar is unchanged.

The filters in the panel unmount when it closes, so each holds its value in the application
(`value` with `onChange`), as a records screen's filters already do.

`messages` takes its keys one at a time: each key is optional, and a key left out keeps its
English default. It gains `filters`, the fold control's label ("Filters"). Code that passes every
key is unchanged.

SwiftUI: `PMFilterBarProps` takes `fold: PMFilterBarFold?`, and every field of
`PMFilterBarMessages` is optional. Compose: `PMFilterBar` takes `fold`, and every field of
`PMFilterBarMessages` is optional with a `null` default. Both platforms open the filters in
`PMPopover` with `presentation = .sheet`: a sheet on a phone, anchored on a tablet. A Kotlin call
to `PMFilterBar` that passes its arguments by position needs names, because `fold` comes first.
