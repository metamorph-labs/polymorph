# Linden Desk

The front desk of three invented clinics as an Android application, built from the Compose
members: the day at a glance, the calendar, booking, patients and their records, the waiting
list, the rota, the clinics and insights. It is the web's `apps/scheduler` on a phone. It is its
own Gradle build, so the library build (`platforms/android`), its gate and what JitPack builds do
not see it. `settings.gradle.kts` includes the library build, so the app compiles against the
members in this checkout.

The app reaches no network and has no real account. Its world is built at the first launch from
`core/src/main/resources/lindendesk/seed.json.txt` by a port of the web's seeded generator
(`Seed.kt`), so the patients, the rota and two months of visits fall on the right weekdays for
the day the app is first opened. `SeedTest` holds the port to the web's own world, record for
record. What the person changes is kept in `lindendesk-state.json` in the app's files, as a
difference from that world, so it survives a relaunch; Settings resets it.

The sign-in picture is the web's `desk.svg`, drawn to a WebP file in
`app/src/main/assets/pictures/desk.webp`, because the image loader decodes bitmaps.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/lindendesk/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/lindendesk :core:test            # the diary's rules, the state and the seed, on the JVM
./gradlew -p examples/lindendesk :app:assembleDebug    # the debug APK
./gradlew -p examples/lindendesk :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/lindendesk/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.lindendesk/.MainActivity
./gradlew -p examples/lindendesk :app:connectedDebugAndroidTest   # the accessibility check, on a device
```

A launch takes these options, read once before the world is built:

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es account priya`, `tomas` or `helen` | Signs in as the front desk, a practitioner or the practice manager. |
| `--es open <page>` | Opens `today`, `calendar`, `patients`, `waiting`, `rota`, `clinics`, `insights`, `settings`, `more`, `book`, `intake` or `patient:<id>`. |
| `--es pairing <system/palette>` | Wears that pairing, such as `harbor/ember`. |
| `--es mode light`, `dark` or `system` | Draws in that mode. |
| `--ez toured true` | Skips the tour. |
| `--ez reset true` | Starts again from the seeded world. |

The clinics keep London time, so the day and the minute Today shows are London's, whatever the
phone's own time zone.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types, the seed, the diary's rules (`Schedule`), the rota, insights, intake, booking, the state and its reducer, the state file, the store (`Desk`), the router, the loads and every word the app shows (`Words`), with their tests. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, the lock, booking, patients, intake, insights, More and Settings. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/*Route.kt`, `AuthRoutes.kt`, `SettingsRoutes.kt` | The app code of each emitted screen: it builds the screen's model from the state and hands the store's actions to its actions. |
| `app/…/TodayScreen.kt`, `VisitSheet.kt`, `CalendarScreen.kt`, `PatientRecord.kt`, `WaitingList.kt`, `RotaScreen.kt`, `ClinicsScreen.kt` | The screens written by hand. Each visit's row carries its own status and late time, each gap its own Book button, each tab of a record its own shape of list and each shift or room its own dialog, which a spec computes none of. |
| `app/…/Root.kt` | The frame: the theme, sign-in and the lock, AppShell with the role's tabs as its bar on a phone, Book and the account menu at the top, the visit sheet, the tour, the system Back and the toast with its Undo. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen. |
| `tools/seed.mjs` | Writes `seed.json.txt` and the test's `web-world.json.txt` from the web app's seed (`node platforms/android/examples/lindendesk/tools/seed.mjs`, from the repository's root). |

## The data files' names

`seed.json.txt` and `web-world.json.txt` carry a second extension because the repository formats
every `.json` file it tracks, and these are written by `tools/seed.mjs` and kept as it writes
them.
