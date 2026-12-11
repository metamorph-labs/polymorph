---
'@polymorph/native': patch
---

SwiftUI's and Compose's Markdown take `images` (`PMMarkdownImages`: `.allowed`, the default,
`.refused`, or `.hosts([...])`), and a picture it does not draw is its alt text and is never
requested. Markdown's links and pictures, a cited source's link and a stored document's links
follow the engine's rule for an address from content on both platforms: Markdown allows `tel:` and
refuses a bare name and `//host`, a link target that holds a control character is refused, and a
Citation or SourceList source with a refused address opens nothing. SourceList shows the link's
own host where a source's `domain` disagrees with it.
