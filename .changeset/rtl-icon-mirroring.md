---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
'@polymorph/recipes': patch
'@polymorph/registry': patch
'@polymorph/conformance': patch
---

Icon mirrors a role that points along the line of reading where the nearest `dir` around it says
`rtl`: `artifact`, `back`, `forward`, `list-bulleted`, `next`, `open-external`, `previous`,
`quote`, `redo`, `send`, `signout` and `undo`, the roles `design/icons.json` marks
`"mirrors": true`. Every other role is drawn as it is. The Icon writes `data-mirrors` on its
`<svg>` and the icon recipe draws it at `scale: -1 1`, so a brand's drawing of one of these roles
is mirrored too. A breadcrumb separator, a pagination arrow, a submenu's chevron, a carousel's
arrows and a Button's `back` icon now point the way the line reads. The engine exports
`iconMirrors(name)` and `MIRRORED_ICON_ROLES`, the registry publishes `icons.mirrored`, and the
system card states the rule. Calendar, DateRangePicker, EventCalendar, Lightbox, TransferList,
Tree and JsonTree no longer mirror their arrows in their own recipes; Tree's and JsonTree's open
chevron turns on its `<svg>`, so the turn composes with the mirror.
