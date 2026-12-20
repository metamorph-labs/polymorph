# Fernlight

A media studio as an Android application, built from the Compose members. It is the web demo
`apps/fernlight` on a phone: sign in as a stand-in account of Saltmarsh Collective, keep the studio's
picture library in albums, add pictures from the phone, crop and turn them into new versions, and
make the weekly audio show "Tideline Postcards": its chapters, show notes, transcript, recorded
takes and release. It is its own Gradle build, so the library build (`platforms/android`), its
gate and what JitPack builds do not see it. `settings.gradle.kts` includes the library build, so
the app compiles against the members in this checkout.

The app reaches no network. Its data is `core/src/main/resources/fernlight/data.json.txt`, the web
seed written as JSON by `seed.mjs`. Its moments are offsets in minutes and its dates offsets in
days, resolved against the time at launch, so the studio is always current. Its pictures are
`app/src/main/assets/art/*.webp`, rasterised from the web's drawings by `art.mjs`. Its sound is
synthesised on the phone from the same seeds the web uses, as 16 kHz mono WAV.

Everything a person changes is kept in `fernlight-state.json` in the app's files directory and
read at the next launch. Pictures a person adds and edits they save are kept in `added/` beside
it. Settings has "Reset the demo data" to go back to the seed.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/fernlight/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/fernlight :core:test            # the store, the markup, the sound and the logic, on the JVM
./gradlew -p examples/fernlight :app:assembleDebug    # the debug APK
./gradlew -p examples/fernlight :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/fernlight/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.fernlight/.MainActivity
ANDROID_SERIAL=<device> ./gradlew -p examples/fernlight :app:connectedDebugAndroidTest   # on one device
```

The device tests install on every device adb lists unless `ANDROID_SERIAL` names one.

The seed is written again from the web's with `node platforms/android/examples/fernlight/seed.mjs`,
and the pictures with `node platforms/android/examples/fernlight/art.mjs`, both run from the
repository's root after `pnpm install`. `art.mjs` needs `cwebp` on the path.

## Launch options

Each option is read when the activity starts without a saved state.

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es fresh yes` | Starts from the seed, signed out, with the look back to its default. |
| `--es account mara`, `jun`, `tessa`, `dev` or `wren` | Signs in as that account. |
| `--es screen <name>` | Opens a screen, signed in (as Mara unless an account is named): `sign-in`, `home`, `library`, `add`, `photo`, `edit`, `albums`, `album`, `episodes`, `new-episode`, `episode`, `settings`. |
| `--es id <id>` | The picture, album or episode `screen` opens, such as `night-tarn`, `tideline` or `kelp-forest`. |
| `--es tab <part>` | The part of an episode that opens: `chapters`, `notes`, `transcript`, `takes` or `release`. |
| `--es query <words>` | Words typed into the library's search. |
| `--es pairing <system/palette>` | The pairing worn, such as `journal/umber` or `terminal/petrol`. |
| `--es mode light`, `dark` or `system` | The mode. |

"Harbour crane, dusk" (`harbour-crane`) names a file that is not there, so its picture fails
everywhere and its page says so. "Fog signal" (`fog-signal`) fails to load its sound the first
time a launch, and loads when retried.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the studio store with its undo, the library's query, the episodes' release and chapters, the show notes' markup, the sound synthesis and trimming, the stored state, the loads and the router, with their tests. |
| `core/…/Words.kt` | Every word the app shows. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, albums, episodes, the new-episode form and settings. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions. |
| `app/…/HomeScreen.kt`, `LibraryScreen.kt`, `PictureActs.kt`, `AddScreen.kt`, `PhotoScreen.kt`, `EditScreen.kt`, `AlbumScreen.kt`, `EpisodeScreen.kt`, `EpisodeParts.kt` | The screens written by hand: the dashboard; the library with its card menu, selection and dialogs; adding pictures; a picture with its versions; the editor; an album; an episode with its chapters, notes, transcript, takes and release. |
| `app/…/Platform.kt` | What the members ask the app for: the image loader and encoder, the file picker, the audio engine that plays the synthesised sound, and the recorder. |
| `app/…/FernlightRoot.kt` | The frame: the theme, sign-in, AppShell with the five tabs as its bar on a phone, which screen is drawn, the system Back and the notice. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and the create, delete and star flows pressed through. |

## What a phone does differently

- The library is one card to a row: Grid draws one column on a phone's width.
- Show notes are written as text: a blank line between paragraphs, `## ` a heading, `- ` a list
  item, `**` bold, `[words](/path)` a link. Saving turns the text into the same document the web
  stores.
- A take is recorded with the phone's microphone, which is asked for on the first press of record.
- There is no command palette and no keyboard shortcut; the library's search finds pictures.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
