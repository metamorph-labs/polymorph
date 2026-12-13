---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

On a phone, a Combobox or MultiSelect sheet no longer sits under the keyboard or under its own
field. The sheet runs from the field's bottom edge to the top of the keyboard, and the field
scrolls up when the space under it is short. A press on the field opens the whole list without
the keyboard, and a second press raises the keyboard to type. A row tapped on a touch screen
leaves focus in the field's input. This also applies to PhoneInput's country.

A MultiSelect or TagInput chip no longer cuts its label short in Safari on iOS. A Combobox or
MultiSelect value that is cut short ends in an ellipsis, as Input's does, so PhoneInput's country
on a phone reads "+91 I…" in place of "+91 In". An Alert's ghost action starts its label in the
text's column.

AppShell warns in development when `contentLayout="page"` holds a page archetype (ListPage,
FormPage and the others), which insets the page twice. The engine exports `holdSheetKeyboard`,
`followSheetField` and `watchArchetypeInPage`.
