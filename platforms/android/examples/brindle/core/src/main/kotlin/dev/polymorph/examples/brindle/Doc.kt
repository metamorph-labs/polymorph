// How a page's one document is read. The document format has no table and no
// callout, so the wiki keeps two conventions inside it, as the web app does: a
// code block whose language is `table` is a table, one row a line and cells
// divided by `|`, and a quote that opens with `Note:`, `Tip:`, `Warning:` or
// `Important:` is a callout. The reader cuts the document at its headings and
// at those blocks, and draws each part with the member that suits it.
//
// Comment threads are anchored by an annotation mark on the words they are
// about. A phone cannot select words in a page on Android, so a thread is
// anchored to a sentence the person picks, found here by its words.

package dev.polymorph.examples.brindle

import java.text.Normalizer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put

enum class CalloutTone { Info, Success, Warning, Danger }

/** A piece of a page the reader draws with one member. */
sealed interface Part {
    val key: String

    data class Heading(override val key: String, val id: String, val level: Int, val text: String) : Part

    /** A run of blocks drawn as one document; `start` and `end` are its blocks' places in the page. */
    data class Prose(override val key: String, val start: Int, val end: Int, val doc: JsonObject) : Part

    data class Table(override val key: String, val head: List<String>, val rows: List<List<String>>, val numeric: List<Boolean>) : Part

    data class Callout(override val key: String, val tone: CalloutTone, val title: String, val doc: JsonObject) : Part
}

data class OutlineItem(val id: String, val label: String, val level: Int)

object Doc {
    const val FORMAT = "polymorph-rich-text/1"
    const val TABLE = "table"

    fun of(blocks: List<JsonElement>): JsonObject = buildJsonObject {
        put("format", FORMAT)
        put("blocks", JsonArray(blocks))
    }

    val EMPTY: JsonObject = of(emptyList())

    internal fun JsonObject.str(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull

    internal fun JsonObject.type(): String = str("type") ?: ""

    internal fun JsonObject.list(key: String): List<JsonObject> = (this[key] as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()

    fun blocks(doc: JsonObject): List<JsonObject> = doc.list("blocks")

    /** An inline run's words: text, an entity's label, a line break as a new line. */
    fun inlineText(content: List<JsonObject>): String = content.joinToString("") {
        when (it.type()) {
            "text" -> it.str("text") ?: ""
            "entity" -> it.str("label") ?: ""
            "break" -> "\n"
            else -> ""
        }
    }

    /** A block's words, on one line. */
    fun blockText(block: JsonObject): String = when (block.type()) {
        "paragraph", "heading" -> inlineText(block.list("content"))
        // A table's cells read as words, without the bars that separate them.
        "codeBlock" -> (block.str("text") ?: "").let { if (block.str("language") == "table") it.replace(Regex("\\s*\\|\\s*"), " ").trim() else it }
        "blockquote" -> block.list("content").joinToString(" ") { blockText(it) }
        "list" -> block.list("items").joinToString(" ") { item -> item.list("content").joinToString(" ") { blockText(it) } }
        else -> ""
    }

    /** The words a person reads in a document, on one line. */
    fun plain(doc: JsonObject): String = blocks(doc).joinToString(" ") { blockText(it) }.replace(Regex("\\s+"), " ").trim()

    fun isEmpty(doc: JsonObject): Boolean = plain(doc).isEmpty()

    /** The words a page opens with: what stands before its first heading, or the first prose after it. */
    fun opening(doc: JsonObject): String {
        val all = blocks(doc)
        val first = all.indexOfFirst { it.type() != "heading" }
        if (first == -1) return ""
        val rest = all.drop(first)
        val end = rest.indexOfFirst { it.type() == "heading" }
        return plain(of(if (end == -1) rest else rest.take(end)))
    }

    fun wordCount(doc: JsonObject): Int = plain(doc).let { if (it.isEmpty()) 0 else it.split(" ").size }

    /** How long the document takes to read, in whole minutes, never under one. */
    fun readingMinutes(doc: JsonObject): Int = maxOf(1, Math.round(wordCount(doc) / 220.0).toInt())

    /** A heading's words as an id a link can name: lower case, hyphens for what is not a letter. */
    fun slug(text: String): String {
        val words = Normalizer.normalize(text.lowercase(), Normalizer.Form.NFKD)
            .replace(Regex("[^a-z0-9]+"), "-")
            .trim('-')
        return words.ifEmpty { "section" }
    }

    private val NUMBER = Regex("""^[-+]?[£$€]?\d[\d,.]*\s?(%|ms|s|h|min|days?|x)?$""")

    /** A table block's text as a header row, body rows and which columns hold only numbers. */
    fun readTable(text: String): Part.Table {
        val lines = text.split("\n").map { it.trim() }.filter { it.isNotEmpty() }.map { line -> line.split("|").map { it.trim() } }
        val head = lines.firstOrNull() ?: emptyList()
        val rows = lines.drop(1)
        val width = (listOf(head.size) + rows.map { it.size }).max()
        fun pad(row: List<String>) = List(width) { row.getOrElse(it) { "" } }
        val body = rows.map(::pad)
        val numeric = List(width) { column ->
            body.isNotEmpty() && body.all { it[column].isEmpty() || NUMBER.matches(it[column]) } && body.any { it[column].isNotEmpty() }
        }
        return Part.Table("table", pad(head), body, numeric)
    }

    /** The rows of a code block that is a table, or null when it is code. */
    private fun tableText(language: String?, text: String): String? {
        if (language == TABLE) return text
        if (!language.isNullOrEmpty()) return null
        val first = text.substringBefore("\n")
        return if (first.trim().lowercase() == TABLE) text.substringAfter("\n", "") else null
    }

    private val CALLOUT = Regex("""^(Note|Tip|Warning|Important):\s*""")
    private val TONES = mapOf("Note" to CalloutTone.Info, "Tip" to CalloutTone.Success, "Warning" to CalloutTone.Warning, "Important" to CalloutTone.Danger)

    private fun callout(block: JsonObject): Part.Callout? {
        if (block.type() != "blockquote") return null
        val inner = block.list("content")
        val first = inner.firstOrNull()?.takeIf { it.type() == "paragraph" } ?: return null
        val content = first.list("content")
        val lead = content.firstOrNull()?.takeIf { it.type() == "text" } ?: return null
        val text = lead.str("text") ?: return null
        val match = CALLOUT.find(text) ?: return null
        val title = match.groupValues[1]
        val rest = text.substring(match.value.length)
        val leadRest = JsonObject(lead + ("text" to JsonPrimitive(rest)))
        val opened = if (rest.isEmpty()) content.drop(1) else listOf(leadRest) + content.drop(1)
        val paragraph = JsonObject(first + ("content" to JsonArray(opened)))
        return Part.Callout("callout", TONES[title] ?: CalloutTone.Info, title, of(listOf(paragraph) + inner.drop(1)))
    }

    /** The document cut into the parts the reader draws, in order. */
    fun parts(doc: JsonObject): List<Part> {
        val all = blocks(doc)
        val out = mutableListOf<Part>()
        val seen = mutableMapOf<String, Int>()
        var run = -1
        fun close(end: Int) {
            if (run == -1) return
            out += Part.Prose("prose-$run", run, end, of(all.subList(run, end)))
            run = -1
        }
        all.forEachIndexed { index, block ->
            if (block.type() == "heading") {
                close(index)
                val text = inlineText(block.list("content")).trim()
                if (text.isEmpty()) return@forEachIndexed
                val base = slug(text)
                val count = seen[base] ?: 0
                seen[base] = count + 1
                val level = (block["level"] as? JsonPrimitive)?.intOrNull ?: 1
                out += Part.Heading("heading-$index", if (count == 0) base else "$base-${count + 1}", level, text)
                return@forEachIndexed
            }
            val table = if (block.type() == "codeBlock") tableText(block.str("language"), block.str("text") ?: "") else null
            if (table != null) {
                close(index)
                out += readTable(table).copy(key = "table-$index")
                return@forEachIndexed
            }
            val callout = callout(block)
            if (callout != null) {
                close(index)
                out += callout.copy(key = "callout-$index")
                return@forEachIndexed
            }
            if (run == -1) run = index
        }
        close(all.size)
        return out
    }

    /** The headings a table of contents lists: the document's first two levels. */
    fun outline(doc: JsonObject): List<OutlineItem> = parts(doc).filterIsInstance<Part.Heading>().filter { it.level < 3 }.map { OutlineItem(it.id, it.text, it.level) }

    /* Annotations ---------------------------------------------------------------- */

    private fun JsonObject.marks(): List<JsonObject> = list("marks")

    private fun JsonObject.withMarks(marks: List<JsonObject>): JsonObject =
        if (marks.isEmpty()) JsonObject(this - "marks") else JsonObject(this + ("marks" to JsonArray(marks)))

    private fun annotation(id: String) = buildJsonObject {
        put("type", "annotation")
        put("id", id)
    }

    /** The ids of every annotation in a document. */
    fun annotations(doc: JsonObject): Set<String> {
        val found = mutableSetOf<String>()
        walkInlines(doc) { node -> node.marks().filter { it.type() == "annotation" }.forEach { mark -> mark.str("id")?.let(found::add) } }
        return found
    }

    private fun walkInlines(element: JsonElement, visit: (JsonObject) -> Unit) {
        when (element) {
            is JsonObject -> {
                val type = element.type()
                if (type == "text" || type == "entity") visit(element)
                element.values.forEach { walkInlines(it, visit) }
            }
            is JsonArray -> element.forEach { walkInlines(it, visit) }
            else -> Unit
        }
    }

    /** Rewrites every block's inline content, depth first, until `change` returns a new one. */
    private fun mapContents(doc: JsonObject, change: (List<JsonObject>) -> List<JsonObject>?): JsonObject {
        var done = false
        fun block(block: JsonObject): JsonObject {
            if (done) return block
            return when (block.type()) {
                "paragraph", "heading" -> change(block.list("content"))?.let {
                    done = true
                    JsonObject(block + ("content" to JsonArray(it)))
                } ?: block
                "blockquote" -> JsonObject(block + ("content" to JsonArray(block.list("content").map(::block))))
                "list" -> JsonObject(
                    block + ("items" to JsonArray(block.list("items").map { item -> JsonObject(item + ("content" to JsonArray(item.list("content").map(::block)))) })),
                )
                else -> block
            }
        }
        return of(blocks(doc).map(::block))
    }

    /** The document with every node's marks changed, in every block. */
    private fun mapMarks(doc: JsonObject, change: (List<JsonObject>) -> List<JsonObject>): JsonObject {
        fun node(element: JsonElement): JsonElement = when (element) {
            is JsonObject -> {
                val type = element.type()
                val mapped = JsonObject(element.mapValues { (_, value) -> node(value) })
                if (type == "text" || type == "entity") mapped.withMarks(change(mapped.marks())) else mapped
            }
            is JsonArray -> JsonArray(element.map(::node))
            else -> element
        }
        return node(doc) as JsonObject
    }

    /** The document without one annotation, as when its thread is deleted. */
    fun removeAnnotation(doc: JsonObject, id: String): JsonObject = mapMarks(doc) { marks -> marks.filterNot { it.type() == "annotation" && it.str("id") == id } }

    /**
     * The document with the first place its words say `quote` annotated with `id`, or null when no
     * block holds the quote. A quote is found inside one block, never across two.
     */
    fun annotateQuote(doc: JsonObject, quote: String, id: String): JsonObject? {
        if (quote.isBlank()) return null
        var found = false
        val next = mapContents(doc) { content ->
            val text = inlineText(content)
            val start = text.indexOf(quote)
            if (start == -1) return@mapContents null
            found = true
            val end = start + quote.length
            val out = mutableListOf<JsonObject>()
            var at = 0
            for (node in content) {
                val length = when (node.type()) {
                    "text" -> node.str("text")?.length ?: 0
                    "entity" -> node.str("label")?.length ?: 0
                    "break" -> 1
                    else -> 0
                }
                val from = at
                val to = at + length
                at = to
                if (to <= start || from >= end || node.type() == "break") {
                    out += node
                    continue
                }
                val marked = node.withMarks(node.marks() + annotation(id))
                if (node.type() != "text") {
                    out += marked
                    continue
                }
                val words = node.str("text") ?: ""
                val cutStart = maxOf(0, start - from)
                val cutEnd = minOf(length, end - from)
                if (cutStart > 0) out += JsonObject(node + ("text" to JsonPrimitive(words.substring(0, cutStart))))
                out += JsonObject(marked + ("text" to JsonPrimitive(words.substring(cutStart, cutEnd))))
                if (cutEnd < length) out += JsonObject(node + ("text" to JsonPrimitive(words.substring(cutEnd))))
            }
            out
        }
        return if (found) next else null
    }

    private val SENTENCE_END = Regex("""(?<=[.!?])\s+(?=[A-Z0-9“"(])""")

    /**
     * The sentences of a page's prose and lists, in order, each once: what a phone offers to comment
     * on, since the page's words cannot be selected. A sentence shorter than a few words is left out.
     */
    fun sentences(doc: JsonObject): List<String> {
        val out = linkedSetOf<String>()
        fun block(block: JsonObject) {
            when (block.type()) {
                "paragraph" -> inlineText(block.list("content")).split(SENTENCE_END).map { it.trim() }.filter { it.split(" ").size >= 4 }.forEach(out::add)
                "blockquote" -> block.list("content").forEach(::block)
                "list" -> block.list("items").forEach { item -> item.list("content").forEach(::block) }
                else -> Unit
            }
        }
        blocks(doc).forEach(::block)
        return out.toList()
    }

    /** The ids of the people a document mentions. */
    fun mentions(doc: JsonObject): Set<String> {
        val found = mutableSetOf<String>()
        walkInlines(doc) { node -> if (node.type() == "entity" && node.str("kind") == "person") node.str("id")?.let(found::add) }
        return found
    }

    /* Lines, for comparing versions ------------------------------------------------- */

    private fun blockLines(block: JsonObject): List<String> = when (block.type()) {
        "heading" -> listOf("#".repeat((block["level"] as? JsonPrimitive)?.intOrNull ?: 1) + " " + blockText(block), "")
        "paragraph" -> listOf(blockText(block), "")
        "codeBlock" -> listOf("```" + (block.str("language") ?: "")) + (block.str("text") ?: "").split("\n") + listOf("```", "")
        "blockquote" -> block.list("content").flatMap(::blockLines).filter { it.isNotEmpty() }.map { "> $it" } + ""
        "list" -> {
            val ordered = (block["ordered"] as? JsonPrimitive)?.contentOrNull == "true"
            val start = (block["start"] as? JsonPrimitive)?.intOrNull ?: 1
            block.list("items").flatMapIndexed { index, item ->
                val mark = if (ordered) "${start + index}. " else "- "
                val lines = item.list("content").flatMap(::blockLines).filter { it.isNotEmpty() }
                listOf(mark + (lines.firstOrNull() ?: "")) + lines.drop(1).map { "  $it" }
            } + ""
        }
        else -> emptyList()
    }

    /** The document as lines of text, for a comparison of two versions: a paragraph is one line. */
    fun asLines(title: String, doc: JsonObject): String {
        val lines = (listOf(title, "") + blocks(doc).flatMap(::blockLines)).toMutableList()
        while (lines.lastOrNull() == "") lines.removeAt(lines.lastIndex)
        return lines.joinToString("\n")
    }

    /** How many lines a change added and removed, counting a changed line as one of each. */
    fun lineChanges(before: String, after: String): Pair<Int, Int> {
        val held = mutableMapOf<String, Int>()
        before.split("\n").filter { it.isNotEmpty() }.forEach { held[it] = (held[it] ?: 0) + 1 }
        var added = 0
        after.split("\n").filter { it.isNotEmpty() }.forEach {
            val count = held[it] ?: 0
            if (count == 0) added += 1 else held[it] = count - 1
        }
        return added to held.values.sum()
    }
}
