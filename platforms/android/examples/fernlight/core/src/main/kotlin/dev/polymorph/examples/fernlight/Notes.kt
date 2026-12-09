// An episode's show notes. The web stores them as a rich-text document
// (`polymorph-rich-text/1`) and edits them in RichTextInput, which Android does
// not have. On a phone they are edited as text in a small markup and turned back
// into the same document:
//
// - a blank line between paragraphs;
// - `## ` starts a heading (`# ` a larger one);
// - `- ` starts an item of a list, `1. ` an item of a numbered one;
// - `**words**` is bold, `*words*` italic, `[words](/photos/kelp-cove)` a link.

package dev.polymorph.examples.fernlight

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put

object Notes {
    const val FORMAT = "polymorph-rich-text/1"

    val EMPTY: JsonObject = buildJsonObject {
        put("format", FORMAT)
        put("blocks", JsonArray(emptyList()))
    }

    private fun JsonElement?.obj(): JsonObject? = this as? JsonObject

    private fun JsonObject.string(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull

    private fun JsonObject.list(key: String): List<JsonObject> = (this[key] as? JsonArray)?.mapNotNull { it.obj() } ?: emptyList()

    fun blocks(doc: JsonElement): List<JsonObject> = doc.obj()?.list("blocks") ?: emptyList()

    fun isEmpty(doc: JsonElement): Boolean = toMarkup(doc).isBlank()

    /* The document as markup ------------------------------------------------------ */

    private fun inline(content: List<JsonObject>): String = content.joinToString("") { run ->
        val text = run.string("text") ?: ""
        val marks = run.list("marks")
        var out = text
        marks.firstOrNull { it.string("type") == "link" }?.string("href")?.let { out = "[$out]($it)" }
        if (marks.any { it.string("type") == "italic" }) out = "*$out*"
        if (marks.any { it.string("type") == "bold" }) out = "**$out**"
        out
    }

    fun toMarkup(doc: JsonElement): String = blocks(doc).mapNotNull { block ->
        when (block.string("type")) {
            "paragraph" -> inline(block.list("content"))
            "heading" -> "#".repeat(((block["level"] as? JsonPrimitive)?.intOrNull ?: 2).coerceIn(1, 3)) + " " + inline(block.list("content"))
            "list" -> {
                val ordered = (block["ordered"] as? JsonPrimitive)?.booleanOrNull == true
                block.list("items").mapIndexed { index, item ->
                    val words = item.list("content").joinToString(" ") { inline(it.list("content")) }
                    (if (ordered) "${index + 1}. " else "- ") + words
                }.joinToString("\n")
            }
            "quote" -> "> " + block.list("content").joinToString(" ") { inline(it.list("content")) }
            else -> null
        }
    }.filter { it.isNotBlank() }.joinToString("\n\n")

    /** The plain words of the notes, for a count or a search. */
    fun plain(doc: JsonElement): String = toMarkup(doc).replace(Regex("[*#\\[\\]]|\\(/[^)]*\\)|^- |^\\d+\\. ", RegexOption.MULTILINE), "")

    /* Markup as the document ------------------------------------------------------ */

    private val RUN = Regex("""\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)]\((\S+?)\)""")

    private fun text(value: String, marks: List<JsonObject>): JsonObject = buildJsonObject {
        put("type", "text")
        put("text", value)
        if (marks.isNotEmpty()) put("marks", JsonArray(marks))
    }

    private fun mark(type: String, href: String? = null): JsonObject = buildJsonObject {
        put("type", type)
        if (href != null) put("href", href)
    }

    /** One line's runs: plain words, bold, italic and links. */
    fun runs(line: String): JsonArray = buildJsonArray {
        var at = 0
        for (match in RUN.findAll(line)) {
            if (match.range.first > at) add(text(line.substring(at, match.range.first), emptyList()))
            val (bold, italic, label, href) = match.destructured
            when {
                bold.isNotEmpty() -> add(text(bold, listOf(mark("bold"))))
                italic.isNotEmpty() -> add(text(italic, listOf(mark("italic"))))
                else -> add(text(label, listOf(mark("link", href))))
            }
            at = match.range.last + 1
        }
        if (at < line.length) add(text(line.substring(at), emptyList()))
    }

    private fun paragraph(line: String): JsonObject = buildJsonObject {
        put("type", "paragraph")
        put("content", runs(line))
    }

    private val ITEM = Regex("""^(?:- |\* |(\d+)\. )(.*)$""")

    fun fromMarkup(markup: String): JsonObject {
        val blocks = mutableListOf<JsonObject>()
        val paragraphs = markup.replace("\r\n", "\n").split(Regex("\n\\s*\n")).map { it.trim() }.filter { it.isNotEmpty() }
        for (chunk in paragraphs) {
            val lines = chunk.lines().map { it.trim() }.filter { it.isNotEmpty() }
            var index = 0
            while (index < lines.size) {
                val line = lines[index]
                val heading = Regex("^(#{1,3}) (.*)$").find(line)
                val item = ITEM.find(line)
                when {
                    heading != null -> {
                        blocks += buildJsonObject {
                            put("type", "heading")
                            put("level", heading.groupValues[1].length)
                            put("content", runs(heading.groupValues[2]))
                        }
                        index += 1
                    }
                    item != null -> {
                        val ordered = item.groupValues[1].isNotEmpty()
                        val items = mutableListOf<JsonObject>()
                        while (index < lines.size) {
                            val next = ITEM.find(lines[index]) ?: break
                            if (next.groupValues[1].isNotEmpty() != ordered) break
                            items += buildJsonObject {
                                put("type", "listItem")
                                put("content", JsonArray(listOf(paragraph(next.groupValues[2]))))
                            }
                            index += 1
                        }
                        blocks += buildJsonObject {
                            put("type", "list")
                            put("ordered", ordered)
                            put("items", JsonArray(items))
                        }
                    }
                    else -> {
                        // Lines that follow each other without a blank line are one paragraph.
                        val words = mutableListOf<String>()
                        while (index < lines.size && Regex("^(#{1,3}) ").find(lines[index]) == null && ITEM.find(lines[index]) == null) {
                            words += lines[index]
                            index += 1
                        }
                        blocks += paragraph(words.joinToString(" "))
                    }
                }
            }
        }
        return buildJsonObject {
            put("format", FORMAT)
            put("blocks", JsonArray(blocks))
        }
    }
}
