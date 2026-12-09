# Brindle for iOS

A team wiki built from Polymorph's SwiftUI members: the iOS rendering of the web demo in
`apps/wiki`. It is a demonstration and is never published to a store. It makes no network call:
every value comes from `Resources/data.json`, which the app bundles, and from what the person does
in the session, which the app keeps in Application Support.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Brindle/Brindle.xcodeproj -scheme Brindle \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/brindle-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/brindle-build/Build/Products/Debug-iphonesimulator/Brindle.app
xcrun simctl launch booted dev.polymorph.examples.brindle
```

Or open `Brindle.xcodeproj` in Xcode and run the `Brindle` scheme. The project depends on the
package in `platforms/ios` by path, and on `platforms/ios/Lint` for the `PolymorphLint` plugin,
which checks the app's Swift on every build. Xcode asks once to trust the plugin;
`-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in as Priya, under a pairing and a mode
(`Sources/BrindleApp/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.brindle \
  -brindle.screen page -brindle.id eng-incident -brindle.pairing terminal_petrol -brindle.mode dark
```

- `brindle.screen` is `home`, `spaces`, `space`, `page`, `edit`, `new-page`, `history`, `search`,
  `changes`, `more`, `people`, `person`, `templates`, `archive`, `help` or `settings`.
- `brindle.id` names the record `space`, `page`, `edit`, `history` and `person` open; an id that
  does not exist opens the missing record.
- `brindle.account` signs in as `priya`, `tomas` or `ines`.
- `brindle.pairing` is a catalogue pairing as `system_palette`, and `brindle.mode` is `system`,
  `light` or `dark`.
- `brindle.state loading`, `empty` or `failed` holds every data screen in that state.
- `brindle.query` is what `search` searches for.
- `brindle.fresh YES` starts from the seed, without what an earlier launch kept.

## What is where

| Path | |
| --- | --- |
| `seed.mjs` | Writes `Resources/data.json` from `apps/wiki/src/data/seed.ts`. Its moments are minutes from today's midnight and its days offsets from today, which `Clock` resolves at launch. |
| `Resources/Pictures.xcassets` | The sign-in illustration, the web app's SVG kept as a vector. |
| `Screens/` | The screen specs the emitter reads: sign in, Home, Spaces, Recent changes, People, Templates, More, Settings and the new-page form. |
| `Sources/BrindleApp/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/BrindleApp/` | The app's own code: the data's types, the clock, the document and its markup, the tree and search, the model, the router, the words, each emitted screen's model and actions, the screens written by hand and the root. |
| `App/BrindleApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/BrindleAppTests/` | The logic's tests on macOS: the seed and its offsets, the document's parts, outline and anchors, the markup both ways, the tree's moves, search, publishing, threads, undo and the home numbers. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen and held state, a walk through each flow, every screen on its side, and the review's screenshots. |
| `Package.swift` | The app's own package, which depends on `platforms/ios` and its lint by path. |
| `Brindle.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in, Home, Spaces, Recent changes, People, Templates, More, Settings and the new-page form are
one spec each. `sh platforms/ios/Examples/Brindle/emit.sh` writes the emitted views again after a
spec changes, and `pnpm emit:examples --check` fails when one differs from its spec.

A page, a space, a page's history, Search, the editor, a person, the archive and help are written by
hand. A page is drawn part by part: headings a table of contents scrolls to, prose in
RichTextContent with its comment anchors, tables and callouts, then its sources and the pages
under it; its comments open in a Drawer. A space and a history are MasterDetailPages whose detail
depends on what is picked.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Brindle
xcodebuild test -project platforms/ios/Examples/Brindle/Brindle.xcodeproj -scheme Brindle \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

- `FlowTests` walks each flow by the names the members publish: a newcomer signing in, a section
  reached from the table of contents, a comment thread started, answered and resolved, a new page
  refused then published, an edit published with a note, search, a tree page picked and opened,
  an old version restored, a page archived and put back, and the theme changed.
- `AuditTests` runs Xcode's accessibility audit on every screen, on each held load state, on the
  missing page and on the page whose first load fails. `UITests/Support.swift` lists what the
  audit reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side.
- `ReviewTests` writes every screen from top to end as pictures, and checks nothing.

`TEST_RUNNER_BRINDLE_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder; `TEST_RUNNER_BRINDLE_PAIRING` and `TEST_RUNNER_BRINDLE_MODE` set
the look the tests launch under.

## What the app adds to the members

- A page is written in a small markup in a Textarea, with a preview in Tabs, which the app turns
  into the rich-text document: RichTextInput has no SwiftUI rendering.
- A comment thread starts on a sentence the person picks in a Select, because RichTextContent
  draws no selection on iOS.
- Mode is a SegmentedControl in Settings, and density is applied with `PMDensityScope` at the
  root.
- Every data screen waits a moment on its first visit, so the loading state is seen in a run with
  no network, and "Vendor contracts" fails its first load, so the failed state and its retry can
  be seen.
