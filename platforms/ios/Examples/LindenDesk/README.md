# Linden Desk for iOS

The front desk of a small group of clinics, built from Polymorph's SwiftUI members: the day at a
clinic, the diary, booking, patients and their intake, the waiting list, the staff rota, the
clinics' hours and services, the practice's figures and the app's settings. It is the iPhone form
of the web demo in `apps/scheduler`. It is a demonstration and is never published to a store. It
makes no network call: the data is the web app's seed, built on the phone, and what the person
does is kept on the phone.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/LindenDesk/LindenDesk.xcodeproj -scheme LindenDesk \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/lindendesk-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/lindendesk-build/Build/Products/Debug-iphonesimulator/LindenDesk.app
xcrun simctl launch booted dev.polymorph.examples.lindendesk
```

Or open `LindenDesk.xcodeproj` in Xcode and run the `LindenDesk` scheme. The app's code is the
package in this folder (`Package.swift`, library `LindenDeskKit`), which depends on the package in
`platforms/ios` by path, so a change to a member is in the next build, and on `platforms/ios/Lint`
for the `PolymorphLint` plugin, which checks the app's Swift on every build. Xcode asks once to
trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

Three accounts sign in with no password: Priya at the front desk, Dr Tomas Adeyemi, a GP, and
Helen Marsh, the practice manager. Each sees what their role has. The desk's PIN, which locks and
unlocks it, starts as `2468`.

A launch can open one screen directly, signed in, under a pairing and a mode
(`Sources/LindenDeskKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.lindendesk \
  -lindendesk.screen rota -lindendesk.account helen -lindendesk.pairing terminal_petrol \
  -lindendesk.mode dark
```

| Option | Values |
| --- | --- |
| `lindendesk.screen` | `today`, `calendar`, `patients`, `patient`, `intake`, `book`, `waitlist`, `entry`, `visit`, `more`, `rota`, `clinics`, `insights`, `settings`, `notyours` or `lock` |
| `lindendesk.account` | `priya`, `tomas` or `helen`; a named screen signs in as Priya unless another is named |
| `lindendesk.pairing` | a catalogue pairing as `system_palette`, such as `journal_umber` |
| `lindendesk.mode` | `system`, `light` or `dark` |
| `lindendesk.state` | `loading`, `empty` or `failed`: every data screen holds that state |
| `lindendesk.record` | the id of the visit, patient or entry a record screen opens; an id nobody has shows the missing record |
| `lindendesk.region` | `en-GB` or `en-US` |
| `lindendesk.tour` | `YES` shows the first visit's tour on a named screen |
| `lindendesk.fresh` | `YES` starts from the seed, with nothing kept from an earlier launch |

## What is where

| Path | |
| --- | --- |
| `Sources/LindenDeskKit/Resources/data.json` | The seed's lists: clinics, services, staff and their weekly hours, leave, names, streets, conditions, notes and the waiting list's wants. `scripts/seed.mjs` writes it from `apps/scheduler/src/data/seed.ts`. |
| `Sources/LindenDeskKit/Seed.swift` | The web app's generator, ported line for line: the same random numbers in the same order, so the phone builds the web app's visits, shifts and patients for the same day and minute. |
| `Sources/LindenDeskKit/Desk.swift` | The app's state: the lists, the person signed in, their preferences, the PINs, the drafts, undo, notices and load states. It keeps itself in `Application Support/LindenDesk/state.json`: the moment the seed was built for, the visits changed since, and the other lists whole. The `Desk+*.swift` files add what each area does. |
| `Sources/LindenDeskKit/Schedule.swift`, `RotaRules.swift`, `InsightsFigures.swift` | The diary's rules (free times, refusals, rooms, days by person or room), the rota's months and the practice's figures. |
| `Sources/LindenDeskKit/Words*.swift` | Every word the app writes, by area, ported from the web app's `words.ts`. |
| `Screens/` | The screen specs the emitter reads: sign-in, Today, booking, patients, intake, the waiting list and adding to it, insights, settings, the PIN, the lock, More and the page a role does not have. |
| `Sources/LindenDeskKit/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/LindenDeskKit/` (the rest) | Each screen's route, which builds its model and actions, and the screens written by hand: a visit and its cancel and move sheets, a patient, an entry, the calendar, the rota and its shift sheet, the clinics and the service sheet. |
| `App/` | The app's entry, and `Assets.xcassets` with the sign-in picture, an SVG kept as a vector. |
| `Tests/LindenDeskKitTests/` | The logic's tests on macOS: the seed against the web's, the diary, Today, booking, the waiting list, patients and intake, the calendar, the rota, the clinics and settings. |
| `UITests/` | UI tests for the simulator: the accessibility audit over every screen and state, the looks, landscape, and a walk through each flow. |
| `LindenDesk.xcodeproj` | The app target and the UI test target. Its groups follow `App/` and `UITests/`, so a new file there needs no project change. |

## Emitted and hand-written screens

Today is one Dashboard spec that repeats a card for each practitioner or room with `$each`, and
draws a free gap's Book button or a visit's status with `$when` on the row. Booking is one FormPage
spec whose four steps are the cases of a `$when` on the step. Patients, the waiting list and More
are ListPage specs; intake, adding to the waiting list and the PIN are FormPage specs; insights is
a Dashboard spec; settings is one tree of rows.

A visit, a patient, an entry, the calendar, the rota and the clinics are written by hand. Their
headers hold actions that change with the record's status and the person's role, and their bodies
mix records, notes edited in place, timelines and EventCalendar. Each file says why in its header.

`sh platforms/ios/Examples/LindenDesk/emit.sh` writes the emitted views again after a spec
changes, and `pnpm emit:examples --check` fails when one differs from its spec.

## The seed

```sh
node platforms/ios/Examples/LindenDesk/scripts/seed.mjs
pnpm exec prettier --write platforms/ios/Examples/LindenDesk/Sources/LindenDeskKit/Resources/data.json \
  platforms/ios/Examples/LindenDesk/Tests/LindenDeskKitTests/parity.json
```

The script reads the web app's seed, writes the lists the Swift generator reads, and writes
`parity.json`: the web's world for Wednesday 9 December 2026 at 10:15. `SeedTests` builds the same
day on the phone and compares them, so a change to the web's seed that the port does not follow
fails there.

## Checks

```sh
swift test --package-path platforms/ios/Examples/LindenDesk
xcodebuild test -project platforms/ios/Examples/LindenDesk/LindenDesk.xcodeproj -scheme LindenDesk \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS. The second runs the UI tests on a simulator:

- `FlowTests` walks each flow by the names the members publish: the first minute (sign in, the
  tour, a check-in, a booking, a cancellation), patients and a record, registering a patient,
  the waiting list, the rota, the clinics, settings, the lock, and a missing record.
- `AuditTests` runs Xcode's accessibility audit on every screen, every data screen in each load
  state, and the practitioner's screens. `FlowTests` runs it at the states a walk reaches.
  `UITests/Support.swift` lists what the audit reports that the app does not cause; anything
  outside the list fails.
- `LookTests` opens every screen in dark mode, under two other pairings and at the largest text
  size. `LandscapeTests` opens every screen with the device on its side.

`TEST_RUNNER_LINDENDESK_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

## What the app adds to the members

- The tab bar holds Today, Calendar, Patients and, for the desk and the manager, the waiting list.
  More holds the rest for the role: the rota, the clinics, insights and settings.
- The web's visit drawer is a pushed page, and its dialogs are sheets.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering.
- The tour is the member's sheet per step, which points at no part of the screen on iOS.
- Theme offers the twelve pairings the iOS package carries.
- A free gap's whole row books it, as its Book button does, because a spec binds a row's press to
  one action for every row of a list.
- Times on a visit, in the diary and in a booking are the clinics' time in London, as the web
  app's are, whatever the phone's own time zone.
- Every data screen's load state comes from the desk and `-lindendesk.state`. The first visit to
  each data screen in a session waits a moment, so its loading state is seen with no network.
