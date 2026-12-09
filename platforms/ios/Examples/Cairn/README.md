# Cairn for iOS

An issue tracker built from Polymorph's SwiftUI members: the iOS rendering of the web demo in
`apps/tracker`. It is a demonstration and is never published to a store. It makes no network call:
every value comes from `Resources/data.json`, which the app bundles, and from what the person does
in the session, which the app keeps in Application Support.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Cairn/Cairn.xcodeproj -scheme Cairn \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/cairn-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/cairn-build/Build/Products/Debug-iphonesimulator/Cairn.app
xcrun simctl launch booted dev.polymorph.examples.cairn
```

Or open `Cairn.xcodeproj` in Xcode and run the `Cairn` scheme. The project depends on the package
in `platforms/ios` by path, so a change to a member is in the next build, and on
`platforms/ios/Lint` for the `PolymorphLint` plugin, which checks the app's Swift on every build.
Xcode asks once to trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in as Ines, under a pairing and a mode
(`Sources/CairnApp/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.cairn \
  -cairn.screen issue -cairn.issue API-249 -cairn.pairing terminal_petrol -cairn.mode dark
```

- `cairn.screen` is `my-work`, `issues`, `issue`, `new-issue`, `inbox`, `projects`, `project`,
  `board`, `cycles`, `cycle`, `team`, `person` or `settings`.
- `cairn.issue` and `cairn.project` name the record `issue`, `project` and `board` open; a key that
  does not exist opens the missing record.
- `cairn.account` signs in as `ines`, `tomasz` or `mireille`.
- `cairn.pairing` is a catalogue pairing as `system_palette`, and `cairn.mode` is `system`, `light`
  or `dark`.
- `cairn.state loading`, `empty` or `failed` holds every data screen in that state.
- `cairn.fresh YES` starts from the seed, without what an earlier launch kept.

## What is where

| Path | |
| --- | --- |
| `Resources/data.json` | The web demo's seed, written by `seed.mjs` from `apps/tracker/src/data/seed.ts`. Its days are offsets from today and its moments minutes from today's midnight, which `Clock` resolves at launch. |
| `Resources/Pictures.xcassets` | The sign-in illustration, the web app's SVG kept as a vector. |
| `Screens/` | The screen specs the emitter reads: sign in, My work, Issues, the new-issue form, Inbox, Projects, Cycles, Team and Settings. |
| `Sources/CairnApp/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/CairnApp/` | The app's own code: the data's types, the clock, the rich-text markup, the list's logic, the model, the router, the words, each screen's model and actions, the screens written by hand (an issue, a project, its board and a cycle) and the root. |
| `App/CairnApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/CairnAppTests/` | The logic's tests on macOS: the seed and its offsets, filters, sort, pages, search, the markup, the charts' numbers, changes and undo, comments and mentions, the inbox, saved views, the new issue's faults and the session kept across a launch. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen and held state, a walk through each flow, and every screen on its side. |
| `Package.swift` | The app's own package, which depends on `platforms/ios` and its lint by path. |
| `Cairn.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in, My work, Issues, the new-issue form, Inbox, Projects, Cycles, Team and Settings are one
spec each. Projects, Cycles and Team repeat a card with `$each`; the form shows a restored draft and
a sub-issue's parent with `$when`.

An issue, a project, its board and a cycle are written by hand. An issue's fields save as they
change, its description is edited in place, and its comments thread with replies, which is more
than a spec's DetailPage composes. A project and a cycle build their charts' rows from the issues.
The board's columns are Tabs whose cards each carry a menu.

`sh platforms/ios/Examples/Cairn/emit.sh` writes the emitted views again after a spec changes, and
`pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Cairn
xcodebuild test -project platforms/ios/Examples/Cairn/Cairn.xcodeproj -scheme Cairn \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

- `FlowTests` walks each flow by the names the members publish: signing in, search and its empty
  state, a refused and then accepted new issue, deleting with undo, a comment with a mention, the
  flaky issue's retry, the missing issue, the inbox kept read across a relaunch, resetting the
  demo data, signing out, and moving a card on the board.
- `AuditTests` runs Xcode's accessibility audit on every screen and on each held load state.
  `UITests/Support.swift` lists what the audit reports that the app does not cause; anything
  outside the list fails.
- `LandscapeTests` opens every screen with the device on its side, and the form with the keyboard
  up.

`TEST_RUNNER_CAIRN_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

## What the app adds to the members

- The board shows one column at a time, as Tabs with counts: a phone's width does not hold the
  web's columns side by side.
- An issue's description and comments are written in a small markup in a Textarea, which the app
  turns into the rich-text document: RichTextInput has no SwiftUI rendering.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering.
- Density is applied with `PMDensityScope` at the root, the one way a phone app sets it.
- Every data screen waits a moment on its first visit, so the loading state is seen in a run with
  no network, and `API-249` fails its first load, so the failed state and its retry can be seen.
