---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

The theme sheet tells the browser each mode's `color-scheme`, so what the browser draws follows
the mode: a scrollbar, a date field's picker, a text field's autofill and the canvas under the
page. Before, a page in dark mode had the browser's light scrollbar. An inverse region declares
the other mode's scheme.

An empty `MultiSelect` or `TagInput` starts its text at `Input`'s inset, and a `MultiSelect`'s
chevron sits where `Select`'s and `Combobox`'s do. Before, both were at a chip's distance from the
edge, so the placeholder and the chevron did not line up with the field beside them. Chips keep
their place. On iOS and Android the placeholder and the entry start at Input's inset
too.
