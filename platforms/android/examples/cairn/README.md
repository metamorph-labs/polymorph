# Cairn

An issue tracker as an Android application, built from the Compose members. It is the web demo
`apps/tracker` on a phone: sign in as a stand-in account, see your work, find, file, change and
discuss issues, read the inbox, and follow the projects, the board and the cycles. It is its own
Gradle build, so the library build (`platforms/android`), its gate and what JitPack builds do not
see it. `settings.gradle.kts` includes the library build, so the app compiles against the members
in this checkout.

The app reaches no network. Its data is `core/src/main/resources/cairn/data.json.txt`, the web
seed written as JSON by `seed.mjs`. Its days are offsets in days and its moments offsets in
minutes from midnight, both resolved against the date at launch, so the workspace is always
current. The one picture, the cairn on the sign-in screen, is `app/src/main/assets/art/cairn.webp`,
rasterised from the web's drawing.

Everything a person changes is kept in `cairn-state.json` in the app's files directory and read at
the next launch. Settings has "Reset the demo data" to go back to the seed.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/cairn/local.properties`, or by `ANDROID_HOME`.

```sh
./gradlew -p examples/cairn :core:test            # the stores, on the JVM
./gradlew -p examples/cairn :app:assembleDebug    # the debug APK
./gradlew -p examples/cairn :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/cairn/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.cairn/.MainActivity
./gradlew -p examples/cairn :app:connectedDebugAndroidTest   # the accessibility check, on a device
```

The seed is written again from the web's with `TZ=UTC node platforms/android/examples/cairn/seed.mjs`,
run from the repository's root.

## Launch options

Each option is read when the activity starts without a saved state.

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es fresh yes` | Starts from the seed, signed out, with the preferences back to their defaults. |
| `--es account ines`, `tomasz` or `mireille` | Signs in as that account. |
| `--es screen <name>` | Opens a screen, signed in: `sign-in`, `my-work`, `issues`, `issue`, `new`, `inbox`, `projects`, `project`, `board`, `more`, `cycles`, `team`, `settings`. |
| `--es id <key>` | The issue or project `screen` opens, such as `MOB-123` or `mobile`. |
| `--es pairing <system/palette>` | The pairing worn, such as `press/carmine` or `terminal/petrol`. |
| `--es mode light`, `dark` or `system` | The mode. |

`API-249` fails the first time it opens, as the web's does, and loads when retried.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the tracker store, the filters and numbers, rich text as editable text, the stored state, the loads and the router, with their tests. |
| `core/…/Words.kt` | Every word the app shows. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, my work, projects, a project, more, settings, the new-issue form and the writing form. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions. |
| `app/…/IssuesScreen.kt`, `IssueScreen.kt`, `InboxScreen.kt`, `BoardScreen.kt`, `CyclesScreen.kt`, `TeamScreen.kt` | The screens written by hand: their filters, selections, menus, dialogs and panes read the store in ways a spec does not describe. |
| `app/…/IssueActions.kt` | The menu of changes to one issue or several, and the delete and labels dialogs, shared by the screens that change issues. |
| `app/…/CairnRoot.kt` | The frame: the theme, sign-in, AppShell with the five tabs as its bar on a phone, which screen is drawn, the system Back and the notice. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen. |

## What a phone does differently

- A description or a comment is written as text: `# ` starts a heading, `- ` a list, `**` marks
  bold and backticks code. `@` and a first name mentions a teammate, who is notified, and an
  issue's key links it. Saving turns the text into the same document the web stores.
- The board is a section for each status down the page. A card moves from the menu that pressing
  and holding it opens.
- There is no command palette and no keyboard shortcut.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
