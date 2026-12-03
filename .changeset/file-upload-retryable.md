---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

A FileUpload item takes an optional `retryable` (default `true`). A failed row whose `retryable`
is `false`, a failure sending again cannot mend such as a file over the size limit, draws no retry
Button even when the field has `onRetry`, and an agent's retry of it is refused. SwiftUI and
Compose take it on `PMFileUploadItem`.
