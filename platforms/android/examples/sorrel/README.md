# Sorrel

A mail client as an Android application, built from the Compose members. It is the web demo
`apps/mail` on a phone: the same people, mail, words and default pairing (`desktop/azure`). It is
its own Gradle build, so the library build (`platforms/android`), its gate and what JitPack builds
do not see it. `settings.gradle.kts` includes the library build, so the app compiles against the
members in this checkout.

The app reaches no network. Its data is `core/src/main/resources/sorrel/data.json.txt`, the web
app's seed for both mailboxes with every date written as minutes from a fixed clock, resolved
against the time at launch. The pictures attached to the mail are bundled, one WebP file per
drawing in `app/src/main/assets/pictures`, and `Pictures.kt` hands them to `Image` and `Lightbox`
through `LocalPMImageLoader`. What the person changes is kept in `mailbox.json` in the app's
files directory.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/sorrel/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/sorrel :core:test            # the mailbox rules and the store, on the JVM
./gradlew -p examples/sorrel :app:assembleDebug    # the debug APK
./gradlew -p examples/sorrel :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/sorrel/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.sorrel/.MainActivity
./gradlew -p examples/sorrel :app:connectedDebugAndroidTest   # the accessibility check, on a device
```

## Launch options

Each is an intent extra, `--es <name> <value>`, and they combine.

| Extra | Values | What it does |
| --- | --- | --- |
| `hold` | `loading`, `empty`, `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `persona` | `maya`, `theo` | Signs in to that mailbox as seeded, unless it is the one already open. |
| `screen` | a folder (`inbox`, `starred`, `snoozed`, `drafts`, `scheduled`, `sent`, `archive`, `trash`, `all`), `label:<id>`, `thread:<id>`, `compose`, `search`, `contacts`, `contact:<id>`, `contact-form`, `settings`, `labels`, `replies`, `filters` | Opens that screen. `thread` and `contact` with no id open the first one. |
| `pairing` | a catalogue pairing, `system/palette` | Wears that pairing. |
| `mode` | `system`, `light`, `dark` | Draws in that mode. |

```sh
adb shell am start -n dev.polymorph.examples.sorrel/.MainActivity \
  --es persona maya --es screen thread --es pairing plain/neutral --es mode dark
```

## What is where

| Path | What |
| --- | --- |
| `data/seed.mjs` | Writes `data.json.txt` from the web app's seed (`apps/mail/src/data/seed.ts`). Run it from the repository's root: `node platforms/android/examples/sorrel/data/seed.mjs`. |
| `core/` | A Kotlin module with no Android in it: the mail's types and reader, the mailbox rules (folders, triage, filters, snooze, search, replies), the store with its kept file, the loads and the router, with their tests. |
| `Screens/*.json` | The screen specs the emitter reads. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions. |
| `app/…/MailboxScreen.kt`, `ThreadScreen.kt` | The screens written by hand. A row's long press and its own menu, and a message built from the parts it has, are the app's own composition. |
| `app/…/Triage.kt` | The acts on conversations shared by a row, the selection and a conversation, with the snooze, label and delete-for-good sheets. |
| `app/…/SorrelRoot.kt` | The frame: the theme, sign-in, AppShell with the folders, labels, Contacts and Settings in its drawer, Search in its topbar, Compose in its dock, the out-of-office Banner, the system Back and the toast. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen. |

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
