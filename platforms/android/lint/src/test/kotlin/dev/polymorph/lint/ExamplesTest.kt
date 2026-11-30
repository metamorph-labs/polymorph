package dev.polymorph.lint

import java.io.File

/**
 * The example apps' own Kotlin, read as an app's build reads it: every file under `src/main` of
 * `examples/relay`, of `examples/outbound`'s modules and of the starter app (`starter/app`). The findings are pinned, as the
 * inventory's law pins the web's exceptions, so a rule that starts or stops reporting on them is
 * a deliberate edit here. Each pinned finding is one the app should fix; a lawful platform use the
 * rules must allow, and a false report, are fixed in the rules and never pinned.
 */
class ExamplesTest : PolymorphTest() {
    private val root = File(System.getProperty("polymorph.android") ?: "..")

    private val pinned = listOf<String>()

    private val declared = listOf(
        "examples/outbound/app/src/main/kotlin/dev/polymorph/examples/outbound/MapPlaceholder.kt rung 4: Bespoke",
        "examples/outbound/app/src/main/kotlin/dev/polymorph/examples/outbound/Routes.kt rung 4: Bespoke",
        "examples/relay/src/main/kotlin/dev/polymorph/examples/relay/InboxScreen.kt rung 2: DensityScope",
    )

    /**
     * Each source file, by the path Lint reads it at, `src/main/kotlin/…` under its package, with
     * the path it has in the build. Lint reads a test project's sources from its `src`, and the
     * example modules' packages do not collide.
     */
    private val sources: Map<String, File> =
        listOf(
            "examples/relay/src/main",
            "examples/outbound/app/src/main",
            "examples/outbound/core/src/main",
            "starter/app/src/main",
        )
            .flatMap { directory ->
                File(root, directory).walkTopDown().filter { it.isFile && it.extension == "kt" }.toList()
            }
            .sortedBy { it.path }
            .associateBy { file -> "src/main/kotlin/" + file.path.substringAfter("/src/main/kotlin/") }

    private fun files() = sources.map { (path, file) -> kotlin(path, file.readText()) }.toTypedArray()

    private fun where(found: Found) = sources[found.path]?.relativeTo(root)?.path ?: found.path

    fun testTheExampleAppsHaveThePinnedFindings() {
        assertTrue(sources.size > 30)
        val result = findings(run(*files()))
        assertEquals(pinned, result.map { "${where(it)}:${it.line} ${it.id}" })
    }

    fun testTheExampleAppsDeclareTheirExceptions() {
        val result = findings(run(*files(), issues = listOf(Rules.declaredException.issue)))
        assertEquals(
            declared,
            result.map { "${where(it)} ${it.message.removePrefix("Declared exception, ").substringBefore('.')}" }.sorted(),
        )
    }
}
