// The app's build: where its plugins and libraries come from, and its one module.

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
// it. An app that `polymorph init` writes has no such block, and Gradle fetches
// the release from JitPack.
includeBuild("..") {
    dependencySubstitution {
        substitute(module("com.github.metamorph-labs.polymorph:ui")).using(project(":ui"))
        substitute(module("com.github.metamorph-labs.polymorph:lint")).using(project(":lint"))
    }
}
