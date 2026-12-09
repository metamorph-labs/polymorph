# Nightjar

Parcelwise's ops console (the web app `apps/ops`) as an Android application, built from the Compose
members. The platform team watches its services, deploys, logs, incidents, alert rules, API tokens
and audit trail. It is its own Gradle build, so the library build (`platforms/android`), its gate and
what JitPack builds do not see it. `settings.gradle.kts` includes the library build, so the app
compiles against the members in this checkout.

The app reaches no network. Its data is `core/src/main/resources/nightjar/data.json.txt`, written
by `seed.mjs` from the web app's seed. Every moment in it is an offset from the moment it was
written, resolved against the first launch. Metrics and log lines are not stored: each is a function
of the service, the environment, the moment and the deploys and incidents in effect, as on the web.
What a person changes is one JSON file in the app's `filesDir`, written on each change.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later and
an Android SDK named by `sdk.dir` in `examples/nightjar/local.properties`, or by `ANDROID_HOME`.

```sh
./gradlew -p examples/nightjar :core:test            # the console, lists, forms, metrics and router, on the JVM
./gradlew -p examples/nightjar :app:assembleDebug    # the debug APK
./gradlew -p examples/nightjar :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/nightjar/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.nightjar/.MainActivity
./gradlew -p examples/nightjar :app:connectedDebugAndroidTest   # the accessibility check and the one-press test, on a device
```

Launch options, each an `--es` extra:

| Extra | Values |
| --- | --- |
| `hold` | `loading`, `empty` or `failed`: every data screen is held in that state. A failed screen's retry ends the hold. |
| `fresh` | Any value: starts from the seed, signed out, with the settings back to their defaults. |
| `account` | `imani`, `tomasz` or `leilani`: signs in as that person. |
| `screen` | Opens a screen, signed in as Imani unless `account` names someone else: `overview`, `services`, `service`, `deploys`, `deploy`, `new-deploy`, `incidents`, `incident`, `new-incident`, `more`, `logs`, `alerts`, `rule`, `new-rule`, `access`, `new-token`, `audit`, `settings`, `sign-in` |
| `id` | The record a detail screen opens: a service (`rates`), a deploy, an incident (`INC-141`) or a rule (`r-1`). |
| `env` | `production`, `staging` or `development`. |
| `pairing` | A system and its palette: `terminal/petrol` (the default), `harbor/ember`, `pop/orchid` and the other nine. |
| `mode` | `system`, `light` or `dark`. |

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the console (the state and every change, each written to the audit trail), the simulated metrics, logs and deploy steps, the lists' filters, the forms' faults, the words and the router, with their tests. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, the three lists, More, the three create forms and Settings. `pnpm emit:examples` writes each to the `*Screen.kt` file that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the console and hands the console's functions to its actions. |
| `app/…/OverviewRoute.kt`, `ServiceRoute.kt`, `DeployRoute.kt`, `IncidentRoute.kt`, `LogsRoute.kt`, `AlertsRoute.kt`, `AccessRoute.kt`, `AuditRoute.kt` | The screens written by hand: charts whose rows are computed, tabs, menus whose entries depend on the record, typed confirmations, a live log, a cursor-paged trail and a drawer. |
| `app/…/NightjarRoot.kt` | The frame: the theme, sign-in, AppShell with five tabs (a bar on a phone, a rail when wide), the banners for paused live data and an open incident, which screen is drawn, the system Back and the toast. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and a test that one press of a form's submit declares one incident. |

## Declared exceptions

- `LogsRoute.kt`: `PMBespoke` around a box of half the window's height that holds the LogView. In
  MasterDetailPage's detail pane on a phone the LogView has no height of its own, so it grows with
  its lines and opens at the oldest of them. In the box it opens at the newest line and follows the
  tail.
- `NightjarRoot.kt`: `PMDensityScope` around the frame, for the density chosen in Settings.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file must stay as `seed.mjs` wrote it.
