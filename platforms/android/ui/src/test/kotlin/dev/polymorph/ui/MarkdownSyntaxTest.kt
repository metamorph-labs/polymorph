package dev.polymorph.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Markdown's parser (`PMMarkdownSyntax`), held to the web parser's own tests
 * (`packages/engine/src/markdown/parse.test.ts`), case for case, so a reply
 * draws the same tree on every platform.
 */
class MarkdownSyntaxTest {
    private val structure = """
        ## What changed

        1. Retries now carry the original idempotency key.
        2. The backoff cap moved from three attempts to five.
           - The first retry still fires after two seconds.
           - Each later one doubles the wait.
        3. A `429` from the receiver is retried; a `410` is not.

        ### Why it matters

        A duplicate delivery is refused rather than applied twice, which is what the ~~old~~ previous behaviour could not promise.
    """.trimIndent()

    private val table = """
        | Attempt | Wait | Cumulative |
        | --- | ---: | ---: |
        | 1 | 2s | 2s |
        | 2 | 4s | 6s |
        | 3 | 8s | 14s |
        | 4 | 16s | 30s |
        | 5 | 32s | 62s |
    """.trimIndent()

    @Test
    fun parsesTheBlockSyntaxAModelWrites() {
        val blocks = PMMarkdownSyntax.parse(structure)
        assertEquals(listOf("Heading", "Items", "Heading", "Paragraph"), blocks.map { it::class.simpleName })
        val list = assertIs<PMMarkdownBlock.Items>(blocks[1])
        assertTrue(list.ordered)
        assertEquals(3, list.items.size)
        assertEquals(listOf("Paragraph", "Items"), list.items[1].map { it::class.simpleName })
    }

    @Test
    fun parsesAPipeTableWithItsAlignments() {
        val parsed = assertIs<PMMarkdownBlock.Table>(PMMarkdownSyntax.parse(table).single())
        assertEquals(listOf(null, PMMarkdownAlign.End, PMMarkdownAlign.End), parsed.align)
        assertEquals(5, parsed.rows.size)
    }

    @Test
    fun keepsAnOpenFenceAsTheCodeReceivedSoFar() {
        assertEquals(PMMarkdownBlock.Code("ts", "const a = 1", closed = false), PMMarkdownSyntax.parse("```ts\nconst a = 1").single())
        assertEquals(PMMarkdownBlock.Code("ts", "const a = 1", closed = true), PMMarkdownSyntax.parse("```ts\nconst a = 1\n```").single())
    }

    @Test
    fun parsesAnUnfinishedEmphasisAsLiteralText() {
        assertEquals(listOf(PMMarkdownInline.Text("a **bold")), PMMarkdownSyntax.inlines("a **bold"))
        assertEquals(
            listOf(
                PMMarkdownInline.Text("a "),
                PMMarkdownInline.Strong(listOf(PMMarkdownInline.Text("bold"))),
                PMMarkdownInline.Text(" word"),
            ),
            PMMarkdownSyntax.inlines("a **bold** word"),
        )
        // snake_case is three words, not an emphasis.
        assertEquals(listOf(PMMarkdownInline.Text("use snake_case_names here")), PMMarkdownSyntax.inlines("use snake_case_names here"))
    }

    @Test
    fun parsesACitationOnlyWhenTheReplyHasThatManySources() {
        assertEquals(
            listOf(PMMarkdownInline.Text("as shown "), PMMarkdownInline.Citation(2), PMMarkdownInline.Text(".")),
            PMMarkdownSyntax.inlines("as shown [2].", citations = 3),
        )
        assertEquals(listOf(PMMarkdownInline.Text("as shown [2].")), PMMarkdownSyntax.inlines("as shown [2].", citations = 1))
        // A bracket that opens a link is a link, however many sources there are.
        assertIs<PMMarkdownInline.Link>(PMMarkdownSyntax.inlines("[1](https://a.example)", citations = 3).first())
    }

    @Test
    fun rejectsUnsafeLinkTargets() {
        assertEquals("https://a.example/x", PMMarkdownSyntax.safeHref("https://a.example/x"))
        assertEquals("/relative", PMMarkdownSyntax.safeHref("/relative"))
        assertEquals("mailto:a@example.org", PMMarkdownSyntax.safeHref("mailto:a@example.org"))
        assertNull(PMMarkdownSyntax.safeHref("javascript:alert(1)"))
        assertNull(PMMarkdownSyntax.safeHref("JAVA\u0000SCRIPT:alert(1)"))
        assertNull(PMMarkdownSyntax.safeHref("data:text/html,hi"))
    }

    @Test
    fun drawsHeadingsRelativeToTheShallowest() {
        val blocks = PMMarkdownSyntax.parse(structure)
        assertEquals(2, PMMarkdownSyntax.shallowestHeading(blocks))
        assertEquals(2, PMMarkdownSyntax.headingLevel(2, 2))
        assertEquals(3, PMMarkdownSyntax.headingLevel(3, 2))
        assertEquals(4, PMMarkdownSyntax.headingLevel(6, 1))
        assertTrue(PMMarkdownSyntax.endsInProse(blocks))
    }

    /** What a hostile source can cost, held to the web's `limits.test.ts`, source for source. */
    private val hostile: Map<String, (Int) -> String> = mapOf(
        "spaces inside a heading" to { n -> "# a" + " ".repeat(n) + "x" },
        "hashes inside a heading" to { n -> "# a" + "#".repeat(n) + "x" },
        "a tilde fence that a backtick ends" to { n -> "~".repeat(n) + "`" },
        "spaces after a fence that a backtick ends" to { n -> "```" + " ".repeat(n) + "a`" },
        "spaces around a table delimiter" to { n -> "a|b\n" + " ".repeat(n / 2) + "-" + " ".repeat(n / 2) + "x" },
        "a table delimiter of many columns" to { n -> "a|b\n" + "- | ".repeat(n / 4) + "x" },
        "a rule that a letter ends" to { n -> "- ".repeat(n / 2) + "x" },
        "quotes inside each other" to { n -> ">".repeat(n) + "x" },
        "a wide table with short rows" to { n -> "a|".repeat(n / 6) + "\n" + "-|".repeat(n / 6) + "\n" + "|\n".repeat(n / 6) },
        "brackets that never close" to { n -> "[".repeat(n) },
        "brackets with no target" to { n -> "[".repeat(n / 2) + "]".repeat(n / 2) + "(" },
        "links whose target never closes" to { n -> "[a](".repeat(n / 4) },
        "links inside each other" to { n -> "[".repeat(n / 6) + "a" + "](/b)".repeat(n / 6) },
        "emphasis that never closes" to { n -> "*a _b **c __d ~~e ".repeat(n / 18) },
        "emphasis inside each other" to { n -> "*a _b ".repeat(n / 12) + "x" + " b_ a*".repeat(n / 12) },
        "spaces inside a link's target" to { n -> "[a](b" + " ".repeat(n) + "x)" },
        "punctuation after an address" to { n -> "http://a" + "!".repeat(n) + "a" },
        "parentheses in an address" to { n -> "http://a" + "(a)".repeat(n / 3) + "(" },
        "spaces before a line break" to { n -> " x   ".repeat(n / 5) + " ".repeat(n) + "\nb" },
    )

    @Test
    fun parsesAHostileSourceInTimeThatGrowsWithItsLength() {
        for ((name, source) in hostile) {
            // Lengths that double, so a parse that grows faster fails at the first slow one.
            var length = 1_562
            while (length <= 100_000) {
                val text = source(length)
                val start = System.nanoTime()
                PMMarkdownSyntax.parse(text, citations = 3)
                val took = (System.nanoTime() - start) / 1_000_000
                assertTrue(took < 2_000, "$name took $took ms at ${text.length} characters")
                length *= 2
            }
        }
    }

    @Test
    fun keepsTheTextOfQuotesAndListsPastTheDeepestLevel() {
        fun depth(blocks: List<PMMarkdownBlock>): Int = blocks.maxOfOrNull { block ->
            when (block) {
                is PMMarkdownBlock.Quote -> 1 + depth(block.children)
                is PMMarkdownBlock.Items -> 1 + (block.items.maxOfOrNull { depth(it) } ?: 0)
                else -> 0
            }
        } ?: 0
        for (marker in listOf(">", "- ")) {
            assertEquals(32, depth(PMMarkdownSyntax.parse(marker.repeat(32) + "deep")))
            assertEquals(32, depth(PMMarkdownSyntax.parse(marker.repeat(5_000) + "deep")))
            assertTrue(marker.repeat(8) + "deep" in PMMarkdownSyntax.parse(marker.repeat(40) + "deep").toString())
        }
    }

    @Test
    fun endsATableWhereItsShortRowsWouldAddTooManyCells() {
        val wide = "a|".repeat(1_000) + "b\n" + "-|".repeat(1_000) + "-\n"
        val blocks = PMMarkdownSyntax.parse(wide + "x|y\n".repeat(20))
        assertEquals(10, assertIs<PMMarkdownBlock.Table>(blocks[0]).rows.size)
        assertEquals(List(10) { "x|y" }.joinToString(" "), PMMarkdownSyntax.plain(assertIs<PMMarkdownBlock.Paragraph>(blocks[1]).children))
    }
}
