---
'@polymorph/native': patch
---

The SwiftUI and Compose SearchPage draw Skeleton rows in the results region while `loadStatus` is
`loading` and the page has no `children` to keep, as on a first search, as every other archetype
draws while it loads. Before, the region drew nothing. A page loading over the last results keeps
them, as before, which is the web's `pending`.
