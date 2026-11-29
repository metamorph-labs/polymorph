---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

A `Button` that draws its own label keeps it as its accessible name inside a `SettingsRow`. The row
named its control by the row's label, so a "Sign out" Button beside a row that names the person
was announced as the person's name, and a person who speaks the words they see could not name it
(WCAG 2.5.3). On the web the ids a caller passes in `aria-labelledby` now describe a labelled
Button (`aria-describedby`) and still name an icon-only one; on Android the row's label names an
icon-only Button only. A labelled Button in a SettingsRow is now announced by its own words, with
the row's label as its description on the web.
