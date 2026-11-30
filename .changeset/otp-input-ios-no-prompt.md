---
'@polymorph/native': patch
---

OTPInput on iOS no longer shows its name between its first cells. The text field under the cells
was given no prompt, so SwiftUI drew the field's name as its placeholder, and the name showed in
the gaps between the cells while the code was empty. The field keeps the name as its accessible
name.
