# Understory for iOS

A research workspace built from Polymorph's SwiftUI members: the iOS rendering of the web demo in
`apps/research`. A person keeps a project's sources in one place and works through them with Fern,
an assistant that reasons, plans, calls tools, cites passages, asks before it acts and writes
artifacts. Fern is scripted: it matches the person's words to turns written in the seed and calls
no model. It is a demonstration and is never published to a store. It makes no network call: every
value comes from `Resources/data.json`, which the app bundles, from the text files a person picks,
which are read on the phone, and from what the person does, which the app keeps in Application
Support.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Understory/Understory.xcodeproj -scheme Understory \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/understory-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/understory-build/Build/Products/Debug-iphonesimulator/Understory.app
xcrun simctl launch booted dev.polymorph.examples.understory
```

Or open `Understory.xcodeproj` in Xcode and run the `Understory` scheme. The project depends on the
package in `platforms/ios` by path, and on `platforms/ios/Lint` for the `PolymorphLint` plugin,
which checks the app's Swift on every build. Xcode asks once to trust the plugin;
`-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in as Imani, under a pairing and a mode
(`Sources/UnderstoryKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.understory \
  -understory.screen chat -understory.id council-brief -understory.pairing terminal_petrol -understory.mode dark
```

- `understory.screen` is `sign-in`, `projects`, `project`, `sources`, `project-artifacts`,
  `new-project`, `edit-project`, `chat`, `new-chat`, `artifact`, `source`, `add-sources`,
  `artifacts`, `history` or `settings`.
- `understory.id` names the project, conversation, artifact or source the screen opens; an id that
  does not exist opens the missing record.
- `understory.account` signs in as `imani`, `rafael` or `noor`.
- `understory.pairing` is a catalogue pairing as `system_palette`, and `understory.mode` is
  `system`, `light` or `dark`.
- `understory.state loading`, `empty` or `failed` holds every data screen in that state.
- `understory.fresh YES` starts from the seed, signed out, without what an earlier launch kept.

## What is where

| Path | |
| --- | --- |
| `seed.mjs` | Writes `Resources/data.json` from the web app's seed. Its moments are minutes before the moment the seed was written, which the app moves to the launch. |
| `Resources/Pictures.xcassets` | The sign-in illustration, the web app's SVG kept as a vector. |
| `Screens/` | The screen specs the emitter reads: sign in, Projects, the project form, Artifacts, History and Settings. |
| `Sources/UnderstoryKit/Screens/` | The views emitted from those specs by `emit.sh`. Never edited by hand. |
| `Sources/UnderstoryKit/Core/` | The data's types, the seed and the state file, the store that plays Fern's turns, the conversation tree, search, text and sheets, and the loads. |
| `Sources/UnderstoryKit/` | The words, the router, the app model, each emitted screen's model and actions (`Routes.swift`), the screens written by hand, the form drawn from a spec, reading picked files, the launch options and the root. |
| `App/UnderstoryApp.swift` | The app's entry. The Xcode project compiles it with `Sources/` into the app. |
| `Tests/UnderstoryKitTests/` | The logic's tests on macOS: the seed, the tree and its branches, search, sheets, Fern's turns played to the end, stopped, approved and denied, the state file, undo, the router, the launch options and the form spec. |
| `UITests/` | UI tests for the simulator: Xcode's accessibility audit over every screen and held state, a walk through each flow, every screen on its side, and the review's screenshots. |
| `Package.swift` | The app's own package, which depends on `platforms/ios` and its lint by path. |
| `Understory.xcodeproj` | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change. |

## Emitted and hand-written screens

Sign in, Projects, the project form, Artifacts, History and Settings are one spec each.
`sh platforms/ios/Examples/Understory/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

A project, a conversation, an artifact, a source and the add-sources sheet are written by hand. A
project is a DetailPage with its conversations, library and artifacts in Tabs. A conversation is a
ConversationPage whose thread draws each reply part by part: reasoning, the plan, tool calls, prose
with its citations, approvals and the artifacts it wrote. An artifact is an ArtifactPane filling a
ConversationPage, with a reading per kind and a comparison of two versions.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Understory
xcodebuild test -project platforms/ios/Examples/Understory/Understory.xcodeproj -scheme Understory \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

- `FlowTests` walks each flow by the names the members publish: a newcomer signing in and asking
  Fern for a brief, a project refused, created and kept across a launch, a project deleted and put
  back, a citation opening its paragraph, History searched and a conversation archived, an artifact
  edited by hand and compared, a form artifact's answers sent to Fern, and Settings changing the
  mode and resetting the data.
- `AuditTests` runs Xcode's accessibility audit on every screen, on each held load state, on each
  missing record and on the source whose first load fails. `UITests/Support.swift` lists what the
  audit reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side.
- `ReviewTests` writes every screen from top to end as pictures, and checks nothing.

`TEST_RUNNER_UNDERSTORY_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder; `TEST_RUNNER_UNDERSTORY_PAIRING` and `TEST_RUNNER_UNDERSTORY_MODE`
set the look the tests launch under.

## What the app adds to the members

- The web draws an artifact in a pane beside its conversation. A phone has no room beside it, so
  the pane fills a screen of its own, and asking for a change opens a sheet with the composer.
- A form artifact is drawn from Fern's `polymorph-screen/1` spec by `FormSpec.swift`, from the
  members the web's renderer allows a form, because ScreenView has no SwiftUI rendering.
- A citation is a link in the reply's Markdown to `understory://source/<id>#<paragraph>`, which
  the app follows to the source with the paragraph first.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering, and density
  is applied with `PMDensityScope` at the root.
- Every data screen waits a moment on its first visit, so the loading state is seen in a run with
  no network, and the source "A life-cycle comparison of liner materials" fails its first load, so the failed state and its
  retry can be seen.
