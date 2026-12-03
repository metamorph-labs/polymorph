---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements': patch
'@polymorph/elements-ui': patch
---

Where focus starts and returns in a modal surface (Dialog, ConfirmDialog, Drawer, Command,
Lightbox, Tour):

- Focus starts on the body's first tab stop, and a control with a negative `tabindex` is not one.
  A body that starts with a tab strip whose first tab is not the selected one, or a toolbar whose
  stop is not its first button, opens on the stop, where it opened on the first button.
- A Dialog whose field takes focus as it mounts (`autoFocus`) returns focus to the control that
  opened it. In React, Solid and the elements it returned focus to the page's body. Drawer, and
  React's Command and Lightbox, read where focus returns in the same way.
- A dialog opened from a command in a Menu, as a ConfirmDialog guarding a destructive command,
  returns focus to the Menu's trigger, and not to the control nearest where the command was.
  The engine's new `openedFrom` gives that control for the element that had focus.
