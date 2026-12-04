---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

The rows of a `Menu`, `ContextMenu`, `SplitButton`, `Select`, `Combobox` and `MultiSelect` drawn
as a bottom sheet, in a window narrower than `30rem`, are pressed with a thumb, so they are taller
and stand further in. At standard density:

| | Before | After |
| --- | --- | --- |
| a row's height (a Select's, Combobox's or MultiSelect's: its least height) | 32px (`--pm-control-height-sm`) | 40px (`--pm-control-height-lg`) |
| a row's side padding | 8px (`--pm-space-3`) | 12px (`--pm-space-4`), so with the list's 4px a row's words start 16px from the sheet's edge, where a phone page's words start |
| a group label's padding, Menu's, ContextMenu's, SplitButton's and Select's | 4px 8px | 8px 12px 4px |
| the list's top padding, Menu's, ContextMenu's, SplitButton's and Select's | 4px | 8px (`--pm-space-3`), so the first row clears the sheet's rounded corners |

A Menu's, ContextMenu's or SplitButton's row keeps its height in a list longer than the sheet's
cap, and the list scrolls. Before, the rows of a long list shrank to their line of text, 21px,
before anything scrolled. The popover above `30rem`, and `presentation="popover"`, draw as before.
TreeSelect's and the date pickers' sheets are unchanged, and so are the SwiftUI and Compose
members.
