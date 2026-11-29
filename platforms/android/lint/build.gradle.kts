import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion

// The red rules for Compose application code, as Android Lint checks. An app
// turns them on with one line in its module's dependencies,
// `lintChecks("dev.polymorph:lint")` with this build included, or the JitPack
// coordinates (`docs/native.md`, "The red rules on Android"). Android Studio
// then runs them in the editor as it runs its own, and `./gradlew lint` runs
// them in a build.
//
// The checks compile against the Lint API the Android Gradle plugin of this
// build runs (its version is the plugin's plus 23.0.0), and Lint supplies that
// API and the Kotlin standard library when it loads the jar, so neither is
// packaged. The jar names its registry in its manifest, where Lint looks.

plugins {
    kotlin("jvm")
    `maven-publish`
}

group = "dev.polymorph"
version = "1.0.19"

// JitPack builds the library from a tag or a commit of this repository (`jitpack.yml` at its
// root) and serves each module as `com.github.metamorph-labs.polymorph:<module>:<tag or commit>`.
// It sets these variables while it builds; every other build keeps `dev.polymorph` and the
// release's version, which `pnpm native:version` writes above.
if (System.getenv("JITPACK") == "true") {
    group = "${System.getenv("GROUP")}.${System.getenv("ARTIFACT")}"
    version = System.getenv("VERSION")
}

val lintVersion = "32.2.1"

java {
    // 17 is the bytecode level current Android builds, and Lint, accept.
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
        // Lint loads the checks with the Kotlin standard library it ships, which may be older
        // than this build's compiler.
        apiVersion = KotlinVersion.KOTLIN_2_0
        languageVersion = KotlinVersion.KOTLIN_2_0
    }
    // `src/main/kotlin` holds the checks; `src/generated/kotlin` holds the icon roles
    // `pnpm native:lint` writes from `design/icons.json`.
    sourceSets.named("main") {
        kotlin.srcDir("src/generated/kotlin")
    }
}

dependencies {
    compileOnly("com.android.tools.lint:lint-api:$lintVersion")
    testImplementation("com.android.tools.lint:lint-api:$lintVersion")
    testImplementation("com.android.tools.lint:lint-tests:$lintVersion")
    testImplementation("junit:junit:4.13.2")
}

tasks.jar {
    manifest {
        attributes("Lint-Registry-v2" to "dev.polymorph.lint.PolymorphIssueRegistry")
    }
}

tasks.test {
    // The examples test reads the example apps' sources from the build's root.
    systemProperty("polymorph.android", rootDir.absolutePath)
}

// The module's one publication, which JitPack serves (`jitpack.yml`).
publishing {
    publications {
        create<MavenPublication>("maven") {
            from(components["java"])
        }
    }
}
