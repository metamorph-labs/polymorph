package dev.polymorph.lint

import com.android.tools.lint.checks.infrastructure.LintDetectorTest
import com.android.tools.lint.checks.infrastructure.TestFile
import com.android.tools.lint.checks.infrastructure.TestLintResult
import com.android.tools.lint.checks.infrastructure.TestMode
import com.android.tools.lint.checks.infrastructure.TestResultChecker
import com.android.tools.lint.detector.api.Detector
import com.android.tools.lint.detector.api.Issue

/**
 * The checks run as Lint runs them, over Kotlin files with no classpath: the checks read the
 * syntax tree and the imports, so a file whose Compose and member calls do not resolve reads
 * the same as one that does.
 */
abstract class PolymorphTest : LintDetectorTest() {
    override fun getDetector(): Detector = PolymorphDetector()

    override fun getIssues(): List<Issue> = Rules.all.filter { it != Rules.declaredException }.map { it.issue }

    /** A screen file: the imports a Compose screen writes, then `code` from line 12. */
    fun screen(code: String, imports: String = ""): TestFile = kotlin(
        "src/main/kotlin/test/Screen.kt",
        """
        package test

        import androidx.compose.foundation.layout.Column
        import androidx.compose.foundation.layout.padding
        import androidx.compose.material3.Text
        import androidx.compose.runtime.Composable
        import androidx.compose.ui.Modifier
        import androidx.compose.ui.unit.dp
        import dev.polymorph.ui.*
        $imports
        @Composable
        fun Screen() {
        """.trimIndent() + "\n" + code.trimIndent() + "\n}\n",
    )

    fun run(vararg files: TestFile, issues: List<Issue>? = null): TestLintResult {
        val task = lint().files(*files)
            .allowCompilationErrors()
            .allowMissingSdk()
            .testModes(TestMode.DEFAULT)
        if (issues != null) task.issues(*issues.toTypedArray())
        return task.run()
    }

    /** The findings as `Id@line`, read from Lint's text report. */
    fun found(vararg files: TestFile, issues: List<Issue>? = null): List<String> =
        findings(run(*files, issues = issues)).map { "${it.id}@${it.line}" }

    /**
     * A message as Lint's text report prints it: the report drops the backticks a message marks
     * its code with, which the editor shows as code.
     */
    fun plain(message: String): String = message.replace("`", "")

    /** The messages of the findings, as the text report prints them. */
    fun messages(vararg files: TestFile): List<String> = findings(run(*files)).map { it.message }

    data class Found(val path: String, val id: String, val line: Int, val severity: String, val message: String)

    private val reportLine = Regex("""^(\S+?):(\d+): (Error|Warning|Hint|Information): (.*) \[(\w+)]$""")

    fun findings(result: TestLintResult): List<Found> {
        var text = ""
        result.check(TestResultChecker { output -> text = output })
        return text.lines().mapNotNull { line ->
            reportLine.find(line)?.destructured?.let { (path, number, severity, message, id) ->
                Found(path, id, number.toInt(), severity, message)
            }
        }
    }
}
