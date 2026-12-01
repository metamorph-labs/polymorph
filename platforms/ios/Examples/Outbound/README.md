# Outbound for iOS

A trip planner built from Polymorph's SwiftUI members: an app with a tab bar, navigation, forms,
a keyboard and state, where every other use of the members draws one alone. It is a demonstration
and is never published to a store. It makes no network call: every value comes from
`Resources/data.json`, which the app bundles, and from what the person does in the session.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Outbound/Outbound.xcodeproj -scheme Outbound \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/outbound-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/outbound-build/Build/Products/Debug-iphonesimulator/Outbound.app
xcrun simctl launch booted dev.polymorph.examples.outbound
```

Or open `Outbound.xcodeproj` in Xcode and run the `Outbound` scheme. The project depends on the
package in `platforms/ios` by path, so a change to a member is in the next build, and on
`platforms/ios/Lint` for the `PolymorphLint` plugin, which checks the app's Swift on every build.
Xcode asks once to trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in, under a pairing and a mode
(`Sources/OutboundExample/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.outbound \
  -outbound.screen budget -outbound.pairing terminal_petrol -outbound.mode dark
```

`outbound.screen` is `explore`, `stay`, `book`, `trips`, `itinerary`, `budget`, `assistant` or
`settings`. `outbound.pairing` is a catalogue pairing as `system_palette`. `-outbound.state loading`,
`empty` or `failed` holds every data screen in that state, so each one can be looked at.

## What is where

| Path | |
| --- | --- |
| `Resources/data.json` | The product's data and words, with every value unchanged and the layout Prettier gives a JSON file. Its days are offsets from today, which `Clock` resolves at launch. |
| `Resources/Pictures.xcassets` | One illustration for each scene of a stay, the image set `<stayId>-<index>`, an SVG kept as a vector. The set is shared with the Android and web apps. Image draws a picture by its name through `PMImageLoader.assets()`, which the root installs. |
| `Resources/pictures.json` | Each picture's stay, place and alt text. |
| `Screens/` | The screen specs the emitter reads: Sign in, Book, Trips, the budget and Settings. |
| `Sources/OutboundExample/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/OutboundExample/` | The app's own code: the data's types, the clock, money, the stores, the router, the pictures' list, the screens written by hand (Explore, a stay, the itinerary, the assistant) and the root. `platforms/ios/Package.swift` builds it as the target `OutboundExample`, which no product exports. |
| `App/OutboundApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/OutboundExampleTests/` | The logic's tests, which `swift test --package-path platforms/ios` runs on macOS: the data and its day offsets, currency, Explore's filters, the booking steps and their summary, the pictures, the trips list, the assistant's script player and the budget's figures. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen, and a walk through each flow. |
| `Outbound.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in and Book are one spec each, whose steps are the cases of a `$when` on the step the store
is on. Trips repeats a card for each trip with `$each`. The budget hands its charts their rows and
lays its panels out with `Dashboard.Panel`. Settings is one tree of rows.

Explore, a stay, the itinerary and the assistant are written by hand. Explore's results each hold a
Carousel whose slides are data, which a spec cannot build. A stay is composed from the layout
members ("What the app adds", below). The itinerary groups and orders its days itself, and the
assistant draws each turn from what it holds.

`sh platforms/ios/Examples/Outbound/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios --filter OutboundExampleTests
xcodebuild test -project platforms/ios/Examples/Outbound/Outbound.xcodeproj -scheme Outbound \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS. The second runs the UI tests on a simulator:

- `FlowTests` walks each flow by the names the members publish: signing in by code and by a
  provider, Explore's search, filters and empty state, a stay and its photos, the three steps of
  Book and the trip they add, Trips, a day of the itinerary, a ticket, cancelling a booking, the
  budget, an assistant turn that streams, one that is stopped and an approval, and Settings.
- `AuditTests` runs Xcode's accessibility audit (`performAccessibilityAudit`) on every screen, and
  `FlowTests` runs it at the states a walk reaches. `UITests/Support.swift` lists what the audit
  reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side.

`TEST_RUNNER_OUTBOUND_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

`pnpm gate:ios` builds and tests the `OutboundExample` target with the rest of the package. It
does not build the Xcode project or run the UI tests.

## What the app adds to the members

- A stay's screen is composed from the layout members and not from DetailPage. A DetailPage
  under the system's navigation bar, which gives the way back and the edge swipe, would take no
  `backLabel` and draw no way back of its own, and it takes the picture above its title (`media`).
- The map on a stay's page is a drawing in the vocabulary's Bespoke zone. MapKit loads its tiles
  from the network, which this app does not use, and the vocabulary has no map.
- Explore waits a moment before its first results and shows placeholders shaped like a result, so
  the loading state is seen in a run with no network.
- The itinerary's flights, trains, meals and stays take the nearest icon roles (`send`,
  `delivery`, `time`, `home`), because no role means any of them.
- A notice gives a success haptic as well as a Toast, which no member offers.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering.
- Every data screen's load state comes from the app's own stores and `-outbound.state`.
