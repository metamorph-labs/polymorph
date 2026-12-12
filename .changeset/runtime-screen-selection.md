---
"@polymorph/screen": patch
"@polymorph/engine": patch
"@polymorph/react": patch
"@polymorph/react-ui": patch
"@polymorph/elements-ui": patch
"@polymorph/cli": patch
"@polymorph/tools": patch
---

A run-time screen can load only the members and the generated vocabulary fragments its host admits.
A React host selects tree-shakeable definitions from `@polymorph/react-ui/screen` with
`createScreenMembers` and draws them with `SelectiveScreenView`; that selection is the view's
default allowlist. `ScreenView` is unchanged: it draws any member map against the complete
vocabulary, and a map from `createScreenMembers` too. `<poly-screen members="…">` loads the same
selective metadata, and the complete vocabulary with no `members`. Streaming text updates are
coalesced to one render per animation frame, and the final update still flushes at once. React
member handles enter the agent registry only while a bridge exists, and name tips share one
delegated page controller instead of listeners on each control.
