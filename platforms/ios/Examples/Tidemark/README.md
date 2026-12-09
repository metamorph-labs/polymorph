# Tidemark for iOS

Tidemark, the analytics workspace, built from Polymorph's SwiftUI members: an overview of the
numbers a growth team opens the day with, saved reports of seven kinds, the accounts behind a
number, segments, annotated dates and the app's settings. It is the iPhone form of the web demo in
`apps/analytics`. It is a demonstration and is never published to a store. It makes no network
call: the event stream it reads is built on the phone from the web app's seed, and what the person
changes is kept on the phone.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Tidemark/Tidemark.xcodeproj -scheme Tidemark \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/tidemark-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/tidemark-build/Build/Products/Debug-iphonesimulator/Tidemark.app
xcrun simctl launch booted dev.polymorph.examples.tidemark
```

Or open `Tidemark.xcodeproj` in Xcode and run the `Tidemark` scheme. The app's code is the package
in this folder (`Package.swift`, library `TidemarkKit`), which depends on the package in
`platforms/ios` by path, so a change to a member is in the next build, and on `platforms/ios/Lint`
for the `PolymorphLint` plugin, which checks the app's Swift on every build. Xcode asks once to
trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

Three accounts on Ferrule's growth team sign in with no password: Noor Castellanos, head of
growth, Tobias Lindqvist, product analyst, and Amara Okonkwo-Reyes, lifecycle marketer.

A launch can open one screen directly, signed in, under a pairing and a mode
(`Sources/TidemarkKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.tidemark \
  -tidemark.screen report -tidemark.record r-funnel -tidemark.pairing harbor_ember \
  -tidemark.mode dark
```

| Option | Values |
| --- | --- |
| `tidemark.screen` | `overview`, `reports`, `report`, `new`, `accounts`, `account`, `drill`, `segments`, `segment`, `newsegment`, `annotations`, `annotation`, `details`, `newreport`, `settings` or `search` |
| `tidemark.record` | the id of the report, account, segment or annotation a record screen opens, or the kind of a `new` report; an id nothing has shows the missing record |
| `tidemark.account` | `noor`, `tobias` or `amara`; a named screen signs in as Noor unless another is named |
| `tidemark.pairing` | a catalogue pairing as `system_palette`, such as `journal_umber` |
| `tidemark.mode` | `system`, `light` or `dark` |
| `tidemark.state` | `loading`, `empty` or `failed`: every data screen holds that state, and a failed screen's retry ends the hold |
| `tidemark.fresh` | `YES` starts from the seed, with nothing kept from an earlier launch |

## What is where

| Path | |
| --- | --- |
| `Sources/TidemarkKit/Engine/` | The web app's engine (`apps/analytics/src/logic`, `data`, `state`, `format.ts`, `words.ts`), ported from the Android app's Kotlin port: the stream generator, the query engine for each kind of report, segment rules, formats, the state and its reducer, the state file and every word the app shows. It imports Foundation only. |
| `Sources/TidemarkKit/Resources/seed.json` | The web's saved reports, folders, segments, pins, annotations, the overview's choices and the goals, with dates as days before the seed day. |
| `Sources/TidemarkKit/Store.swift` | The store the screens observe: the session, the notice with its Undo, the router and the loads. The stream is built off the main thread at launch. The state is written to `Application Support/tidemark-state.json` a moment after a change and when the app leaves the screen. |
| `Sources/TidemarkKit/TidemarkRoot.swift`, `Router.swift` | The frame: sign-in, AppShell with five tabs, Search and the account menu on a tab's first screen, the screens pushed on each tab, the sheets and the Toast. |
| `Screens/` | The screen specs the emitter reads: sign-in, the library, a report's details, accounts, search, segments, annotations and an annotation, settings, and the page for a missing record. |
| `Sources/TidemarkKit/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/TidemarkKit/` (the rest) | Each emitted screen's route, which builds its model and actions, and the screens written by hand: the overview, a report and its controls, an account, a segment's rules and the choice of a new report's kind. Each says why in its header. `Charts.swift` binds a report's result to the chart member its kind draws. `TidePicture.swift` draws the sign-in picture in the pairing's colours. |
| `Tests/TidemarkKitTests/` | The logic's tests on macOS: the stream and eight reports against the web's, queries, formats, rules, the state, the store, and each screen's rows, filters and checks. |
| `UITests/` | UI tests for the simulator: the accessibility audit over every screen and load state, the looks, landscape, and a walk through each flow. |
| `scripts/seed.mjs` | Writes `seed.json` and the test's `web-stream.json` from the web app. |
| `Tidemark.xcodeproj` | The app target and the UI test target. Its groups follow `App/` and `UITests/`, so a new file there needs no project change. |

## The seed

```sh
node platforms/ios/Examples/Tidemark/scripts/seed.mjs
```

The script reads the web app's seed and engine, writes the two JSON files and formats them.
`StreamTests` builds the web's stream for 3 December 2026 on the phone and compares the accounts,
the events and eight reports' tables, so a change to the web's engine that the port does not
follow fails there.

## Emitted and hand-written screens

`sh platforms/ios/Examples/Tidemark/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Tidemark
xcodebuild test -project platforms/ios/Examples/Tidemark/Tidemark.xcodeproj -scheme Tidemark \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS. The second runs the UI tests on a simulator:

- `FlowTests` walks each flow by the names the members publish: the first minute, the library,
  saving a report, a segment, an annotation, settings and a missing record.
- `AuditTests` runs Xcode's accessibility audit on every screen and every data screen in each load
  state. `UITests/Support.swift` lists what the audit reports that the app does not cause; anything
  outside the list fails.
- `LookTests` opens every screen in dark mode, under two other pairings and at the largest text
  size. `LandscapeTests` opens every screen with the device on its side.

`TEST_RUNNER_TIDEMARK_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

## What the app adds to the members

- The tab bar holds Overview, Reports, Accounts, Segments and Annotations. Search, which stands in
  for the web's command palette, and the account menu, with Settings and Sign out, are on the
  navigation bar of each tab's first screen.
- The accounts behind a chart's mark are pushed over the screen the mark is on, so Back returns to
  the chart.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering. Theme offers
  the twelve pairings the iOS package carries.
- A report's table is shared as a CSV file through the system's share sheet.
- Every data screen's load state comes from the store and `-tidemark.state`. The first visit to
  each data screen in a run waits as long as Settings asks, so its loading state is seen with no
  network.
