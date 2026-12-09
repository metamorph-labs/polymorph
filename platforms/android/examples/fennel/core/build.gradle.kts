import org.jetbrains.kotlin.gradle.dsl.JvmTarget

// The product without its screens: the bundled account and content, the instants
// resolved at launch, the invoices' arithmetic, the plans, the password checks,
// the store with its stored state, the loads and the router. Plain Kotlin on the
// JVM, so its tests need no Android SDK and no device.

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
    // The JSON reader: `data.json` is read as a tree, so no compiler plugin is needed.
    api("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    api("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.10.2")
    testImplementation(kotlin("test"))
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")
}

tasks.test { useJUnitPlatform() }
