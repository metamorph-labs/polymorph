---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`ConfirmDialog`'s `description` is optional on every platform. A confirm whose consequence is
plain from its question ("Sign out?") draws its title alone above the footer; on iOS the
system's confirmation has no message, and on Android the sheet has no body text. A call that
passes a description draws as before. The spec now writes down where focus starts: on cancel at
`danger`, on confirm at `accent`, in the phrase field with `confirmWith`, however the dialog
opens. It also records that on iOS the system may draw no cancel words: on an iPad and on iOS 26
the confirmation is a popover that a tap outside cancels.
