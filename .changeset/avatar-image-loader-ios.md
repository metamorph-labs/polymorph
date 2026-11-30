---
'@polymorph/native': patch
---

SwiftUI: `PMAvatar`, and `PMAvatarButton` through it, asks the app's `pmImageLoader` for its
picture first, as `PMImage` does, so a picture from the app's asset catalog or cache is drawn at
once. A `src` the loader does not hold is still fetched as a URL. Compose's Avatar already drew
through `LocalPMImageLoader`.
