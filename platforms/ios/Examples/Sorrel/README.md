# Sorrel for iOS

The mail client of `apps/mail`, built from Polymorph's SwiftUI members: two addresses in one
mailbox, folders and labels, threads, a composer with undo and a later send, search, contacts,
filters, signatures and an out-of-office reply. It is a demonstration and is never published to a
store. It makes no network call: every value comes from `Resources/data.json`, which the app
bundles, and from what the person does. A few of the people in it answer what the person sends,
from lines in the same file.

## Run it

It needs Xcode with an iOS simulator runtime. From the repository root:

```sh
xcodebuild build -project platforms/ios/Examples/Sorrel/Sorrel.xcodeproj -scheme Sorrel \
  -destination 'platform=iOS Simulator,name=iPhone 17' -derivedDataPath /tmp/sorrel-build \
  -skipPackagePluginValidation CODE_SIGNING_ALLOWED=NO
xcrun simctl boot 'iPhone 17'
xcrun simctl install booted /tmp/sorrel-build/Build/Products/Debug-iphonesimulator/Sorrel.app
xcrun simctl launch booted dev.polymorph.examples.sorrel
```

Or open `Sorrel.xcodeproj` in Xcode and run the `Sorrel` scheme. The project depends on the
package in `platforms/ios` by path, so a change to a member is in the next build, and on
`platforms/ios/Lint` for the `PolymorphLint` plugin, which checks the app's Swift on every build.
Xcode asks once to trust the plugin; `-skipPackagePluginValidation` trusts it for `xcodebuild`.

A launch can open one screen directly, signed in, under a pairing and a mode
(`Sources/SorrelKit/LaunchOptions.swift`):

```sh
xcrun simctl launch booted dev.polymorph.examples.sorrel \
  -sorrel.screen thread -sorrel.pairing journal_umber -sorrel.mode dark
```

`sorrel.screen` is `mailboxes`, `inbox`, `folder` (Sent), `label`, `thread`, `failing` (the
conversation that fails to load), `missing` (a conversation that is not there), `compose`,
`reply`, `search`, `contacts`, `contact`, `newContact`, `settings`, `labels`, `replies` or
`filters`. `sorrel.pairing` is a catalogue pairing as `system_palette`. `-sorrel.state loading`,
`empty` or `failed` holds every data screen in that state. `-sorrel.persona theo` signs in as the
nearly empty mailbox. `-sorrel.fresh YES` forgets the stored mailbox, pairing and mode first, and `-sorrel.away YES`
turns the out-of-office reply on.

The mailbox is kept in `Application Support/Sorrel/mailbox.json` and read at the next launch.
Settings › Start again puts it back as seeded.

## The seed

`Resources/data.json` is written from the web app's seed by a script, so both apps hold the same
people, conversations and words:

```sh
node platforms/ios/Examples/Sorrel/seed.mjs
pnpm exec prettier --write platforms/ios/Examples/Sorrel/Resources/data.json
```

The script calls `buildSeed` in `apps/mail/src/data/seed.ts` for each stand-in account at a fixed
moment and writes every instant as minutes from that moment, and the out-of-office days as whole
days. `SeedFile.decode` resolves them against the moment of launch, so the mailbox is always as
fresh as it was written. A message's quoted text is left out of the file and rebuilt at launch,
because every seeded message after the first quotes the one before it.

## What is where

| Path                          |                                                                                                                                                                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Resources/data.json`         | The two stand-in accounts and each one's mailbox, as above.                                                                                                                                                                                                       |
| `Resources/Pictures.xcassets` | The drawings the seed attaches, from `apps/mail/src/art/`, each an SVG kept as a vector. Image draws a picture by its name through `PMImageLoader.assets()`, which the root installs.                                                                             |
| `Screens/`                    | The screen specs the emitter reads: sign in, Mailboxes, the composer, Search, Contacts, a contact, the contact form, Settings, Labels, Filters, and Signatures and replies.                                                                                       |
| `Sources/SorrelKit/Screens/`  | The views emitted from those specs by `emit.sh`. Never edited by hand.                                                                                                                                                                                            |
| `Sources/SorrelKit/`          | The app's own code: the seed's types, the clock, the mailbox's rules, the composer's rules, search, the store, the words, the router, each screen's model and actions, the screens written by hand (a folder, a thread, a record that is not there) and the root. |
| `App/SorrelApp.swift`         | The app's entry. The Xcode project compiles it with `Sources/` into the app.                                                                                                                                                                                      |
| `Tests/SorrelKitTests/`       | The logic's tests, which `swift test --package-path platforms/ios/Examples/Sorrel` runs on macOS.                                                                                                                                                                 |
| `UITests/`                    | UI tests for the simulator: Xcode's accessibility audit over every screen and load state, a walk through each flow, and every screen on its side.                                                                                                                 |
| `Package.swift`               | The library `SorrelKit` and its tests, on the package in `platforms/ios` by path.                                                                                                                                                                                 |
| `Sorrel.xcodeproj`            | The app target and the UI test target. Its groups follow the folders, so a new file needs no project change.                                                                                                                                                      |
| `seed.mjs`                    | Writes `Resources/data.json` from the web app's seed.                                                                                                                                                                                                             |

## Emitted and hand-written screens

Sign in, Mailboxes, the composer, Search, Contacts, a contact, the contact form, Settings, Labels,
Filters, and Signatures and replies are one spec each. Their words reach the emitted view in its
model, from `Words.swift`, so no screen writes words of its own.

A folder and a thread are written by hand. A folder's rows each open a ContextMenu built from the
conversation, and Select turns them into choices; a spec repeats rows but cannot wrap each one in
a menu built from its item. A thread's messages are Cards whose quote, pictures and files vary by
message. A record that is not there, a deleted conversation, label or contact, is a DetailPage
with what happened and the one way on.

`sh platforms/ios/Examples/Sorrel/emit.sh` writes the emitted views again after a spec changes,
and `pnpm emit:examples --check` fails when one differs from its spec.

## Checks

```sh
swift test --package-path platforms/ios/Examples/Sorrel
xcodebuild test -project platforms/ios/Examples/Sorrel/Sorrel.xcodeproj -scheme Sorrel \
  -destination 'platform=iOS Simulator,name=iPhone 17' -skipPackagePluginValidation \
  CODE_SIGNING_ALLOWED=NO
```

The first runs the logic's tests on macOS: the seed and its offsets, the folders, triage and its
undo, snoozing, filters, replies, sending, undo send, a later send, a correspondent's answer, the
stored mailbox across launches, signing in again, resetting, arrivals, the out-of-office reply,
contacts, searches, the router and the launch options. The second runs the UI tests on a
simulator:

- `FlowTests` walks each flow by the names the members publish.
- `AuditTests` runs Xcode's accessibility audit (`performAccessibilityAudit`) on every screen and
  on each data screen held loading, empty and failed. `UITests/Support.swift` lists what the
  audit reports that the app does not cause; anything outside the list fails.
- `LandscapeTests` opens every screen with the device on its side, and the composer with the
  keyboard up.

`TEST_RUNNER_SORREL_SHOTS=<folder>` before `xcodebuild` writes each test's screenshots and each
audit's report into that folder.

## What the app adds to the members

- The person's density choice in Settings wraps the app in a DensityScope, the exception ladder's
  second rung, because iOS has no setting for the theme's default density as the web does.
- Mode is a SegmentedControl in Settings, because ModeSwitch has no SwiftUI rendering.
- The composer's text is a Textarea whose paragraphs become the message's document, because
  RichTextInput has no SwiftUI rendering. Messages are drawn by RichTextContent.
- The composer carries the files a forward brings and lets the person remove them. It offers no
  way to attach a new file: the web's attaching is a stand-in, and a phone's would read real files.
- A pull to refresh on a folder or Mailboxes brings the next message of the seed's queue.
- Every data screen's load state comes from the store's first load and `-sorrel.state`.
