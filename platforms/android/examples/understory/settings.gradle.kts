// Understory, the research workspace: an Android application built from the Polymorph
// members. It is a Gradle build of its own that includes the library build two
// directories up, so the members compile from source and a change to one is
// used at once. The library build does not include this one, so its own tasks,
// the Android gate and JitPack's build never configure the application.
//
// Build it with the library's wrapper, from `platforms/android`:
// `./gradlew -p examples/understory :app:assembleDebug`.

pluginManagement {
    repositories {
        gradlePluginPortal()
        google()
        mavenCentral()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "understory"

// `dev.polymorph:tokens` and `dev.polymorph:ui` resolve to this build's modules.
includeBuild("../..")

// The product's data, stores and logic, as plain Kotlin on the JVM.
include(":core")
// The Android application: the screens, the routes and the navigation.
include(":app")
