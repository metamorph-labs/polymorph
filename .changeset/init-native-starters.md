---
'@polymorph/cli': minor
'@polymorph/tools': minor
'@polymorph/native': patch
---

`polymorph init <dir> --platform ios` and `--platform android` write a native app from the
platform's starter, so a new app on every platform is one command. The app carries its own name
(`--name`, by default the directory's name as `MyApp`), its bundle identifier or application id
(`--id`, by default `com.example.<name>`, a placeholder no store accepts) and, on Android, its
Kotlin package (`--package`, by default the application id) in place of the starter's, in the
files and in their paths: the Xcode project, its targets, scheme and products, the library and the
types on iOS; the Gradle project, label, theme, namespace, `package` lines and source directories
on Android. Polymorph is named at the release the command line is: by URL, `from:` that release,
in `Package.swift`, and by its JitPack coordinates in `app/build.gradle.kts`, with the starter's
`includeBuild` block left out. An Android app also gets the Gradle wrapper. Each name is held to
what the platform takes, and on iOS a name whose Swift module the Mac's SDKs or Polymorph ship is
refused (`Home` would make `HomeKit`). `--platform web` is the default and writes what `init`
wrote before; the web flags are refused with a native platform, and the native ones without it.
The published tools carry both starters in one bundle, `starters.json`.

The starters now read the same in the repository and in a written app: each README's last
section describes the starter in this repository and is left out of an app, the iOS starter's
`emit.sh` runs the command line at the release `Package.swift` names, as the Android one does, and
the comments that told a person how to copy and rename the starter by hand say what `init` does.
