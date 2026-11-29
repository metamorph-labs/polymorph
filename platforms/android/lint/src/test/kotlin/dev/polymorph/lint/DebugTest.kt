package dev.polymorph.lint

import com.android.tools.lint.checks.infrastructure.TestResultChecker

class DebugTest : PolymorphTest() {
    fun testPrint() {
        val result = run(
            screen("@Suppress(\"PolymorphNoRawStyles\")\nval late = Color.Red\nPMBespoke(reason = \"A map.\") { }"),
            issues = Rules.all.map { it.issue },
        )
        result.check(TestResultChecker { output -> println("TEXT>>>\n$output\n<<<TEXT") })
        result.checkXmlReport(TestResultChecker { output -> println("XML>>>\n$output\n<<<XML") })
    }
}
