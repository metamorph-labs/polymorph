// A change to an artifact, as Fern makes one. Each kind has a few changes it
// knows by the words that ask for them, and some it makes when it knows none. A
// change that would leave the text as it is gives way to the next, so a request
// always makes a new version (`apps/research/src/logic/engine/revise.ts`).

package dev.polymorph.examples.understory

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

data class Revision(val text: String, val meta: ArtifactMeta, val note: String)

object Revise {
    private class Change(val asks: Regex?, val note: String, val make: (String, ArtifactMeta) -> Pair<String, ArtifactMeta>?)

    private fun rx(pattern: String) = Regex(pattern, RegexOption.IGNORE_CASE)

    private val LIST_LINE = Regex("""^([-*] |\d+[.)] )""")
    private val BLOCKS = Regex("""\n{2,}""")

    /* Documents ---------------------------------------------------------------- */

    fun shorten(markdown: String): String = markdown.trim().split(BLOCKS).joinToString("\n\n") { block ->
        if (block.startsWith("#") || block.startsWith("```")) {
            block
        } else {
            val lines = block.split("\n")
            if (lines.all { LIST_LINE.containsMatchIn(it) }) {
                lines.take(2).joinToString("\n")
            } else {
                TextKit.sentences(block.replace("\n", " ")).firstOrNull() ?: block
            }
        }
    } + "\n"

    private fun inShort(markdown: String): String {
        val blocks = markdown.trim().split(BLOCKS)
        val firsts = mutableListOf<String>()
        blocks.forEachIndexed { index, block ->
            if (!block.startsWith("## ")) return@forEachIndexed
            val next = blocks.getOrNull(index + 1) ?: return@forEachIndexed
            if (next.startsWith("#") || LIST_LINE.containsMatchIn(next)) return@forEachIndexed
            TextKit.sentences(next.replace("\n", " ")).firstOrNull()?.let { firsts += it }
        }
        val at = blocks.indexOfFirst { it.startsWith("# ") }
        val lines = "## In short\n\n" + firsts.take(3).joinToString("\n") { "- $it" }
        return (blocks.take(at + 1) + lines + blocks.drop(at + 1)).joinToString("\n\n") + "\n"
    }

    private fun documentChanges(playbook: Playbook?): List<Change> {
        val questions = playbook?.brief?.questions ?: listOf(
            "Which of these claims rests on a single source?",
            "What would change the conclusion if it turned out to be wrong?",
            "Who has to agree before this goes any further?",
        )
        return listOf(
            Change(rx("""\b(short|shorter|shorten|brief|briefer|tight|tighten|trim|concise|cut)\b"""), "Shortened: one sentence for each paragraph") { text, meta -> shorten(text) to meta },
            Change(rx("""\b(question|questions|unknown|unknowns|risk|risks|open)\b"""), "Added a section of open questions") { text, meta ->
                if (text.contains("## Open questions")) null else "${text.trimEnd()}\n\n## Open questions\n\n${questions.joinToString("\n") { "- $it" }}\n" to meta
            },
            Change(rx("""\b(summary|summarise|summarize|tl;?dr|in short|key points|at the top)\b"""), "Added a short summary under the title") { text, meta ->
                if (text.contains("## In short")) null else inShort(text) to meta
            },
            Change(null, "Added next steps") { text, meta ->
                if (text.contains("## Next steps")) {
                    null
                } else {
                    val headings = Regex("""(?m)^## (.+)$""").findAll(text).map { it.groupValues[1] }.take(3).toList()
                    val steps = headings.mapIndexed { index, heading -> "${index + 1}. Check the figures in \"$heading\" against their sources." }
                    "${text.trimEnd()}\n\n## Next steps\n\n${steps.joinToString("\n")}\n${steps.size + 1}. Share the draft with one reader who has not seen the sources.\n" to meta
                }
            },
            Change(null, "Shortened: one sentence for each paragraph") { text, meta -> shorten(text) to meta },
            Change(null, "Added a line on when this was last revised") { text, meta -> "${text.trimEnd()}\n\n*Revised again at the reader's request.*\n" to meta },
        )
    }

    /* Code ------------------------------------------------------------------------ */

    private fun comment(language: String?) = when (language) {
        "sql" -> "--"
        "python" -> "#"
        else -> "//"
    }

    private fun codeChanges(playbook: Playbook?, title: String): List<Change> {
        val withTest = { text: String, meta: ArtifactMeta ->
            val test = playbook?.code?.test ?: "\n\n${comment(meta.language)} Check: run this on a file you know the answer for before you trust it.\n"
            if (text.contains(test.trim())) null else "${text.trimEnd()}\n$test" to meta
        }
        return listOf(
            Change(rx("""\b(test|tests|check|checks|assert)\b"""), "Added a test", withTest),
            Change(null, "Added a header that says what the file does and how to run it") { text, meta ->
                val mark = comment(meta.language)
                val header = "$mark $title\n$mark Reads a local file and prints a table. It sends nothing anywhere.\n$mark Written by Fern, a scripted assistant: read it before you run it.\n\n"
                if (text.startsWith(header)) null else header + text to meta
            },
            Change(null, "Added a test", withTest),
            Change(null, "Added a closing note") { text, meta -> "${text.trimEnd()}\n\n${comment(meta.language)} Revised again at the reader's request.\n" to meta },
        )
    }

    /* Tables and charts ------------------------------------------------------------ */

    private fun sortSheet(text: String, wanted: String?): Pair<String, String>? {
        val sheet = TextKit.readSheet(text)
        var index = if (wanted == null) -1 else sheet.columns.indexOfFirst { it.lowercase().contains(wanted) }
        if (index < 0) index = sheet.numeric.indexOfFirst { it }
        if (index < 0) return null
        val numeric = sheet.numeric[index]
        val rows = if (numeric) {
            sheet.rows.sortedByDescending { it[index].toDoubleOrNull() ?: 0.0 }
        } else {
            sheet.rows.sortedWith { a, b -> a[index].compareTo(b[index], ignoreCase = true) }
        }
        return TextKit.writeSheet(sheet.columns, rows) to sheet.columns[index]
    }

    private fun withTotal(text: String, across: Boolean): String? {
        val sheet = TextKit.readSheet(text)
        if (across) {
            if ("Total" in sheet.columns) return null
            val numeric = sheet.numeric.mapIndexed { index, it -> it && index > 0 }
            if (numeric.none { it }) return null
            return TextKit.writeSheet(
                sheet.columns + "Total",
                sheet.rows.map { row -> row + TextKit.number(row.indices.sumOf { if (numeric[it]) row[it].toDouble() else 0.0 }) },
            )
        }
        if (sheet.rows.any { it.firstOrNull() == "Total" } || sheet.numeric.none { it }) return null
        val total = sheet.columns.indices.map { index ->
            when {
                index == 0 -> "Total"
                !sheet.numeric[index] -> ""
                else -> TextKit.number(Math.round(sheet.rows.sumOf { it[index].toDouble() } * 100) / 100.0)
            }
        }
        return TextKit.writeSheet(sheet.columns, sheet.rows + listOf(total))
    }

    private fun sheetChanges(prompt: String, chart: Boolean): List<Change> {
        val named = Regex("""\b(?:sort|order|rank)(?:ed)?\b.*?\bby\s+(?:the\s+)?([\p{L}\p{N}%£ ]+?)\s*(?:column)?[.?!]?$""", RegexOption.IGNORE_CASE).find(prompt)
        val wanted = named?.groupValues?.getOrNull(1)?.trim()?.lowercase()
        val changes = mutableListOf<Change>()
        if (chart) {
            changes += Change(rx("""\blines?\b"""), "Drawn as lines") { text, meta -> if (meta.form == "line") null else text to meta.copy(form = "line") }
            changes += Change(rx("""\bbars?\b"""), "Drawn as bars") { text, meta -> if (meta.form == "bar") null else text to meta.copy(form = "bar") }
        }
        changes += Change(rx("""\b(sort|sorted|order|ordered|rank|ranked)\b"""), "Sorted by ${wanted ?: "the first number"}") { text, meta ->
            sortSheet(text, wanted)?.takeIf { it.first != text }?.let { it.first to meta }
        }
        changes += Change(rx("""\b(total|totals|sum|combined|overall)\b"""), if (chart) "Added a total series" else "Added a total row") { text, meta ->
            withTotal(text, chart)?.let { it to meta }
        }
        if (chart) {
            changes += Change(null, "Drawn the other way") { text, meta -> text to meta.copy(form = if (meta.form == "line") "bar" else "line") }
        } else {
            changes += Change(null, "Sorted by the first number, largest first") { text, meta ->
                sortSheet(text, null)?.takeIf { it.first != text }?.let { it.first to meta }
            }
            changes += Change(null, "Added a total row") { text, meta -> withTotal(text, false)?.let { it to meta } }
            changes += Change(null, "Put the rows in the opposite order") { text, meta ->
                val sheet = TextKit.readSheet(text)
                TextKit.writeSheet(sheet.columns, sheet.rows.reversed()) to meta
            }
        }
        return changes
    }

    /* Screens ------------------------------------------------------------------------ */

    /** Two spaces, as the web writes a spec. */
    @OptIn(ExperimentalSerializationApi::class)
    private val pretty = Json {
        prettyPrint = true
        prettyPrintIndent = "  "
    }

    /** The spec with a field added before the last Button of the first list of children that ends with one. */
    private fun withField(text: String, name: String, field: JsonObject): String? {
        if (text.contains("\"name\": \"$name\"")) return null
        val spec = runCatching { Codec.json.parseToJsonElement(text) as JsonObject }.getOrNull() ?: return null
        var added = false
        fun walk(node: JsonElement): JsonElement {
            if (added || node !is JsonObject) return node
            val children = node["children"] as? JsonArray ?: return node
            val last = children.lastOrNull() as? JsonObject
            if ((last?.get("component") as? JsonPrimitive)?.content == "Button") {
                added = true
                return JsonObject(node + ("children" to JsonArray(children.dropLast(1) + field + children.last())))
            }
            return JsonObject(node + ("children" to JsonArray(children.map(::walk))))
        }
        val root = spec["root"] ?: return null
        val next = walk(root)
        if (!added) return null
        return pretty.encodeToString(JsonElement.serializer(), JsonObject(spec + ("root" to next))) + "\n"
    }

    private fun field(label: String, member: String, props: JsonObject) = buildJsonObject {
        put("component", "FormField")
        put("props", buildJsonObject { put("label", label) })
        put("children", buildJsonArray { add(buildJsonObject { put("component", member); put("props", props) }) })
    }

    private data class ScreenField(val asks: Regex, val note: String, val name: String, val field: JsonObject)

    private val SCREEN_FIELDS = listOf(
        ScreenField(
            rx("""\b(consent|agree|permission|allow)\b"""),
            "Added a consent checkbox",
            "consent",
            buildJsonObject {
                put("component", "Checkbox")
                put("props", buildJsonObject { put("name", "consent"); put("label", "They agreed to their answers being kept") })
            },
        ),
        ScreenField(
            rx("""\b(name|contact|email|who)\b"""),
            "Added a field for who filled it in",
            "filledBy",
            field("Filled in by", "Input", buildJsonObject { put("name", "filledBy"); put("placeholder", "Your name") }),
        ),
        ScreenField(
            rx("""\b(note|notes|comment|comments|anything else|free text)\b"""),
            "Added a field for anything else",
            "anythingElse",
            field("Anything else?", "Textarea", buildJsonObject { put("name", "anythingElse"); put("rows", 2) }),
        ),
        ScreenField(
            rx("""\b(rating|rate|score|stars|satisf)"""),
            "Added a rating",
            "rating",
            field("Overall, how did it go?", "Rating", buildJsonObject { put("name", "rating"); put("label", "Overall, how did it go?"); put("defaultValue", 4) }),
        ),
    )

    private fun screenChanges(): List<Change> {
        val make = { entry: ScreenField -> { text: String, meta: ArtifactMeta -> withField(text, entry.name, entry.field)?.let { it to meta } } }
        return SCREEN_FIELDS.map { Change(it.asks, it.note, make(it)) } + SCREEN_FIELDS.map { Change(null, it.note, make(it)) }
    }

    /** The next version of an artifact for a request, or null when Fern knows no change that would alter it. */
    fun revise(artifact: Artifact, from: Version, prompt: String, playbook: Playbook?): Revision? {
        val changes = when (artifact.kind) {
            ArtifactKind.Document -> documentChanges(playbook)
            ArtifactKind.Code -> codeChanges(playbook, artifact.title)
            ArtifactKind.Screen -> screenChanges()
            ArtifactKind.Table -> sheetChanges(prompt, false)
            ArtifactKind.Chart -> sheetChanges(prompt, true)
        }
        val asked = changes.filter { it.asks != null && it.asks.containsMatchIn(prompt) }
        val fallback = changes.filter { it.asks == null }
        for (change in asked + fallback) {
            val (text, meta) = change.make(from.text, from.meta) ?: continue
            if (text == from.text && meta == from.meta) continue
            return Revision(text, meta, change.note)
        }
        return null
    }
}
