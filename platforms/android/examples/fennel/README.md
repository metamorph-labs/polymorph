# Fennel

An invoicing tool for freelancers as an Android application, built from the Compose members. It
is the web demo `apps/landing` on a phone: a short welcome that says what Fennel does, sign up
with a six-digit code, sign in, a new password, the five setup steps, and the signed-in product:
Home, invoices, clients, sending an invoice, the plans and changing plan, and the account. Fennel
is made up. It is its own Gradle build, so the library build (`platforms/android`), its gate and
what JitPack builds do not see it. `settings.gradle.kts` includes the library build, so the app
compiles against the members in this checkout.

The app reaches no network, sends no email and asks for no card. Its data is
`core/src/main/resources/fennel/data.json.txt`, the web seed written as JSON by `seed.mjs`: Marta
Osei's account with fourteen clients and ninety invoices, the plans, the countries and the site's
words. Its moments are offsets in minutes and its days offsets in days, resolved against the
time at launch, so the account is always current. Its pictures are
`app/src/main/assets/art/*.webp`, rasterised from the web's drawings by `art.mjs`.

Everything a person changes is kept in `fennel-state.json` in the app's files directory and read
at the next launch. "Reset the demo" on the sign-in screen and in Account goes back to the seed.

## Build and run

The commands run from `platforms/android`, with its Gradle wrapper. They need a JDK 17 or later
and an Android SDK named by `sdk.dir` in `examples/fennel/local.properties`, or by
`ANDROID_HOME`.

```sh
./gradlew -p examples/fennel :core:test            # the store, the seed, the sums and the router, on the JVM
./gradlew -p examples/fennel :app:assembleDebug    # the debug APK
./gradlew -p examples/fennel :app:lintDebug        # Android Lint with the red rules (`lintChecks`)
adb install -r examples/fennel/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.polymorph.examples.fennel/.MainActivity
ANDROID_SERIAL=<device> ./gradlew -p examples/fennel :app:connectedDebugAndroidTest   # on one device
```

The device tests install on every device adb lists unless `ANDROID_SERIAL` names one.

The seed is written again from the web's with `node platforms/android/examples/fennel/seed.mjs`,
and the pictures with `node platforms/android/examples/fennel/art.mjs`, both run from the
repository's root after `pnpm install`. `art.mjs` needs `cwebp` on the path.

## Signing in

- "Sign in as Marta" on the sign-in screen, or `marta@osei.studio` with the password the seed
  names (`demo.password` in the data file).
- "Continue with Google" opens a sheet that says nobody is contacted, and signs in as Robin Vale,
  a new account whose setup is not done.
- A new account's code is shown on the screen, because no email is sent.

## Launch options

Each option is read when the activity starts without a saved state.

| Option | What it does |
| --- | --- |
| `--es hold loading`, `empty` or `failed` | Holds every data screen in that state. A failed screen's retry ends the hold. |
| `--es fresh yes` | Starts from the seed, signed out, with the look back to its default. |
| `--es account marta` or `robin` | Signs in as Marta Osei, or as Robin Vale, whose setup is not done. |
| `--es screen <name>` | Opens a screen. Signed out: `welcome`, `sign-up`, `verify`, `sign-in`, `reset`. `setup` (as Robin unless an account is named). Signed in (as Marta unless an account is named): `home`, `invoices`, `invoice`, `new-invoice`, `edit-invoice`, `clients`, `client`, `new-client`, `account`, `plan`, `checkout`, `password`. |
| `--es id <id>` | The invoice or client `screen` opens, such as `inv-2026-048` or `cl-quince`. |
| `--es pairing <system/palette>` | The pairing worn, such as `journal/umber` or `terminal/petrol`. |
| `--es mode light`, `dark` or `system` | The mode. |

## What is where

| Path | What |
| --- | --- |
| `core/` | A Kotlin module with no Android in it: the data's types and reader, the store with every change an account takes, the sums (totals, states, income by month, the allowance, prices), the stored state, the loads and the router, with their tests. |
| `core/…/Words.kt` | Every word the app shows. |
| `Screens/*.json` | The screen specs the emitter reads: sign-in, invoices, clients and account. `pnpm emit:examples` writes each to the file under `app/src/main/kotlin/…` that declares its model. |
| `app/…/Routes.kt`, `Rows.kt` | The app code of each emitted screen: it builds the screen's model from the store and hands the store's functions to its actions; the rows and words the specs name. |
| `app/…/WelcomeScreen.kt`, `EntryScreens.kt`, `SetupScreen.kt`, `HomeScreen.kt`, `InvoiceScreen.kt`, `ClientScreen.kt`, `PlanScreens.kt` | The screens written by hand: the welcome; sign-up, the code and the reset; setup and the checkout; Home with its tour; an invoice and the invoice editor; a client; the plan and the password. |
| `app/…/FennelRoot.kt` | The frame: the theme, the account steps, setup, AppShell with the four tabs as its bar on a phone, which screen is drawn, the system Back and the notice. |
| `app/src/androidTest` | The Accessibility Test Framework's checks over every screen, and sign-up, saving a draft, marking paid and deleting a draft pressed through. |

## What a phone does differently

- The public site is one welcome screen; the help centre, changelog, customer stories and contact
  form are left to the web.
- The invoice and client lists are lists, fifteen to a page, with no bulk selection: a phone acts
  on one invoice from its screen.
- The tour is five sheets over Home, pointing at no part of the screen.
- There are no keyboard shortcuts.

## The data file's name

`data.json.txt` carries a second extension because the repository formats every `.json` file it
tracks, and the file is written by `seed.mjs`, not by hand.
