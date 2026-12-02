---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A press on a Combobox's or a MultiSelect's field opens its list, as a press on its chevron does,
and PhoneInput's country list opens the same way. Before, a click on the field only focused it,
and only the chevron or a key opened the list. The press may land on the text, on a chip's words
or on the space beside them; focus stays in the text, so the reader can type at once, and the
typing filters the list. Combobox shows every option after the press, as after the chevron, until
the reader types. A full MultiSelect, whose text is read-only, opens too. A press on an open field
leaves it open, and the clear button, a chip's remove button and the chevron keep their own
presses. Keyboard focus alone still opens nothing, so tabbing through a form, or focus put back on
the field by a closing overlay, leaves the list closed; a disabled field opens nothing. No prop
changes. In a window narrow enough for the sheet, a tap on the field opens the sheet, with focus
left in the text as the chevron leaves it.
