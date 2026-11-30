// A minimal Android app built from the Polymorph members, to copy and rename
// (README.md lists what a copy changes).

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
        // Polymorph's releases, built from the repository's tags.
        maven("https://jitpack.io")
    }
}

rootProject.name = "starter"
include(":app")

// Where Polymorph comes from. The app depends on the published modules
// (app/build.gradle.kts). In this repository the library build one directory up
// stands in for them, so the starter always builds against the members beside
// it. A copy deletes this block, and Gradle fetches the release from JitPack.
includeBuild("..") {
    dependencySubstitution {
        substitute(module("com.github.metamorph-labs.polymorph:ui")).using(project(":ui"))
        substitute(module("com.github.metamorph-labs.polymorph:lint")).using(project(":lint"))
    }
}
