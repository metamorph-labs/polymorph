# Nightjar for iOS

The ops console of `apps/ops`, built from Polymorph's SwiftUI members: the health of a fleet of
services in three environments, deploys that roll out, pause and roll back, incidents with their
timelines, live logs, alert rules, API tokens and the audit trail. It is a demonstration and is
never published to a store. It makes no network call: every value comes from
`Resources/data.json`, which the app bundles, and from a simulation that moves the fleet on while
the app is open.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Nightjar/Nightjar.xcodeproj -scheme Nightjar \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/nightjar-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/nightjar-build/Build/Products/Debug-iphonesimulator/Nightjar.app
xcrun simctl launch booted dev.polymorph.examples.nightjar
```

Or open `Nightjar.xcodeproj` in Xcode and run the `Nightjar` scheme. The project depends on the
package in `platforms/ios` by path, so a change to a member is in the next build, and on
`platforms/ios/Lint` for the `PolymorphLint` plugin, which checks the app's Swift on every build.
Xcode asks once to trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in, under a pairing and a mode
(`Sources/NightjarKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.nightjar \
  -nightjar.screen service -nightjar.pairing harbor_ember -nightjar.mode light
```

`nightjar.screen` is one of `LaunchOptions.screens`: `overview`, `services`, `service`,
`instances`, `config`, `releases`, `deploys`, `deploy` (the failed one), `rollback` (its confirm
open), `archived` (an old deploy whose record fails to load once), `newDeploy`, `incidents`,
`incident`, `newIncident`, `more`, `logs`, `stream`, `rules`, `rule`, `newRule`, `access`,
`token`, `newToken`, `secret`, `audit`, `event`, `settings` or `missing` (a deploy that is not
there). `nightjar.pairing` is a catalogue pairing as `system_palette`. `-nightjar.state loading`,
`empty` or `failed` holds every data screen in that state. `-nightjar.persona tomasz` or `leilani`
signs in as another stand-in account. `-nightjar.incident YES` declares an open incident first,
and `-nightjar.fresh YES` forgets the stored state.

The state is kept in `Application Support/Nightjar/state.json` and read at the next launch.
Settings › Reset the demo data puts the fleet back as seeded and keeps the account and appearance.

## The seed

`Resources/data.json` is written from the web app's seed by a script, so both apps hold the same
people, services, releases, deploys, incidents, rules, tokens and audit trail:

```sh
node platforms/ios/Examples/Nightjar/seed.mjs
pnpm exec prettier --write platforms/ios/Examples/Nightjar/Resources/data.json
```

The script reads `apps/ops/src/data/` and `apps/ops/src/state/state.ts` at a fixed moment and
writes every instant as milliseconds from that moment. `SeedFile.decode` resolves them against the
moment of launch. The metrics, logs and rollouts are not in the file: they are drawn from a seeded
random sequence at launch and on every tick, as the web app draws them.

## What is where

| Path                           |                                                                                                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Resources/data.json`          | The seed, as above.                                                                                                                                             |
| `Screens/`                     | The screen specs the emitter reads: every screen but a service and a missing record.                                                                           |
| `Sources/NightjarKit/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand.                                                                                          |
| `Sources/NightjarKit/`         | The app's own code: the seed's types, the simulation, the store, the words, the router, each screen's model and actions, the screens written by hand, the root. |
| `App/NightjarApp.swift`        | The app's entry. The Xcode project compiles it with `Sources/` into the app.                                                                                    |
| `Tests/NightjarKitTests/`      | The logic's tests, which `swift test --package-path platforms/ios/Examples/Nightjar` runs on macOS.                                                             |
| `UITests/`                     | UI tests for the simulator: the accessibility audit over every screen and load state, a walk through each flow, and every screen on its side.                  |
| `Package.swift`                | The library `NightjarKit` and its tests, on the package in `platforms/ios` by path.                                                                             |
| `Nightjar.xcodeproj`           | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change.                                                    |
| `seed.mjs`                     | Writes `Resources/data.json` from the web app's seed.                                                                                                           |

## Emitted and hand-written screens

Every screen but two is one spec each. Their words reach the emitted view in its model, from
`Words.swift`, so no screen writes words of its own.

A service is written by hand (`ServiceScreen.swift`). Its four tabs each hold a different set of
charts, lists, a Drawer and a ConfirmDialog, and its charts' annotations and baseline are built
from the deploys and rules of the window chosen; a spec cannot build a chart's series from a
model's rows. A record that is not there (`MissingScreen.swift`) is a DetailPage that says what is
missing with one way back.

`sh platforms/ios/Examples/Nightjar/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Nightjar
xcodebuild test -project platforms/ios/Examples/Nightjar/Nightjar.xcodeproj -scheme Nightjar \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS: the seed and its offsets, the simulation, deploys and
their rollouts, rollbacks, incidents, rules, tokens, the stored state across launches, the router,
the launch options, the audit trail's windows and the pairings. The second runs the UI tests:

- `FlowTests` walks each flow by the names the members publish.
- `AuditTests` runs Xcode's accessibility audit on every screen and on each data screen held
  loading, empty and failed. `UITests/Support.swift` lists what the audit reports that the app
  does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side, and the token form with the
  keyboard up.

`TEST_RUNNER_NIGHTJAR_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

## What the app adds to the members

- The person's density choice wraps the app in a DensityScope, the exception ladder's second rung,
  because iOS has no setting for the theme's default density as the web does.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering.
- The web offers a design system and a palette apart. iOS carries one pairing for each system, so
  Settings offers one Select of the catalogue's pairings.
- The web's row menus and Drawers are pushed pages or menus on a page: a token, an audit entry and
  a rule each open on a page of their own.
- The sign-in page draws no picture. The web draws its night scene as an SVG in theme colours at
  run time, and an asset catalog's SVG cannot take the theme's colours.
