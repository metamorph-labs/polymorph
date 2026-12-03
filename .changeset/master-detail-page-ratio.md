---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

MasterDetailPage takes SplitPane's `defaultRatio` and `onCommit`, both optional and under
SplitPane's names: the list's share of the split when it is drawn (default `0.32`, as before), and
the share where a person lets go of the separator or a key moves it. A product stores that share
and passes it back as `defaultRatio` to keep the split across a reload. Vue reports it as
`@commit`, Angular as `(commit)` and an element as `poly-commit`; Svelte, Solid, SwiftUI and
Compose take `onCommit`.
