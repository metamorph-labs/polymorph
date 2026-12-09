# Understory

A research workspace as an Android application, built from the Compose members. It is the web demo
`apps/research` on a phone: sign in as a stand-in account, keep each project's sources in a
library, and work through them with Fern, an assistant that reads the sources, answers with
citations, and writes briefs, tables, charts, code and small forms that keep every version. It is
its own Gradle build, so the library build (`platforms/android`), its gate and what JitPack builds
do not see it. `settings.gradle.kts` includes the library build, so the app compiles against the
members in this checkout.

Fern is scripted. No model is called and the app reaches no network: the turn library, the
revisions and the runner that plays a turn as timed events are the web's, written in Kotlin in
`core/`. The data is `core/src/main/resources/understory/data.json.txt`, the web seed written as
JSON by `seed.mjs`, with the seeded conversations already played. Its moments are offsets in
minutes, resolved against the time at launch, so the workspace is always current. The one picture,
the forest floor on the sign-in screen, is `app/src/main/assets/art/understory.webp`, rasterised
from the web's drawing (`apps/research/src/art/understory.svg`) with Playwright's Chromium and
written as WebP with `cwebp`.

Everything a person changes is kept in `understory-state.json` in the app's files directory and read
at the next launch. A reply that was being written when the app closed is read back as stopped.
Settings has "Reset the demo data" to go back to the seed.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/understory/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/understory :core:test            # the store, Fern's script and the logic, on the JVM
./gradlew -p examples/understory :app:assembleDebug    # the debug APK
./gradlew -p examples/understory :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/understory/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.understory/.MainActivity
ANDROID_SERIAL=<device> ./gradlew -p examples/understory :app:connectedDebugAndroidTest   # on one device
```

The device tests install on every device adb lists unless `ANDROID_SERIAL` names one.

The seed is written again from the web's with `node platforms/android/examples/understory/seed.mjs`,
run from the repository's root. It loads the web's seed and playbooks through Vite, so it needs the
repository's `pnpm install`.

## Launch options

Each option is read when the activity starts without a saved state.

| Option                                   | What it does                                                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold.                                                                                                                                                                    |
| `--es fresh yes`                         | Starts from the seed, signed out, with the look back to its default.                                                                                                                                                                             |
| `--es account imani`, `rafael` or `noor` | Signs in as that account.                                                                                                                                                                                                                        |
| `--es screen <name>`                     | Opens a screen, signed in: `sign-in`, `projects`, `project`, `sources`, `project-artifacts`, `new-project`, `edit-project`, `chat`, `new-chat`, `artifact`, `source`, `add-sources`, `artifacts`, `history`, `settings`.                         |
| `--es id <id>`                           | The project, conversation, artifact or source `screen` opens, such as `cold-chain`, `council-brief`, `art-fare-options-r2` or `rider-survey`.                                                                                                     |
| `--es pairing <system/palette>`          | The pairing worn, such as `dew/verdigris` or `terminal/petrol`.                                                                                                                                                                                  |
| `--es mode light`, `dark` or `system`    | The mode.                                                                                                                                                                                                                                        |

"A life-cycle comparison of liner materials" (`lifecycle-paper`) fails the first time it opens, as
the web's does, and loads when retried.

## What is where

| Path                                                                                   | What                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`                                                                                | A Kotlin module with no Android in it: the data's types and reader, the store with its runner, Fern's turn library and revisions, the conversation tree, search, sheets, the stored state, the loads and the router, with their tests. |
| `core/…/Words.kt`                                                                      | Every word the app shows. Fern's own replies are its script's, in `Library.kt`.                                                                                                                                               |
| `Screens/*.json`                                                                       | The screen specs the emitter reads: sign-in, projects, the project form, artifacts, history and settings. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model.                 |
| `app/…/Routes.kt`                                                                      | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions.                                                                                             |
| `app/…/ProjectScreen.kt`, `ChatScreen.kt`, `ArtifactScreen.kt`, `SourceScreen.kt`      | The screens written by hand: a project's three tabs; a conversation with each reply's parts, its actions and its sheets; an artifact's versions and readings; a source and the screen that adds sources.                     |
| `app/…/FormSpec.kt`                                                                    | A form artifact drawn from the spec Fern wrote, member by member.                                                                                                                                                            |
| `app/…/UnderstoryRoot.kt`                                                              | The frame: the theme, sign-in, AppShell with the four tabs as its bar on a phone, which screen is drawn, the system Back and the notice.                                                                                     |
| `app/src/androidTest`                                                                  | The Accessibility Test Framework's checks over every screen, and the create, ask, approve, form and delete flows pressed through.                                                                                             |

## What a phone does differently

- The web draws an artifact in a pane beside the conversation. Here the pane fills a screen of its
  own, opened from the artifact's card in the reply or from the Artifacts tab, and asking for a
  change opens its own sheet.
- The library is the project's Sources tab, and a source opens on a screen of its own with the
  cited passage first and marked.
- A document or code is edited as text in a full-screen sheet, and the edit is saved as a new
  version.
- Android has no run-time screen renderer, so a form artifact is drawn by `FormSpec.kt` from the
  members its spec names. Its button hands the values over, and they can be sent to Fern.
- Voice notes are not offered, and there is no command palette or keyboard help.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
