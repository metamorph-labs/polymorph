---
'@polymorph/native': patch
---

SwiftUI and Compose: every pressable runs the pending commit of the field being edited before its
own action, as `Button` does: `Link`'s button form, `SplitButton`'s two halves, `CopyButton`,
`AvatarButton` and a `Menu` item. `DurationInput` on Android and `ColorInput` on iOS and Android
hold their typed text as a pending commit, so a press commits typed counts and a typed hex before
the press's own action, where the press ran with the value from before the typing.
