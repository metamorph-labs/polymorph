import org.jetbrains.kotlin.gradle.dsl.JvmTarget

// The product without its screens: the catalogue and the event stream built from
// the seed, the query engine and the reports it runs, the workspace's state and
// its file, the router and the words. Plain Kotlin on the JVM, so its tests need
// no Android SDK and no device.

plugins {
    kotlin("jvm")
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
        allWarningsAsErrors = true
    }
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

dependencies {
    // The JSON reader and writer: the seed and the state file are read and written
    // as trees, so no compiler plugin is needed.
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    api("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.10.2")
    testImplementation(kotlin("test"))
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")
}

tasks.test { useJUnitPlatform() }
