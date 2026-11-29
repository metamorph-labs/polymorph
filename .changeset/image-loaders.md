---
'@polymorph/native': patch
---

Image takes a picture the app holds itself on both platforms. On iOS, `PMImageLoader` in the
environment (`.environment(\.pmImageLoader, …)`) is asked first for each `src` and returns a SwiftUI
`Image`; `PMImageLoader.assets(in:)` draws the pictures of an asset catalog by name, which have no
address for `AsyncImage`. A `src` the loader does not hold is fetched as a URL, as before. On
Android, `PMImageLoader.decoding { src -> … }` makes a loader from a function that reads and
decodes a picture, such as a file in the app's `assets`: it decodes off the main thread, once for
each `src` while the loader lives. `fit` is `contain` by default on every platform, and the spec
now says so.
