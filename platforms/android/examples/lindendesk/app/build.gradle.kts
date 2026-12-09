// The Android application. Kotlin is the Android Gradle plugin's built-in
// support, at the version the root project's plugins block puts on the classpath.

plugins {
    id("com.android.application")
    kotlin("plugin.compose")
}

android {
    namespace = "dev.polymorph.examples.lindendesk"
    // The Compose 1.12 libraries the member module brings require API 37.
    compileSdk = 37

    defaultConfig {
        applicationId = "dev.polymorph.examples.lindendesk"
        // `java.time`, which the core module reads dates with, needs API 26.
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures { compose = true }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
        allWarningsAsErrors = true
    }
}

dependencies {
    implementation(project(":core"))
    // The included library build substitutes its modules for these, whatever the version.
    implementation("dev.polymorph:tokens")
    implementation("dev.polymorph:ui")
    implementation("androidx.activity:activity-compose:1.12.2")
    // The red rules for the app's own Kotlin, as Android Lint checks: `./gradlew lint`.
    lintChecks("dev.polymorph:lint")

    // The Compose test libraries at the release the member module brings.
    androidTestImplementation("androidx.compose.ui:ui-test-junit4:1.12.1")
    // The Accessibility Test Framework, through Compose's own checks.
    androidTestImplementation("androidx.compose.ui:ui-test-junit4-accessibility:1.12.1")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    debugImplementation("androidx.compose.ui:ui-test-manifest:1.12.1")
}
