// A description or a comment is a rich-text document (`polymorph-rich-text/1`).
// Android has no RichTextInput, so a person writes it as plain text in a
// Textarea. This file turns a document into that text and the text back into a
// document: a line starting `# ` is a heading, `- ` or `1. ` a list item, `> `
// a quote, a fence of three backticks a code block, `**bold**` and `` `code` ``
// marks, `@Name` a mention of a teammate and an issue's key a link to it.

package dev.polymorph.examples.cairn

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

object RichText {
    const val FORMAT = "polymorph-rich-text/1"

    fun document(blocks: List<JsonElement>): JsonObject = buildJsonObject {
        put("format", FORMAT)
        put("blocks", JsonArray(blocks))
    }

    fun empty(): JsonObject = document(emptyList())

    private fun JsonElement.obj(): JsonObject? = this as? JsonObject

    private fun JsonObject.type(): String = this["type"]?.jsonPrimitive?.contentOrNull ?: ""

    private fun JsonObject.items(key: String): List<JsonObject> =
        (this[key] as? JsonArray)?.mapNotNull { it.obj() } ?: emptyList()

    private fun blocks(doc: JsonElement): List<JsonObject> = doc.obj()?.items("blocks") ?: emptyList()

    fun isEmpty(doc: JsonElement): Boolean = plainText(doc).isBlank()

    /* Reading ------------------------------------------------------------------ */

    private fun inlineText(content: List<JsonObject>, marked: Boolean): String = content.joinToString("") { node ->
        when (node.type()) {
            "text" -> {
                val text = node["text"]?.jsonPrimitive?.contentOrNull ?: ""
                val marks = node.items("marks").map { it.type() }
                when {
                    !marked -> text
                    "code" in marks -> "`$text`"
                    "bold" in marks -> "**$text**"
                    else -> text
                }
            }
            "entity" -> node["label"]?.jsonPrimitive?.contentOrNull ?: ""
            "break" -> "\n"
            else -> ""
        }
    }

    private fun blockText(block: JsonObject, marked: Boolean): List<String> = when (block.type()) {
        "paragraph" -> listOf(inlineText(block.items("content"), marked))
        "heading" -> listOf((if (marked) "# " else "") + inlineText(block.items("content"), marked))
        "blockquote" -> block.items("content").flatMap { blockText(it, marked) }.map { if (marked) "> $it" else it }
        "codeBlock" -> {
            val text = block["text"]?.jsonPrimitive?.contentOrNull ?: ""
            if (marked) listOf("```\n$text\n```") else listOf(text)
        }
        "list" -> {
            val ordered = block["ordered"]?.jsonPrimitive?.contentOrNull == "true"
            block.items("items").mapIndexed { index, item ->
                val text = item.items("content").flatMap { blockText(it, marked) }.joinToString(" ")
                when {
                    !marked -> text
                    ordered -> "${index + 1}. $text"
                    else -> "- $text"
                }
            }
        }
        else -> emptyList()
    }

    /** The words of a document, one block a line, with nothing to mark the formatting. */
    fun plainText(doc: JsonElement): String = blocks(doc).flatMap { blockText(it, marked = false) }.joinToString("\n")

    /** The document as the text a person edits: each block a paragraph of its own, marked as it is written. */
    fun editable(doc: JsonElement): String {
        val out = StringBuilder()
        var previousList = false
        for (block in blocks(doc)) {
            val isList = block.type() == "list"
            if (out.isNotEmpty()) out.append(if (isList && previousList) "\n" else "\n\n")
            out.append(blockText(block, marked = true).joinToString("\n"))
            previousList = isList
        }
        return out.toString()
    }

    /** The ids of the people a document mentions. */
    fun mentions(doc: JsonElement): Set<String> {
        val found = mutableSetOf<String>()
        fun walk(element: JsonElement) {
            when (element) {
                is JsonObject -> {
                    if (element.type() == "entity" && element["kind"]?.jsonPrimitive?.contentOrNull == "user") {
                        element["id"]?.jsonPrimitive?.contentOrNull?.let(found::add)
                    }
                    element.values.forEach(::walk)
                }
                is JsonArray -> element.forEach(::walk)
                else -> Unit
            }
        }
        walk(doc)
        return found
    }

    /* Writing ------------------------------------------------------------------ */

    private fun text(text: String, mark: String? = null) = buildJsonObject {
        put("type", "text")
        put("text", text)
        if (mark != null) put("marks", buildJsonArray { add(buildJsonObject { put("type", mark) }) })
    }

    private fun entity(kind: String, id: String, label: String) = buildJsonObject {
        put("type", "entity")
        put("kind", kind)
        put("id", id)
        put("label", label)
    }

    private val issueKey = Regex("""\b([A-Z]{2,5})-(\d+)\b""")

    /**
     * A line's inline content: marks, mentions and issue keys. A mention is the person's whole
     * name or their first name after `@`; a key is linked only when the issue exists.
     */
    fun inline(line: String, people: List<Person>, issueIds: Set<String>): List<JsonObject> {
        val out = mutableListOf<JsonObject>()
        val plain = StringBuilder()
        fun flush() {
            if (plain.isNotEmpty()) out += text(plain.toString())
            plain.clear()
        }
        // Whole names first, so "@Omar Haddadin" is not read as "@Omar" and a stray word.
        val names = people.flatMap { listOf(it.name to it, it.firstName to it) }.sortedByDescending { it.first.length }
        var at = 0
        while (at < line.length) {
            val rest = line.substring(at)
            val bold = Regex("""^\*\*([^*]+)\*\*""").find(rest)
            val code = Regex("""^`([^`]+)`""").find(rest)
            val mention = if (rest.startsWith("@")) {
                names.firstOrNull { (name, _) ->
                    rest.startsWith("@$name", ignoreCase = true) &&
                        rest.getOrNull(name.length + 1)?.isLetterOrDigit() != true
                }
            } else {
                null
            }
            val key = issueKey.find(rest)?.takeIf { it.range.first == 0 && it.value in issueIds }
            val wordStart = at == 0 || !line[at - 1].isLetterOrDigit()
            when {
                bold != null -> {
                    flush()
                    out += text(bold.groupValues[1], "bold")
                    at += bold.value.length
                }
                code != null -> {
                    flush()
                    out += text(code.groupValues[1], "code")
                    at += code.value.length
                }
                mention != null -> {
                    flush()
                    out += entity("user", mention.second.id, "@${mention.second.name}")
                    at += mention.first.length + 1
                }
                key != null && wordStart -> {
                    flush()
                    out += entity("issue", key.value, key.value)
                    at += key.value.length
                }
                else -> {
                    plain.append(line[at])
                    at += 1
                }
            }
        }
        flush()
        return out
    }

    private fun paragraph(line: String, people: List<Person>, issueIds: Set<String>) = buildJsonObject {
        put("type", "paragraph")
        put("content", JsonArray(inline(line, people, issueIds)))
    }

    /** The document a person's text stands for. Blank lines separate paragraphs. */
    fun fromText(source: String, people: List<Person>, issueIds: Set<String>): JsonObject {
        val blocks = mutableListOf<JsonElement>()
        val lines = source.replace("\r\n", "\n").split("\n")
        var at = 0
        val paragraph = mutableListOf<String>()
        fun flushParagraph() {
            if (paragraph.isNotEmpty()) blocks += paragraph(paragraph.joinToString(" ") { it.trim() }, people, issueIds)
            paragraph.clear()
        }
        val ordered = Regex("""^\d+\.\s+(.*)$""")
        while (at < lines.size) {
            val line = lines[at]
            val trimmed = line.trim()
            when {
                trimmed.isEmpty() -> {
                    flushParagraph()
                    at += 1
                }
                trimmed.startsWith("```") -> {
                    flushParagraph()
                    val code = mutableListOf<String>()
                    at += 1
                    while (at < lines.size && !lines[at].trim().startsWith("```")) {
                        code += lines[at]
                        at += 1
                    }
                    at += 1
                    blocks += buildJsonObject {
                        put("type", "codeBlock")
                        put("text", code.joinToString("\n"))
                    }
                }
                trimmed.startsWith("# ") -> {
                    flushParagraph()
                    blocks += buildJsonObject {
                        put("type", "heading")
                        put("level", 1)
                        put("content", JsonArray(inline(trimmed.removePrefix("# ").trim(), people, issueIds)))
                    }
                    at += 1
                }
                trimmed.startsWith("> ") -> {
                    flushParagraph()
                    val quoted = mutableListOf<String>()
                    while (at < lines.size && lines[at].trim().startsWith(">")) {
                        quoted += lines[at].trim().removePrefix(">").trim()
                        at += 1
                    }
                    blocks += buildJsonObject {
                        put("type", "blockquote")
                        put("content", JsonArray(listOf(paragraph(quoted.joinToString(" "), people, issueIds))))
                    }
                }
                trimmed.startsWith("- ") || ordered.matches(trimmed) -> {
                    flushParagraph()
                    val isOrdered = ordered.matches(trimmed)
                    val items = mutableListOf<String>()
                    while (at < lines.size) {
                        val item = lines[at].trim()
                        val text = when {
                            !isOrdered && item.startsWith("- ") -> item.removePrefix("- ")
                            isOrdered && ordered.matches(item) -> ordered.find(item)!!.groupValues[1]
                            else -> null
                        } ?: break
                        items += text
                        at += 1
                    }
                    blocks += buildJsonObject {
                        put("type", "list")
                        put("ordered", isOrdered)
                        put(
                            "items",
                            JsonArray(
                                items.map { item ->
                                    buildJsonObject {
                                        put("type", "listItem")
                                        put("content", JsonArray(listOf(paragraph(item.trim(), people, issueIds))))
                                    }
                                },
                            ),
                        )
                    }
                }
                else -> {
                    paragraph += line
                    at += 1
                }
            }
        }
        flushParagraph()
        return document(blocks)
    }
}
