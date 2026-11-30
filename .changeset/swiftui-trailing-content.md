---
'@polymorph/native': patch
---

SwiftUI: a member's content written as a trailing view builder is its content. `PMCard { … }` drew
it edge to edge as the card's `media`, and `PMDetailPage(…) { … }` beside the page as its `aside`,
because each member also had an initialiser without content whose view builders Swift handed the
trailing closure to. A member with a slot besides `children` (Alert, ArtifactPane, AuthPage, Card,
ChatThread, DetailPage, Dialog, Drawer, FilterBar, SearchPage) no longer has that initialiser; one
with no content passes an empty builder (`PMDialog(title: …, trigger: { … }) { EmptyView() }`) or
uses `init(props:)`.
