# Tidemark

Tidemark, the analytics workspace, is an Android application built from the Compose members. It
holds the overview, the saved reports, the seven kinds of report, accounts, segments, annotations,
search and settings. It is the web's `apps/analytics` on a phone. It is its own Gradle build, so
the library build (`platforms/android`), its gate and what JitPack builds do not see it.
`settings.gradle.kts` includes the library build, so the app compiles against the members in this
checkout.

The app reaches no network and has no real account. Its event stream, two years of an invented
company's accounts and events, is generated on the phone by a port of the web's generator
(`Events.kt`), anchored on the day the app first runs. `StreamTest` holds the port to the web's
own stream and to eight of its reports' tables. The saved reports, folders, segments, pins and
annotations come from `core/src/main/resources/tidemark/seed.json.txt`. What a person changes is
kept in `tidemark-state.json` in the app's files, so it survives a relaunch. Settings resets it.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/tidemark/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/tidemark :core:test            # the engine, the stream, the state and the store, on the JVM
./gradlew -p examples/tidemark :app:assembleDebug    # the debug APK
./gradlew -p examples/tidemark :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/tidemark/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.tidemark/.MainActivity
./gradlew -p examples/tidemark :app:connectedDebugAndroidTest   # the accessibility check and sign-in, on a device
```

A launch takes these options, read once before the workspace is built:

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es account noor`, `tobias` or `amara` | Signs in as that person. |
| `--es open <place>` | Opens `overview`, `reports`, `accounts`, `segments`, `annotations`, `settings`, `search`, `report:<id>`, `account:<id>`, `segment:<id>`, `segment:new` or `new:<kind>`. |
| `--es pairing <system/palette>` | Wears that pairing, such as `harbor/ember`. |
| `--es mode light`, `dark` or `system` | Draws in that mode. |
| `--ez reset true` | Starts again from the seeded workspace. |

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the stream generator, the query engine for each kind of report, segment rules, formats, the state and its reducer, the state file, the store (`TidemarkStore`), the router, the loads and every word the app shows (`Words`, `AppWords`), with their tests. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, reports, accounts, segments, annotations, settings and search. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/*Route.kt` | The app code of each emitted screen: it builds the screen's model from the state and hands the store's actions to its actions. `AccountsRoute.kt` and `SegmentsRoute.kt` also hold the account page and the segment form, written by hand. |
| `app/…/OverviewScreen.kt`, `ReportScreen.kt`, `ReportControls.kt`, `Charts.kt` | The screens written by hand. A pin and a report draw a different chart member for each kind of report, and the controls differ by kind, which a spec does not choose. |
| `app/…/Dialogs.kt` | The report details and annotation dialogs, shared by the library, the report and the annotations. |
| `app/…/Root.kt` | The frame: the theme, sign-in, AppShell with five tabs, Search and the account menu at the top, the screens stacked over a tab, the system Back and the toast with its Undo. |
| `app/…/TidePicture.kt` | The sign-in picture, drawn in the theme's colours. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and signing in with the button. |
| `tools/seed.mjs` | Writes `seed.json.txt` and the test's `web-stream.json.txt` from the web app (`node platforms/android/examples/tidemark/tools/seed.mjs`, from the repository's root). |

## The data files' names

`seed.json.txt` and `web-stream.json.txt` carry a second extension because the repository formats
every `.json` file it tracks, and these are written by `tools/seed.mjs` and kept as it writes them.
