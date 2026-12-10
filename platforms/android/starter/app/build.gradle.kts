// The application. Kotlin is the Android Gradle plugin's built-in support.

plugins {
    id("com.android.application")
    kotlin("plugin.compose")
}

android {
    namespace = "dev.polymorph.starter"
    // The Compose libraries the members bring require API 37.
    compileSdk = 37

    defaultConfig {
        applicationId = "dev.polymorph.starter"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures { compose = true }

    // The launch test runs the app under Robolectric, which reads the manifest and resources.
    testOptions.unitTests.isIncludeAndroidResources = true
}

tasks.withType<Test>().configureEach {
    // Robolectric's Android reaches into the JDK's file descriptors and shared secrets, which the
    // JDK's modules close to other code from Java 17 on.
    jvmArgs(
        "--add-exports=java.base/jdk.internal.access=ALL-UNNAMED",
        "--add-opens=java.base/java.io=ALL-UNNAMED",
        "--add-opens=java.base/java.lang=ALL-UNNAMED",
    )
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
        allWarningsAsErrors = true
    }
}

dependencies {
    // Polymorph: the members, and the red rules Android Lint runs on the app's own code.
    val polymorph = "v1.0.23"
    implementation("com.github.metamorph-labs.polymorph:ui:$polymorph")
    lintChecks("com.github.metamorph-labs.polymorph:lint:$polymorph")

    implementation("androidx.activity:activity-compose:1.12.2")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.17")
    testImplementation("androidx.compose.ui:ui-test-junit4:1.12.1")
}
