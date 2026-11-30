# Starter

The smallest iOS app built from Polymorph's SwiftUI members: AppShell with two destinations on the
system's tab bar, a list whose rows open a page of their own, a settings page that changes the
pairing and the mode, one page emitted from a screen spec, a unit test and a UI test. Copy this
directory to start an app.

## Run it

Open `Starter.xcodeproj` in Xcode and run the `Starter` scheme. Xcode asks once to trust the
`PolymorphLint` plugin, which checks the app's Swift on every build. From a terminal:

```sh
swift test                      # the unit test, on the Mac
xcodebuild test -project Starter.xcodeproj -scheme Starter \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' -skipPackagePluginValidation
```

A launch can open a screen under a pairing, with every page held in a load state:

```sh
xcrun simctl launch booted dev.polymorph.starter -screen settings -pairing terminal/petrol -state failed
```

`-screen` is `home`, `item` or `settings`; `-pairing` is a catalogue pairing as `system/palette`;
`-state` is `loading`, `empty` or `failed`.

## What is where

| Path | |
| --- | --- |
| `Package.swift` | The app's code as the library `StarterKit`, its test, and Polymorph, with the red rules applied. |
| `Sources/StarterKit/` | The root and its router, the store, the two pages written by hand, and `HomeView.swift`, which `emit.sh` writes from `Screens/home.json`. |
| `App/` | The app's entry and its asset catalog, whose icon is a placeholder. |
| `UITests/` | Launches each screen and keeps a screenshot of it. |

## Make it yours

Rename `Starter` (the directory, the project, its targets and scheme, `StarterKit`, `StarterApp`),
set the bundle identifier `dev.polymorph.starter` in the project, and in `Package.swift` replace
the line that names Polymorph by its path with the line under it that names the release by URL.
