---
'@polymorph/native': patch
---

SwiftUI and Compose: a `Button` fills the column of a `Stack` whose `align` is `stretch`, the
default, as it already does on the web, where the Stack's flex column stretches it. A Button in a
default Stack was as wide as its label on iOS and Android, so the same screen drew a full-width
button on the web and a narrow one on a phone, and a Button beside a ProviderButton could not
match its width. In an `Inline`, a Stack with another `align`, or inside another member, a Button
keeps its label's width, and an icon-only Button stays square. A screen that put Buttons in a
default Stack on a phone now draws them full width; a Stack with `align="start"` keeps them
narrow.
