---
'@polymorph/native': patch
---

A fourth round of fixes to the SwiftUI members from the native demo apps. The generated view
builder initialisers read an optional `children` as they read every other optional slot: a builder
that draws nothing (an `if` that is false, or a `ForEach` over no data) hands the member `nil`, so
`PMChatThread(label:empty:) { ForEach(turns) { … } }` draws its `empty` slot while there are no
turns. AppShell's dock is a region named as the shell's part, so the shell is the first element it
exposes at every text size. Markdown says a citation mark as Citation's name, "{index}. {title}",
and offers each link of a paragraph with a mark as an action. Where the keyboard leaves a
ConversationPage's thread too little room, the page scrolls its header away and the thread fills
the room above the composer. A Dashboard's stat cards in one row are one height. DataTable's list
puts its sort buttons on one line that scrolls sideways. A horizontal BarChart sets its names before
the plot, and a value axis leaves out labels that would collide, along the bottom and, at large text
sizes, up the side. A ConfirmDialog asked for while another presentation is closing, as from a
command of a Menu held by AppShell's topbar, is presented once that presentation has gone.
