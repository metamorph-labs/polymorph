# Fernlight for iOS

A media studio built from Polymorph's SwiftUI members: the iOS rendering of the web demo in
`apps/fernlight`. Saltmarsh Collective keeps a library of pictures, with albums and versions, and
makes Tideline Postcards, a podcast of short episodes. It is a demonstration and is never published
to a store. It makes no network call: every value comes from `Resources/data.json` and the
drawings in `Resources/Pictures.xcassets`, which the app bundles, and from what the person does,
which the app keeps in Application Support.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Fernlight/Fernlight.xcodeproj -scheme Fernlight \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/fernlight-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/fernlight-build/Build/Products/Debug-iphonesimulator/Fernlight.app
xcrun simctl launch booted dev.polymorph.examples.fernlight
```

Or open `Fernlight.xcodeproj` in Xcode and run the `Fernlight` scheme. The project depends on the
package in `platforms/ios` by path, and on `platforms/ios/Lint` for the `PolymorphLint` plugin,
which checks the app's Swift on every build. Xcode asks once to trust the plugin;
`-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in as Mara, under a pairing and a mode
(`Sources/FernlightApp/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.fernlight \
  -fernlight.screen episode -fernlight.id kelp-forest -fernlight.pairing terminal_petrol \
  -fernlight.mode dark
```

- `fernlight.screen` is `sign-in`, `home`, `library`, `add`, `photo`, `edit`, `albums`, `album`,
  `episodes`, `new-episode`, `episode` or `settings`.
- `fernlight.id` names the picture, album or episode `photo`, `edit`, `album` and `episode` open;
  an id that does not exist opens the missing record.
- `fernlight.part` is the part of an episode it opens on: `chapters`, `notes`, `transcript`,
  `takes` or `release`.
- `fernlight.account` signs in as `mara`, `jun`, `tessa`, `dev` or `wren`.
- `fernlight.pairing` is a catalogue pairing as `system_palette`, and `fernlight.mode` is
  `system`, `light` or `dark`.
- `fernlight.state loading`, `empty` or `failed` holds every data screen in that state.
- `fernlight.query` is what the library searches for.
- `fernlight.fresh YES` starts from the seed, without the session or the files an earlier launch
  kept.

## What is where

| Path | |
| --- | --- |
| `seed.mjs` | Writes `Resources/data.json` from `apps/fernlight/src/data/seed.ts`, its moments as minutes before launch, and `Resources/Pictures.xcassets` from the web app's drawings, kept as vectors. |
| `Screens/` | The screen specs the emitter reads: sign in, Albums, Episodes, the new-episode form and Settings. |
| `Sources/FernlightApp/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/FernlightApp/` | The app's own code: the data's types, the library's search and the show's logic, the sounds, the notes' markup, the files kept on the phone, the model, the router, the words, each emitted screen's model and actions, the screens written by hand and the root. |
| `App/FernlightApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/FernlightAppTests/` | The logic's tests on macOS: the seed, search, filters, order and pages, every act with its undo, versions and copies, the release, takes, preferences, reset, the session across launches, the held states, the palette, the sounds and the markup both ways. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen, part and held state, a walk through each flow, every screen on its side, and the review's screenshots. |
| `Package.swift` | The app's own package, which depends on `platforms/ios` and its lint by path. |
| `Fernlight.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in, Albums, Episodes, the new-episode form and Settings are one spec each.
`sh platforms/ios/Examples/Fernlight/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

Home, the library, adding pictures, a picture, the editor, an album and an episode are written by
hand. The library's cards share one set of acts between their Menu, their long press and the
selection. An episode's parts are Tabs: the chapters, the show notes, the transcript, the takes and
the release.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Fernlight
xcodebuild test -project platforms/ios/Examples/Fernlight/Fernlight.xcodeproj -scheme Fernlight \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

- `FlowTests` walks each flow by the names the members publish: signing in, searching and starring
  a picture, a picture deleted and put back, pictures selected and moved, adding refused with no
  picture, an album refused then made, an episode refused then started, a scheduled episode
  published and put back, a chapter added, the notes written, the mode changed and the demo reset,
  and signing out.
- `AuditTests` runs Xcode's accessibility audit on every screen, on every part of an episode, on
  each held load state, on the missing records, on the picture whose file is missing and on the
  episode whose audio fails its first load. `UITests/Support.swift` lists what the audit reports
  that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side.
- `ReviewTests` writes every screen and every part of an episode from top to end as pictures, and
  checks nothing.

`TEST_RUNNER_FERNLIGHT_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder; `TEST_RUNNER_FERNLIGHT_PAIRING` and `TEST_RUNNER_FERNLIGHT_MODE`
set the look the tests launch under.

## What the app adds to the members

- The show notes are written in a small markup in a Textarea, which the app turns into the
  rich-text document RichTextContent draws: RichTextInput has no SwiftUI rendering.
- A palette's colours are drawn as Images of one colour each, as the web app draws them, because no
  member draws a colour the app names. The pictures are made from their pixels by the app's image
  loader.
- The drawings seeded with the demo are vectors; the editor opens pixels, so a drawing is drawn to
  a PNG before ImageEditor opens it.
- The seeded sounds are made from their seeds as WAV files when first played, as the web app makes
  them. A take is recorded with `AVAudioRecorder`, the microphone asked for on the first press.
- AudioPlayer takes no position from the app on iOS, so a chapter or a transcript line is marked
  as it is heard but a press on it does not move the player there, as it does on the web.
- Mode is a SegmentedControl in Settings, and spacing is applied with `PMDensityScope` at the root.
- Every data screen waits a moment on its first visit, so the loading state is seen in a run with
  no network, and the audio of "Fog signal" fails its first load in a launch, so the failed state
  and its retry can be seen.
