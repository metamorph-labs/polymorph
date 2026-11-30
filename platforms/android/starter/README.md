# Starter

The smallest Android application built from the Polymorph members, to copy and rename. It has one
activity drawn edge to edge, the theme provided once at its root, AppShell as its frame with two
destinations (a list page and a settings page with the theme and the mode), the system Back, one
screen emitted from a spec, a unit test, a test that launches each destination, and the red rules
in Android Lint. It reaches no network.

## Build and run

In this repository the commands run from `platforms/android`, with the library build's Gradle
wrapper. They need a JDK 17 or later and an Android SDK with the API 37 platform, named by
`ANDROID_HOME` or by `sdk.dir` in `starter/local.properties`.

```sh
./gradlew -p starter :app:assembleDebug           # the debug APK
./gradlew -p starter :app:testDebugUnitTest       # the store's test and the launch test, on the JVM
./gradlew -p starter :app:lintDebug               # Android Lint with the red rules
adb install -r starter/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.starter/.MainActivity
```

A debug build reads three extras at launch, so a script or a test reaches any page:

| Extra | Values | What it does |
| --- | --- | --- |
| `screen` | `home`, `settings` | opens that destination |
| `pairing` | a catalogue pairing, `system/palette` | draws the app in it |
| `state` | `loading`, `empty`, `failed` | holds every page in that load state; a failed page's retry ends it |

```sh
adb shell am start -n dev.polymorph.starter/.MainActivity --es screen settings --es pairing terminal/petrol --es state loading
```

## What is where

| Path | What |
| --- | --- |
| `settings.gradle.kts` | The repositories, and where Polymorph comes from: the published release, or in this repository the library build one directory up. |
| `app/build.gradle.kts` | The application, and its Polymorph dependencies at one release (`val polymorph`). |
| `app/…/MainActivity.kt` | The activity: edge to edge, the debug extras, and the system bars' icons in the mode the app is drawn in. |
| `app/…/App.kt` | The root: the theme, AppShell with its two destinations, the system Back, and the first page's rows. |
| `app/…/Store.kt` | The app's state: the destination, the pairing and mode, and the held load state. |
| `app/…/SettingsPage.kt` | The settings page, written by hand. |
| `Screens/home.json`, `app/…/HomeScreen.kt` | The list page's spec, and the screen `emit.sh` writes from it. |
| `app/src/test/…` | `StoreTest`, on the JVM, and `LaunchTest`, which launches the activity at each destination under Robolectric. |

## Making it yours

A copy outside this repository changes these:

- **Where Polymorph comes from.** Delete the `includeBuild` block at the end of
  `settings.gradle.kts`. Gradle then fetches the release that `val polymorph` in
  `app/build.gradle.kts` names from JitPack.
- **The Gradle wrapper.** Copy `gradlew`, `gradlew.bat` and `gradle/` from `platforms/android`
  beside `settings.gradle.kts`, and run `./gradlew` from the copy's root.
- **The names.** The app's name (`rootProject.name` in `settings.gradle.kts`, `android:label` in
  the manifest and the window theme's name, `Starter`), the application id and namespace
  (`dev.polymorph.starter` in `app/build.gradle.kts`, and in the launch commands above), and the
  Kotlin package (`dev.polymorph.starter`: the directories under `app/src/*/kotlin`, each file's
  `package` line, and the emitted screen's path in `emit.sh`).
- **The launcher icon**, `app/src/main/res/drawable/ic_launcher.xml`, a placeholder.

`emit.sh` writes `HomeScreen.kt` from its spec with the Polymorph command line at the same release.
In this repository `pnpm emit:examples` writes it, and `pnpm emit:examples --check` fails when it
is stale.
