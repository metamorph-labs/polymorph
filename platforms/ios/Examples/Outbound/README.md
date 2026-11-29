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
  CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/outbound-build/Build/Products/Debug-iphonesimulator/Outbound.app
xcrun simctl launch booted dev.polymorph.examples.outbound
```

Or open `Outbound.xcodeproj` in Xcode and run the `Outbound` scheme. The project depends on the
package in `platforms/ios` by path, so a change to a member is in the next build.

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
| `Resources/art/` | One illustration for each scene of a stay, as `<stayId>-<index>.webp`, and `pictures.json` with each one's alt text. The set is shared with the Android and web apps. |
| `Screens/` | The screen specs the emitter reads: Settings, the two steps of Sign in and the three steps of Book. |
| `Sources/OutboundExample/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/OutboundExample/` | The app's own code: the data's types, the clock, money, the stores, the router, the pictures' list, the screens written by hand (Explore, a stay, Trips, the itinerary, the budget, the assistant) and the root. `platforms/ios/Package.swift` builds it as the target `OutboundExample`, which no product exports. |
| `App/OutboundApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/OutboundExampleTests/` | The logic's tests, which `swift test --package-path platforms/ios` runs on macOS: the data and its day offsets, currency, Explore's filters, the booking steps and their summary, the pictures, the trips list, the assistant's script player and the budget's figures. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen, and a walk through each flow. |
| `Outbound.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

A screen spec is one tree of members with bindings. It has no way to repeat an element over a
list and no condition. So a screen whose body is a list of the app's records is written by hand:
Explore's results, a stay's amenities and reviews, the trips, the itinerary's days and bookings,
and the assistant's turns. The budget is written by hand because a spec cannot hand `BarChart` its rows.
Sign in and Book are a spec for each step, and a store shows the step it is on.

`sh platforms/ios/Examples/Outbound/emit.sh` writes the emitted views again after a spec changes.

## Checks

```sh
swift test --package-path platforms/ios --filter OutboundExampleTests
xcodebuild test -project platforms/ios/Examples/Outbound/Outbound.xcodeproj -scheme Outbound \
  -destination 'platform=iOS Simulator,name=iPhone 17' CODE_SIGNING_ALLOWED=NO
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

- The tab bar and the navigation stacks are SwiftUI's own, because AppShell has no form with a
  tab bar. Every pushed page (a stay, Book, the itinerary, the budget) is shown under the system's
  navigation bar, which gives the way back and the edge swipe. The bar carries no title, because
  each page draws its own.
- Explore's five filters open from one Button in a sheet (Dialog), because FilterBar puts its
  controls in a column on a phone, which pushes the first stay off the screen.
- Explore waits a moment before its first results and shows placeholders, so the loading state is
  seen in a run with no network.
- A stay's pictures are files in the app's bundle, handed to Image and Lightbox as file addresses.
- A picture that can be pressed is a Card that is a link around an Image, because Image takes no
  press. On Explore the press opens the stay, and on a stay it opens the Lightbox.
- A stay's screen is composed from the layout members and not from DetailPage, which draws the
  name before anything it is handed: the product opens a stay with its picture.
- The budget's three Stats are laid out by the app on a phone, the first across the width and two
  side by side, because Dashboard gives a phone one Stat a line.
- "Until departure" is the app's words ("5 days 14 hours") until the last day, when Countdown
  shows the seconds. Countdown's largest unit is the hour.
- The assistant's approval is a Card with two Buttons, because ApprovalCard is a warning or a
  danger and booking a dinner is neither.
- The map on a stay's page is a drawing in the vocabulary's Bespoke zone. MapKit loads its tiles
  from the network, which this app does not use.
- A form's submit ends editing before it reads the fields (`Editing.swift`), because PhoneInput
  and NumberInput report a typed value when their field loses focus.
