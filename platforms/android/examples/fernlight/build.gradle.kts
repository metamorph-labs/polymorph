// The plugins are declared once here, at the versions the library build
// declares (`platforms/android/build.gradle.kts`), and applied by each module.

plugins {
    id("com.android.application") version "9.2.1" apply false
    kotlin("jvm") version "2.3.21" apply false
    kotlin("plugin.compose") version "2.3.21" apply false
}
