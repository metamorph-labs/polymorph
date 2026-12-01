# Outbound

A trip planner as an Android application, built from the Compose members. It is its own Gradle
build, so the library build (`platforms/android`), its gate and what JitPack builds do not see
it. `settings.gradle.kts` includes the library build, so the app compiles against the members in
this checkout.

The app reaches no network. Its data is `core/src/main/resources/outbound/data.json.txt`, whose
day offsets are resolved against the date at launch. The stays' pictures are bundled, one WebP
file per scene in `app/src/main/assets/pictures`, with their alt text in
`core/src/main/resources/outbound/pictures.json.txt`. `Scenes.kt` decodes them and hands them to
the `Image` members through `LocalPMImageLoader`.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/outbound/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/outbound :core:test            # the stores, on the JVM
./gradlew -p examples/outbound :app:assembleDebug    # the debug APK
./gradlew -p examples/outbound :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/outbound/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.outbound/.MainActivity
adb shell am start -n dev.polymorph.examples.outbound/.MainActivity --es hold loading   # or empty, or failed
./gradlew -p examples/outbound :app:connectedDebugAndroidTest   # the accessibility check, on a device
```

A launch with `--es hold loading`, `empty` or `failed` holds every data screen (Explore, a stay,
Trips, the itinerary, the budget) in that state. A failed screen's retry ends the hold.

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the stores (session, explore, trips, booking, assistant, loads), the router and money, with their tests. |
| `Screens/*.json` | The screen specs the emitter reads. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model, and `pnpm emit:examples --check` fails when one is stale. |
| `app/…/Routes.kt` | The app code of each emitted screen: it builds the screen's model from the stores and hands the stores' functions to its actions. |
| `app/…/ExploreScreen.kt`, `StayScreen.kt`, `ItineraryScreen.kt`, `AssistantScreen.kt` | The screens written by hand. A Carousel's slides, a lightbox opened from a picture, a detail pane that is there only once a day is picked and a turn's parts are the app's own composition. |
| `app/…/OutboundRoot.kt` | The frame: the theme, sign-in, AppShell with the four tabs as its bar on a phone, which screen is drawn, the system Back and the toast. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen. |

## What is not a member

- The map on the stay screen is a drawn placeholder inside `PMBespoke` (`MapPlaceholder.kt`).
  A map view needs a network, a key or a tile set, and the app has none of them.

Pull to refresh on Trips is ListPage's: the spec binds `onRefresh` and `refreshing`, and the
trips store sets `refreshing` around its refresh.

## The data file's name

`data.json.txt` is the product's `data.json`, byte for byte, and `pictures.json.txt` is the
picture set's `index.json`. It carries a second extension
because the repository formats every `.json` file it tracks, and the file must stay as it was
given.
