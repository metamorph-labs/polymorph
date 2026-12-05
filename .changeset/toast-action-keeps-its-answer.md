---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A toast whose action updates it in place keeps the update. An "Undo" that answered under the
toast's own id (`toast({ id, title: 'Undone' })`) had its answer dismissed with the toast, because
the action's press dismisses the toast by id after it runs. The press now leaves a toast the
action updated. A toast whose action does not update it is dismissed as before, and `onClick`
still runs before `onDismiss`.

A file list in FileUpload starts at the dropzone's edge. The list kept the browser's own inset,
so each row stood 40px in from the zone.
