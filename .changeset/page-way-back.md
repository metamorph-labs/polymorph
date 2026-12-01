---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

PageHeader takes `backLabel` and `onBack`. Given together, they draw the page's way back on a row
of its own above the title: a ghost, neutral, small Button with the `back` icon, named
`backLabel`, `--pm-space-2` above the title and before the `<h1>` in the document, where
DetailPage draws its own. With neither, or one of them, nothing is drawn and the header is drawn
as before.

ListPage, Dashboard, FormPage, SettingsPage, SearchPage and ConversationPage take the same two
optional props and hand them to their PageHeader. MasterDetailPage takes them as `pageBackLabel`
and `onPageBack`, because its `backLabel` and `onBack` are the way from the detail to the list; in
its one-pane arrangement with the detail alone, both ways back are drawn. DetailPage's way back,
and MasterDetailPage's way to the list, are drawn by the same part as PageHeader's, so all of them
draw alike; neither changes what it draws. The DetailPage back's box carries
`data-detail-page-part="back"`, and PageHeader's `data-page-header-part="back"`.

The SwiftUI and Compose renderings take the same props and draw the same Button above the title.
A page pushed onto a navigation stack whose bar draws the system's Back passes neither. An app
that put a "Back" Button in a Dashboard's or a MasterDetailPage's `actions` can move it to these
props.
