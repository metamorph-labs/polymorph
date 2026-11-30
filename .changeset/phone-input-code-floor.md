---
'@polymorph/recipes': patch
'@polymorph/native': patch
---

PhoneInput never cuts the calling code. The country has a floor that shows a code of four
characters with its plus sign, beside the number's floor of fourteen digits. A row that holds both
stays one line, the country taking the room first, as before; a narrower row, such as a sign-in
card on a phone or a card on a 320px page, now wraps: the number goes under the country and each
is as wide as the row, where before the country shrank until its code was cut ("+4…"). A field
narrower than the number's floor no longer scrolls sideways. The SwiftUI and Compose PhoneInput
lay out the same row, with both floors growing with Dynamic Type and the font scale.
