---
'@polymorph/native': patch
---

`platforms/ios/Starter` is the smallest iOS app built from the SwiftUI members, to copy and
rename: AppShell with two destinations on the system's tab bar, a list whose rows push a page of
their own, a settings page that changes the pairing and the mode, one page emitted from a screen
spec, a unit test and a UI test. Its code is a package with the `PolymorphLint` plugin applied, and
its app and UI test are an Xcode project; Polymorph is named in one line of its `Package.swift`.
Launch arguments open a screen under a pairing (`-screen`, `-pairing`) and hold every page in one
load state (`-state`). `pnpm gate:ios` builds it and runs both tests.
