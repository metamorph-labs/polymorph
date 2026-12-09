# Brindle

A team wiki as an Android application, built from the Compose members. It is the web demo
`apps/wiki` on a phone: sign in as a stand-in account, read the pages of Marlow Transit's six
spaces, comment on them, write and publish new versions, start pages from templates, move pages in
their space's tree, search every page and follow what changed. It is its own Gradle build, so the
library build (`platforms/android`), its gate and what JitPack builds do not see it.
`settings.gradle.kts` includes the library build, so the app compiles against the members in this
checkout.

The app reaches no network. Its data is `core/src/main/resources/brindle/data.json.txt`, the web
seed written as JSON by `seed.mjs`. Its moments are offsets in minutes and its dates offsets in
days, resolved against the time at launch, so the wiki is always current. The one picture, the
pages on the sign-in screen, is `app/src/main/assets/art/pages.webp`, rasterised from the web's
drawing.

Everything a person changes is kept in `brindle-state.json` in the app's files directory and read
at the next launch. Settings has "Reset the demo data" to go back to the seed.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/brindle/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/brindle :core:test            # the store, the markup and the logic, on the JVM
./gradlew -p examples/brindle :app:assembleDebug    # the debug APK
./gradlew -p examples/brindle :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/brindle/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.brindle/.MainActivity
ANDROID_SERIAL=<device> ./gradlew -p examples/brindle :app:connectedDebugAndroidTest   # on one device
```

The device tests install on every device adb lists unless `ANDROID_SERIAL` names one.

The seed is written again from the web's with `node platforms/android/examples/brindle/seed.mjs`,
run from the repository's root.

## Launch options

Each option is read when the activity starts without a saved state.

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es fresh yes` | Starts from the seed, signed out, with the look back to its default. |
| `--es account priya`, `tomas` or `ines` | Signs in as that account. |
| `--es screen <name>` | Opens a screen, signed in: `sign-in`, `home`, `spaces`, `space`, `page`, `edit`, `new`, `history`, `search`, `changes`, `more`, `people`, `person`, `templates`, `archive`, `help`, `settings`. |
| `--es id <id>` | The space, page or person `screen` opens, such as `engineering`, `eng-incident` or `tomas`. |
| `--es query <words>` | Words typed into search. |
| `--es pairing <system/palette>` | The pairing worn, such as `press/carmine` or `terminal/petrol`. |
| `--es mode light`, `dark` or `system` | The mode. |

"Vendor contracts" (`hb-vendors`) fails the first time it opens, as the web's does, and loads when
retried.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the documents, the markup a page is edited in, the wiki store with its undo, the tree, search and activity, the stored state, the loads and the router, with their tests. |
| `core/…/Words.kt` | Every word the app shows. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, home, spaces, recent changes, people, templates, more, settings and the new-page form. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions. |
| `app/…/PageScreen.kt`, `Comments.kt`, `EditScreen.kt`, `HistoryScreen.kt`, `SpaceScreen.kt`, `SearchScreen.kt`, `MoreScreens.kt` | The screens written by hand: a page drawn part by part with its comments, menu and dialogs; the editor; the versions and their differences; a space's tree; search; the archive, a person and help. |
| `app/…/BrindleRoot.kt` | The frame: the theme, sign-in, AppShell with the five tabs as its bar on a phone, which screen is drawn, the system Back and the notice. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and the create and delete flows pressed through. |

## What a phone does differently

- A page is written as text: `# ` starts a heading, `- ` a list, `> Note:` a callout, a block
  fenced with ```` ```table ```` a table, `**` bold, `@` and a name a mention, `[1]` the first
  source. Publishing turns the text into the same document the web stores, and each open comment
  thread is anchored again to its words.
- Words cannot be selected, so a new comment picks the sentence it is about from a list.
- A citation is the `[1]` mark in the text, with the sources listed under the page.
- There is no command palette and no keyboard shortcut; the Search tab finds pages.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
