---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': patch
---

A `DataTable` column may state its width: `width: 'sm'`, `'md'` or `'lg'` makes its content one,
two or three of `--pm-space-10` wide in `fit` and in `scroll`. Its text wraps at that width,
content that cannot wrap widens the column, and the column takes spare room only after the
others. `DataTableColumnWidth` is now `'fill' | 'sm' | 'md' | 'lg'`; a table that states no width
draws as before. The SwiftUI and Compose tables do not draw the new values.
