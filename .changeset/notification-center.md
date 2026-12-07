---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

`NotificationCenter` is new: the bell for a product's top bar. Put it in `AppShell`'s `topbar`
with `label="Notifications"` and the notifications the product keeps as `items` (each with an
`id`, a `title`, an optional `description`, `time`, avatar or icon and `href`, and `read`). The
bell names and draws the unread count, or `unreadCount` when the product knows more than it has
loaded, and announces a rise politely. Its panel lists the notifications, marks each unread one
in words, and offers "Mark as read" on a row (`onRead`) and "Mark all as read" (`onReadAll`); a
row opens through its link, `onNavigate` or `onSelect`. `loading`, `hasMore` and `onLoadMore`
load further windows, and `messages` carries every word it writes. Use `Toast` for the outcome of
an action that leaves by itself, and this for what stays until it is read.
