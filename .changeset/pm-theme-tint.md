---
'@polymorph/native': patch
---

`.pmTheme(theme)` in SwiftUI also sets the tint to the pairing's `accent.text`, so the system's own
controls take the pairing's colour: a tab bar's selected item, a navigation bar's Back and buttons,
a confirmation dialog's actions. An app that set `.tint` itself for this can drop it; an app that
sets another tint inside keeps it, because the nearer tint wins. The mode stays the app's to pass
(`theme.preferredColorScheme`, or the reader's choice).
