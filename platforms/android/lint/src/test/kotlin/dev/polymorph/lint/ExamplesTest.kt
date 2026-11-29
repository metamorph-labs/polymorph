package dev.polymorph.lint

import java.io.File

/**
 * The example apps' own Kotlin, read as an app's build reads it: every file under `src/main` of
 * `examples/relay` and of `examples/outbound`'s modules. The findings are pinned, as the
 * inventory's law pins the web's exceptions, so a rule that starts or stops reporting on them is
 * a deliberate edit here. Each pinned finding is one the app should fix; a lawful platform use the
 * rules must allow, and a false report, are fixed in the rules and never pinned.
 */
class ExamplesTest : PolymorphTest() {
    private val root = File(System.getProperty("polymorph.android") ?: "..")

    private val pinned = listOf<String>()

    private val declared = listOf(
        "examples/outbound/app/src/main/kotlin/dev/polymorph/examples/outbound/MapPlaceholder.kt rung 4: Bespoke",
        "examples/outbound/app/src/main/kotlin/dev/polymorph/examples/outbound/OutboundRoot.kt rung 4: Bespoke",
        "examples/outbound/app/src/main/kotlin/dev/polymorph/examples/outbound/TripsScreen.kt rung 4: Bespoke",
        "examples/relay/src/main/kotlin/dev/polymorph/examples/relay/InboxScreen.kt rung 2: DensityScope",
    )

    private fun sources() = listOf("examples/relay/src/main", "examples/outbound/app/src/main", "examples/outbound/core/src/main")
        .flatMap { directory -> File(root, directory).walkTopDown().filter { it.isFile && it.extension == "kt" }.toList() }
        .sortedBy { it.path }
        .map { file -> kotlin(file.relativeTo(root).path, file.readText()) }

    fun testTheExampleAppsHaveThePinnedFindings() {
        val files = sources()
        assertTrue(files.size > 30)
        val result = findings(run(*files.toTypedArray()))
        assertEquals(pinned, result.map { "${it.path}:${it.line} ${it.id}" })
    }

    fun testTheExampleAppsDeclareTheirExceptions() {
        val result = findings(run(*sources().toTypedArray(), issues = listOf(Rules.declaredException.issue)))
        assertEquals(declared, result.map { "${it.path} ${it.message.removePrefix("Declared exception, ").substringBefore('.')}" })
    }
}
