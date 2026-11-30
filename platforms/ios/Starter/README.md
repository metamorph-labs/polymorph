# Starter

The smallest iOS app built from Polymorph's SwiftUI members: AppShell with two destinations on the
system's tab bar, a list whose rows open a page of their own, a settings page that changes the
pairing and the mode, one page emitted from a screen spec, a unit test and a UI test.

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

`emit.sh` runs the Polymorph command line at the release `Package.swift` names. The emitted view
is never edited by hand: change its spec and run `emit.sh` again.

## In this repository

This directory is the template `polymorph init <dir> --platform ios` writes an app from. Here
`Package.swift` names Polymorph by its path, so the starter builds against the members beside it,
and `pnpm emit:examples` writes `HomeView.swift`. An app that `init` writes names Polymorph by URL
at the release of the command line that wrote it, and carries its own name and bundle identifier
in place of `Starter` and `dev.polymorph.starter`
([docs/native.md](../../../docs/native.md#a-starter-app-on-ios)).
