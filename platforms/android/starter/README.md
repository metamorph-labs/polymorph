# Starter

The smallest Android application built from the Polymorph members. It has one activity drawn edge
to edge, the theme provided once at its root, AppShell as its frame with two destinations (a list
page and a settings page with the theme and the mode), the system Back, one screen emitted from a
spec, a unit test, a test that launches each destination, and the red rules in Android Lint. It
reaches no network.

## Build and run

Open the directory in Android Studio, or run the Gradle wrapper in it. Either needs a JDK 17 or
later and an Android SDK with the API 37 platform, named by `ANDROID_HOME` or by `sdk.dir` in
`local.properties`.

```sh
./gradlew :app:assembleDebug           # the debug APK
./gradlew :app:testDebugUnitTest       # the store's test and the launch test, on the JVM
./gradlew :app:lintDebug               # Android Lint with the red rules
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.starter/.MainActivity
```

The first build fetches Polymorph from JitPack, which builds a release the first time any app asks
for it and takes some minutes to do so.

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
| `settings.gradle.kts` | The repositories, JitPack among them, and the app's one module. |
| `app/build.gradle.kts` | The application, and its Polymorph dependencies at one release (`val polymorph`). |
| `app/…/MainActivity.kt` | The activity: edge to edge, the debug extras, and the system bars' icons in the mode the app is drawn in. |
| `app/…/App.kt` | The root: the theme, AppShell with its two destinations, the system Back, and the first page's rows. |
| `app/…/Store.kt` | The app's state: the destination, the pairing and mode, and the held load state. |
| `app/…/SettingsPage.kt` | The settings page, written by hand. |
| `Screens/home.json`, `app/…/HomeScreen.kt` | The list page's spec, and the screen `emit.sh` writes from it. |
| `app/src/test/…` | `StoreTest`, on the JVM, and `LaunchTest`, which launches the activity at each destination under Robolectric. |
| `app/src/main/res/drawable/ic_launcher.xml` | The launcher icon, a placeholder. |

`emit.sh` writes `HomeScreen.kt` from its spec with the Polymorph command line at the release
`app/build.gradle.kts` names. The screen is never edited by hand: change its spec and run
`emit.sh` again.

## In this repository

This directory is the template `polymorph init <dir> --platform android` writes an app from. It
has no Gradle wrapper of its own: the commands above run from `platforms/android` with that
build's wrapper, as `./gradlew -p starter :app:assembleDebug`, and `sdk.dir` can go in
`starter/local.properties`. The `includeBuild` block at the end of `settings.gradle.kts`
substitutes the library build one directory up for the published modules, so the starter always
builds against the members beside it. `pnpm emit:examples` writes `HomeScreen.kt`, and
`pnpm emit:examples --check` fails when it is stale.

An app that `init` writes has no `includeBuild` block, carries the wrapper of `platforms/android`,
names the release of the command line that wrote it, and carries its own name, application id and
Kotlin package in place of `Starter` and `dev.polymorph.starter`
([docs/native.md](../../../docs/native.md#a-starter-app-on-android)).
