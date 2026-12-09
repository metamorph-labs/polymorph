# Plumbline

Plumbline, Corvane's sales dashboard, is an Android application built from the Compose members. It
holds the overview, the pipeline as a board and as a list, one deal, the forecast, the accounts and
one account, the team, search and settings. It is the web's `apps/sales` on a phone. It is its own
Gradle build, so the library build (`platforms/android`), its gate and what JitPack builds do not
see it. `settings.gradle.kts` includes the library build, so the app compiles against the members
in this checkout.

The app reaches no network and has no real account. Its people, accounts, contacts, deals and
activity come from `core/src/main/resources/plumbline/seed.json.txt`, which the web's own seed
writes, with every day kept as an offset from the day the seed was written. The app adds the day it
first runs, so the data is always current. What a person changes is kept in `plumbline-state.json`
in the app's files, so it survives a relaunch. Settings resets it.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later and
an Android SDK named by `sdk.dir` in `examples/plumbline/local.properties`, or by `ANDROID_HOME`.

```sh
./gradlew -p examples/plumbline :core:test            # the figures, the reducer, the queries and the store, on the JVM
./gradlew -p examples/plumbline :app:assembleDebug    # the debug APK
./gradlew -p examples/plumbline :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/plumbline/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.plumbline/.MainActivity
./gradlew -p examples/plumbline :app:connectedDebugAndroidTest   # the accessibility check and sign-in, on a device
```

A launch takes these options, read once before the data is read:

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es account mara`, `tobias` or `priya` | Signs in as that person. |
| `--es open <place>` | Opens `overview`, `pipeline`, `forecast`, `accounts`, `team`, `settings`, `search`, `new`, `deal:<id>` or `account:<id>`. |
| `--es pairing <system/palette>` | Wears that pairing, such as `harbor/ember`. |
| `--es mode light`, `dark` or `system` | Draws in that mode. |
| `--ez reset true` | Starts again from the seeded data. |

Deal `d-1002` fails to load its activity the first time it opens in a session, so the failure and
its Try again can be seen.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the records, the periods, the figures (`Metrics`), the list queries, the state and its reducer, the state file, the store (`PlumblineStore`), the router, the loads, the formats and every word the app shows (`Words`), with their tests. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, accounts, settings and search. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/*Route.kt` | The app code of each emitted screen: it builds the screen's model from the state and hands the store's actions to its actions. `AccountsRoute.kt` also holds the account page, written by hand. |
| `app/…/OverviewScreen.kt`, `PipelineScreen.kt`, `DealScreen.kt`, `ForecastScreen.kt`, `TeamScreen.kt` | The screens written by hand. Their panels and actions follow the period, the deal's stage and the layout chosen, which a spec does not choose. |
| `app/…/DealOverlays.kt` | The deal form, the win and loss dialogs and the delete confirmation, opened from any screen. |
| `app/…/Root.kt` | The frame: the theme, sign-in, AppShell with five tabs, Search, New deal and the account menu at the top, the screens stacked over a tab, the system Back and the toast with its Undo. |
| `app/…/ClimbPicture.kt` | The sign-in picture, drawn in the theme's colours. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and signing in with the button. |
| `tools/seed.mjs` | Writes `seed.json.txt` from the web app (`node platforms/android/examples/plumbline/tools/seed.mjs`, from the repository's root). |

## The data file's name

`seed.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and this one is written by `tools/seed.mjs` and kept as it writes it.
