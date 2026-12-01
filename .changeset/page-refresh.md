---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

ListPage, DetailPage, Dashboard, SearchPage and MasterDetailPage take `onRefresh`, `refreshing`
(default `false`) and `refreshLabel` (default `'Refresh'`, the localization seam). Without
`onRefresh` nothing changes.

- On the web the page draws a Refresh control at the end of its header's actions, after the
  application's own: an icon-only, ghost, neutral Button with the `refresh` icon, named
  `refreshLabel`. While `refreshing` it is `loading` (busy, its press detached), and the page keeps
  drawing what it holds. There is no pull gesture on the web. An app that drew its own Refresh
  Button in `actions` can pass `onRefresh` and `refreshing` instead.
- On iOS the page's scroll view takes SwiftUI's pull to refresh. A pull calls `onRefresh`, and the
  system's spinner shows until `refreshing` is false again; a refresh that ends at once, without
  `refreshing`, ends the pull. The page's own scroll views inside it do not take the pull. An app
  removes its own `.refreshable` and passes the two props.
- On Android the page's scroll container takes Material 3's pull to refresh, its indicator shown
  while `refreshing`, and TalkBack is offered the refresh as an action named `refreshLabel` on the
  page's title (Android's `PMStrings` gains `refresh`, "Refresh"). An app removes its own
  `PullToRefreshBox` and passes the props.
- On both platforms `refreshing` never replaces the body, which `loadStatus` draws, and a page
  whose `loadStatus` is `loading` offers no refresh. MasterDetailPage takes the pull on both panes.
  The page's identifier carries `refresh=ready`, or `refresh=running`, while it offers one.
