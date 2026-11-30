---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

DetailPage's `backLabel` and `onBack` are optional. Given together, they draw the back Button
first, as before. With neither, the page draws no back control and the picture, or the header,
is its first line: a DetailPage pushed onto a SwiftUI `NavigationStack`, whose bar already draws
Back, passes neither and shows one way back instead of two. One without the other draws nothing.
A page that passes both draws as before.

On iOS the generated `PMDetailPageProps` and `PMDetailPage` initialisers now take `title` before
`backLabel` and `onBack`, because required arguments come first: a call that passes `backLabel`
and `onBack` before `title` moves them after it. On Android the named arguments are unchanged.
