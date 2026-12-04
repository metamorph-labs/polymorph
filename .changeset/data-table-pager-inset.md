---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `DataTable`'s pager and bulk bar stand the pane inset, 16px at standard density, in from the edge
of the panel or page the table sits on, as the table's first and last cells do. The pager takes it
on its sides and below it, where its words ended at a panel's edge and a rounded corner cut them;
the 12px above it is unchanged. The bulk bar takes it above it and on its sides, where it had none;
the 8px under it is unchanged. Inside a `Card` they take nothing more, because the card's own inset
is already round them. The SwiftUI and Compose tables are unchanged.
