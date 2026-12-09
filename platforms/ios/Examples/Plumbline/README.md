# Plumbline for iOS

A sales dashboard built from Polymorph's SwiftUI members: the iOS rendering of the web demo in
`apps/sales`. It is a demonstration and is never published to a store. It makes no network call:
every value comes from `Resources/data.json`, which the app bundles, and from what the person does
in the session, which the app keeps in Application Support.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Plumbline/Plumbline.xcodeproj -scheme Plumbline \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/plumbline-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/plumbline-build/Build/Products/Debug-iphonesimulator/Plumbline.app
xcrun simctl launch booted dev.polymorph.examples.plumbline
```

Or open `Plumbline.xcodeproj` in Xcode and run the `Plumbline` scheme. The project depends on the
package in `platforms/ios` by path, and on `platforms/ios/Lint` for the `PolymorphLint` plugin,
which checks the app's Swift on every build. Xcode asks once to trust the plugin;
`-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in as Mara, under a pairing and a mode
(`Sources/PlumblineApp/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.plumbline \
  -plumbline.screen deal -plumbline.id d-1002 -plumbline.pairing journal_umber -plumbline.mode dark
```

- `plumbline.screen` is `overview`, `pipeline`, `list`, `deal`, `win`, `lose`, `new-deal`,
  `forecast`, `accounts`, `account`, `team`, `quotas`, `settings` or `search`.
- `plumbline.id` names the deal `deal`, `win` and `lose` open, or the account `account` opens; an
  id that does not exist opens the missing record.
- `plumbline.account` signs in as `mara`, `tobias` or `priya`.
- `plumbline.pairing` is a catalogue pairing as `system_palette`, and `plumbline.mode` is
  `system`, `light` or `dark`.
- `plumbline.state loading`, `empty` or `failed` holds every data screen in that state.
- `plumbline.query` is what `search` searches for.
- `plumbline.fresh YES` starts from the seed, without what an earlier launch kept.

## What is where

| Path | |
| --- | --- |
| `seed.mjs` | Writes `Resources/data.json` from `apps/sales/src/state/seed.ts`. Its days are offsets from today, which the app resolves at launch. |
| `art.mjs` | Writes the sign-in illustration from `apps/sales/src/art/climb.ts`, light and dark, as vectors in `Resources/Pictures.xcassets`. |
| `Screens/` | The screen specs the emitter reads: sign in, the overview, the forecast, the accounts, settings and search. |
| `Sources/PlumblineApp/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/PlumblineApp/` | The app's own code: the data's types, days and periods, the figures, the state and its reducer, the queries, the model, the router, the words, each emitted screen's model and actions, the screens written by hand and the root. |
| `App/PlumblineApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/PlumblineAppTests/` | The logic's tests on macOS: the seed and its offsets, the figures, every action, the queries, Undo, the state file, the failing load and the router. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen and held state, a walk through each flow, every screen on its side, and the review's screenshots. |
| `Package.swift` | The app's own package, which depends on `platforms/ios` and its lint by path. |
| `Plumbline.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in, the overview, the forecast, the accounts, settings and search are one spec each.
`sh platforms/ios/Examples/Plumbline/emit.sh` writes the emitted views again after a spec
changes, and `pnpm emit:examples --check` fails when one differs from its spec.

The pipeline, a deal, an account, the team and the deal form with its dialogs are written by hand.
The pipeline is a board of Tabs a stage each or a DataTable with bulk moves and deletes; a deal is
a DetailPage with its stage steps, next step, activity and contacts; the team's leaderboard opens
a rep's open work in a row detail, which a spec has no way to pass.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Plumbline
xcodebuild test -project platforms/ios/Examples/Plumbline/Plumbline.xcodeproj -scheme Plumbline \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

- `FlowTests` walks each flow by the names the members publish: a newcomer signing in and opening
  a deal that needs them, a new deal refused then created, a win undone, a loss that needs a
  reason, a deal deleted and brought back, an activity logged, the pipeline searched, a forecast
  category changed, quotas saved, search opening an account, the look changed and the data reset,
  and a change kept across a relaunch.
- `AuditTests` runs Xcode's accessibility audit on every screen, on each held load state, on the
  missing deal and account, and on the deal whose activity fails to load. `UITests/Support.swift`
  lists what the audit reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side.
- `ReviewTests` writes every screen from top to end as pictures, and checks nothing.

`TEST_RUNNER_PLUMBLINE_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder; `TEST_RUNNER_PLUMBLINE_PAIRING` and `TEST_RUNNER_PLUMBLINE_MODE`
set the look the tests launch under.

## What the app adds to the members

- The web's Treemap of the pipeline is one bar a stage, and its Heatmap of wins by rep and week is
  one bar a rep beside the rep's quota: small cells are too narrow to read or press on a phone.
- The pipeline's board is Tabs, one stage at a time, rather than five columns side by side.
- Mode is a SegmentedControl in Settings, since iOS has no ModeSwitch, and the system and palette
  are one choice. Density is applied with `PMDensityScope` at the root.
- Numbers and dates are written as in the United States whatever the phone's region, as the web's
  are: charts and date pickers take `en-US`, and the root sets the locale NumberInput reads.
- Every data screen waits a moment on its first visit, so the loading state is seen in a run with
  no network, and the deal `d-1002` fails to load its activity the first time, so the failure and
  its retry can be seen.
