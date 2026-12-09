# Fennel for iOS

The invoicing tool of `apps/landing`, built from Polymorph's SwiftUI members as a person installs
it: a short welcome in the site's own words, signing up with a code, signing in and resetting a
password, five setup steps, and the product: Home, invoices, clients, sending an invoice, plans
and changing plan, and the account. It is a demonstration and is never published to a store. It
makes no network call: every value comes from `Resources/data.json`, which the app bundles.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Fennel/Fennel.xcodeproj -scheme Fennel \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/fennel-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/fennel-build/Build/Products/Debug-iphonesimulator/Fennel.app
xcrun simctl launch booted dev.polymorph.examples.fennel
```

Or open `Fennel.xcodeproj` in Xcode and run the `Fennel` scheme. The project depends on the
package in `platforms/ios` by path, so a change to a member is in the next build, and on
`platforms/ios/Lint` for the `PolymorphLint` plugin, which checks the app's Swift on every build.
Xcode asks once to trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, under a pairing and a mode
(`Sources/FennelKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.fennel \
  -fennel.screen invoice -fennel.pairing harbor_ember -fennel.mode dark
```

`fennel.screen` is one of `LaunchOptions.screens`. Signed out: `welcome`, `signUp`, `verify` (a
new account waiting for its code), `signIn`, `reset`, `resetCode` (the reset's second step).
Signed in: `setup` (`-fennel.step 1` to `5` picks the step), `checkout`, `home`, `tour`,
`invoices`, `invoice`, `overdue`, `draft`, `newInvoice`, `editInvoice`, `clients`, `client`,
`newClient`, `account`, `plan`, `password`, `export` and `missing` (an invoice that is not there).
`-fennel.account new` signs in as a new account with nothing in it, and `robin` as the account
made with the stand-in Google. `-fennel.state loading`, `empty` or `failed` holds every data
screen in that state, and `-fennel.fresh YES` forgets the stored state.

The state is kept in `Application Support/Fennel/state.json` and read at the next launch.
"Reset the demo" on sign-in and in Account puts the seed back and keeps the look.

## The seed

`Resources/data.json` is written from the web app's seed and content by a script, so both apps
hold the same account, clients, invoices, plans, quotes and questions:

```sh
node platforms/ios/Examples/Fennel/seed.mjs
pnpm exec prettier --write platforms/ios/Examples/Fennel/Resources/data.json
```

The script loads `apps/landing` at a fixed instant and writes every instant as minutes, and
every day as days, before it. `Catalog.demoAccount(now:)` resolves them against the moment of
launch, so the account is always current. The pictures in `Resources/Pictures.xcassets` are the
web app's SVGs from `apps/landing/src/art`.

## What is where

| Path                         |                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `Resources/data.json`        | The seed, as above.                                                                                                          |
| `Screens/`                   | The screen specs the emitter reads: sign in, invoices, clients, a client, the account and the password.                     |
| `Sources/FennelKit/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand.                                                       |
| `Sources/FennelKit/`         | The app's own code: the seed's types, the logic, the store, the words, the router, each screen's model and actions, the screens written by hand, the root. |
| `App/FennelApp.swift`        | The app's entry. The Xcode project compiles it with `Sources/` into the app.                                                 |
| `Tests/FennelKitTests/`      | The logic's tests, which `swift test --package-path platforms/ios/Examples/Fennel` runs on macOS.                            |
| `UITests/`                   | UI tests for the simulator: the accessibility audit over every screen and load state, a walk through each flow, and every screen on its side. |
| `Package.swift`              | The library `FennelKit` and its tests, on the package in `platforms/ios` by path.                                            |
| `Fennel.xcodeproj`           | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change.                 |
| `seed.mjs`                   | Writes `Resources/data.json` from the web app's seed.                                                                        |

## Emitted and hand-written screens

The lists, the forms with fixed fields and the settings tree are specs. Their words reach the
emitted view in its model, from `Words.swift`, so no screen writes words of its own.

These are written by hand, each with its reason in its header: the welcome (a page of sections,
carousels and a pricing table built from the catalogue), sign up, the code and reset (steps and a
strength hint that follow what is typed), setup (five steps of different fields), the checkout,
Home (a dashboard whose chart, lists and tasks are built from the account), an invoice (its
actions follow its status), the invoice editor (a list of lines that grows), the plan (each
plan's action follows the plan the account is on), the export and the page for an invoice that
is not there.

`sh platforms/ios/Examples/Fennel/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Fennel
xcodebuild test -project platforms/ios/Examples/Fennel/Fennel.xcodeproj -scheme Fennel \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS: the seed and its offsets, the password digest and
strength, the ledger's totals, days and money, plans and receipts, signing up, in and out,
resetting, invoices from draft to paid with undo, clients, samples, the stored state across
launches, setup, Starter's allowance, the tour and the launch options. The second runs the UI
tests:

- `FlowTests` walks each flow by the names the members publish.
- `AuditTests` runs Xcode's accessibility audit on every screen, on a new account's screens and
  on each data screen held loading, empty and failed. `UITests/Support.swift` lists what the
  audit reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side, and sign up with the keyboard
  up.

`TEST_RUNNER_FENNEL_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder, and `TEST_RUNNER_FENNEL_ONLY=home,plan` runs the screen tests
on those screens only.

## What the app adds to the members

- The person's density choice wraps the app in a DensityScope, the exception ladder's second rung,
  because iOS has no setting for the theme's default density as the web does.
- Mode is a SegmentedControl in Account, because ModeSwitch has no SwiftUI rendering.
- The web offers a design system and a palette apart. iOS carries one pairing for each system, so
  Account offers one Select of the catalogue's pairings.
- The web's drawers are sheets: a new or edited invoice, a client, the checkout and the export.
- The web's tour points at parts of the dashboard; on the phone the Tour's five steps stand over
  Home.
