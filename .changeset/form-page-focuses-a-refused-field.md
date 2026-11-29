---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`FormPage` moves focus to the first invalid field after a submit its handler refused by marking
fields invalid, once the page is drawn with the errors. On the web a handler that moved focus
itself, to an ErrorSummary, a dialog or the next page, keeps it. SwiftUI and Compose do the same
after every submit that leaves a field invalid: keyboard focus for a field that takes text and
VoiceOver's for any other on iOS, focus into the field's control on Android.
