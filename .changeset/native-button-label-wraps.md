---
'@polymorph/native': patch
---

SwiftUI: a `Button`'s and a `ProviderButton`'s label wraps at the accessibility text sizes, as the
system's buttons do, and the control grows to hold it. It was held to one line and cut with an
ellipsis, so at the largest sizes a label lost most of its words. Below those sizes it keeps to
one line, as on the web.
