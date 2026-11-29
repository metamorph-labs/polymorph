---
"@polymorph/native": patch
---

SwiftUI and Compose: a press of a `Button` or a `ProviderButton` commits the field being edited
before the press's own action runs. `PhoneInput` and `NumberInput` report a typed value when it
commits, and they committed only when their field lost focus. A tap on iOS or Android moves no
focus, and the phone pad and the number pads on iOS have no Return key, so a form's submit read
the value from before the typing: "Send code" with a whole number on the screen sent nothing. The
field now commits first, and its `onChange` runs in the same call as the press, before `onClick`,
the overlay a trigger opens and the form a `submit` button submits. An app that ended editing
itself before reading the fields can drop that code.

On Android the keyboard's action key in `PhoneInput`'s number commits the number before it
submits the form the field is in. On iOS `NumberInput` keeps its draft as text and reads it with
the format's parse strategy when it commits, so it commits on a press as `PhoneInput` does.
