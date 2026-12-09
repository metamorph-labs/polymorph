// Android has no RichTextInput, so a page is written as plain text in a
// Textarea, in the markup the web seed is written in. This file turns a
// document into that text and the text back into a document.
//
// A block is divided from the next by an empty line. `# `, `## ` and `### `
// start a heading, `- ` a bulleted item, `1. ` a numbered one, `> ` a quote and
// a fence of three backticks a code block with its language (`table` for a
// table). In a line: `**bold**`, `*italic*`, `` `code` ``, `[words](address)`,
// `@` and a person's name for a mention, and `[2]` for the page's second
// source. Comment anchors are not written in the text: publishing finds each
// thread's words again (`Doc.annotateQuote`).

package dev.polymorph.examples.brindle

import dev.polymorph.examples.brindle.Doc.list
import dev.polymorph.examples.brindle.Doc.str
import dev.polymorph.examples.brindle.Doc.type
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put

object Markup {
    /* Writing the text ------------------------------------------------------------ */

    private fun marksOf(node: JsonObject): List<JsonObject> = node.list("marks")

    private fun inline(content: List<JsonObject>, sources: List<Source>): String = content.joinToString("") { node ->
        when (node.type()) {
            "text" -> {
                val text = node.str("text") ?: ""
                val marks = marksOf(node)
                val types = marks.map { it.type() }
                val link = marks.firstOrNull { it.type() == "link" }?.str("href")
                var out = when {
                    "code" in types -> "`$text`"
                    "bold" in types -> "**$text**"
                    "italic" in types -> "*$text*"
                    else -> text
                }
                if (link != null) out = "[$out]($link)"
                out
            }
            "entity" -> when (node.str("kind")) {
                "cite" -> sources.indexOfFirst { it.id == node.str("id") }.takeIf { it >= 0 }?.let { "[${it + 1}]" } ?: ""
                else -> node.str("label") ?: ""
            }
            "break" -> "\n"
            else -> ""
        }
    }

    private fun block(block: JsonObject, sources: List<Source>): String = when (block.type()) {
        "heading" -> "#".repeat((block["level"] as? JsonPrimitive)?.intOrNull ?: 1) + " " + inline(block.list("content"), sources)
        "paragraph" -> inline(block.list("content"), sources)
        "codeBlock" -> "```" + (block.str("language") ?: "") + "\n" + (block.str("text") ?: "") + "\n```"
        "blockquote" -> block.list("content").joinToString("\n>\n") { inner -> block(inner, sources).split("\n").joinToString("\n") { "> $it" } }
        "list" -> {
            val ordered = (block["ordered"] as? JsonPrimitive)?.contentOrNull == "true"
            block.list("items").mapIndexed { index, item ->
                val mark = if (ordered) "${index + 1}. " else "- "
                mark + item.list("content").joinToString(" ") { block(it, sources) }
            }.joinToString("\n")
        }
        else -> ""
    }

    /** The document as the text a person edits. */
    fun text(doc: JsonObject, sources: List<Source>): String = Doc.blocks(doc).joinToString("\n\n") { block(it, sources) }

    /* Reading the text ------------------------------------------------------------ */

    private fun textNode(text: String, marks: List<JsonObject> = emptyList()) = buildJsonObject {
        put("type", "text")
        put("text", text)
        if (marks.isNotEmpty()) put("marks", JsonArray(marks))
    }

    private fun mark(type: String) = buildJsonObject { put("type", type) }

    private fun linkMark(href: String) = buildJsonObject {
        put("type", "link")
        put("href", href)
    }

    private fun entity(kind: String, id: String, label: String) = buildJsonObject {
        put("type", "entity")
        put("kind", kind)
        put("id", id)
        put("label", label)
    }

    private val BOLD = Regex("""^\*\*([^*]+)\*\*""")
    private val ITALIC = Regex("""^\*([^*\s][^*]*)\*""")
    private val CODE = Regex("""^`([^`]+)`""")
    private val LINK = Regex("""^\[([^\]]+)\]\(([^)\s]+)\)""")
    private val CITE = Regex("""^\[(\d+)\]""")

    /**
     * A line's inline content. A mention is `@` and a person's whole name or first name, the whole
     * name read first; a citation is a number in brackets that names one of the page's sources.
     */
    fun inline(line: String, people: List<Person>, sources: List<Source>, marks: List<JsonObject> = emptyList()): List<JsonObject> {
        val out = mutableListOf<JsonObject>()
        val plain = StringBuilder()
        fun flush() {
            if (plain.isNotEmpty()) out += textNode(plain.toString(), marks)
            plain.clear()
        }
        val names = people.flatMap { listOf(it.name to it, it.firstName to it) }.sortedByDescending { it.first.length }
        var at = 0
        while (at < line.length) {
            val rest = line.substring(at)
            val link = LINK.find(rest)
            val bold = BOLD.find(rest)
            val code = CODE.find(rest)
            val italic = if (bold == null) ITALIC.find(rest) else null
            val cite = CITE.find(rest)?.takeIf { (it.groupValues[1].toIntOrNull() ?: 0) in 1..sources.size }
            val mention = if (rest.startsWith("@") && (at == 0 || !line[at - 1].isLetterOrDigit())) {
                names.firstOrNull { (name, _) -> rest.startsWith("@$name") && rest.getOrNull(name.length + 1)?.isLetterOrDigit() != true }
            } else {
                null
            }
            when {
                link != null -> {
                    flush()
                    out += inline(link.groupValues[1], people, sources, marks + linkMark(link.groupValues[2]))
                    at += link.value.length
                }
                code != null -> {
                    flush()
                    out += textNode(code.groupValues[1], marks + mark("code"))
                    at += code.value.length
                }
                bold != null -> {
                    flush()
                    out += textNode(bold.groupValues[1], marks + mark("bold"))
                    at += bold.value.length
                }
                italic != null -> {
                    flush()
                    out += textNode(italic.groupValues[1], marks + mark("italic"))
                    at += italic.value.length
                }
                cite != null -> {
                    flush()
                    val index = cite.groupValues[1].toInt()
                    out += entity("cite", sources[index - 1].id, "[$index]")
                    at += cite.value.length
                }
                mention != null -> {
                    flush()
                    out += entity("person", mention.second.id, "@${mention.second.name}")
                    at += mention.first.length + 1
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

    private fun paragraph(text: String, people: List<Person>, sources: List<Source>) = buildJsonObject {
        put("type", "paragraph")
        put("content", JsonArray(inline(text, people, sources)))
    }

    private val HEADING = Regex("""^(#{1,3}) (.+)$""")
    private val ORDERED = Regex("""^\d+\. """)
    private val STARTS_BLOCK = Regex("""^(#{1,3} |- |\d+\. |> |```)""")

    private fun blocks(source: String, people: List<Person>, sources: List<Source>): List<JsonElement> {
        val out = mutableListOf<JsonElement>()
        val lines = source.replace("\r\n", "\n").trim('\n').trimEnd().split("\n")
        var index = 0
        while (index < lines.size) {
            val line = lines[index]
            if (line.isBlank()) {
                index += 1
                continue
            }
            if (line.startsWith("```")) {
                val language = line.removePrefix("```").trim()
                val code = mutableListOf<String>()
                index += 1
                while (index < lines.size && !lines[index].startsWith("```")) {
                    code += lines[index]
                    index += 1
                }
                index += 1
                out += buildJsonObject {
                    put("type", "codeBlock")
                    put("text", code.joinToString("\n"))
                    if (language.isNotEmpty()) put("language", language)
                }
                continue
            }
            val heading = HEADING.find(line)
            if (heading != null) {
                out += buildJsonObject {
                    put("type", "heading")
                    put("level", heading.groupValues[1].length)
                    put("content", JsonArray(inline(heading.groupValues[2].trim(), people, sources)))
                }
                index += 1
                continue
            }
            val bulleted = line.startsWith("- ")
            if (bulleted || ORDERED.containsMatchIn(line)) {
                val mark = if (bulleted) Regex("^- ") else ORDERED
                val items = mutableListOf<String>()
                while (index < lines.size && mark.containsMatchIn(lines[index])) {
                    items += lines[index].replaceFirst(mark, "")
                    index += 1
                }
                out += buildJsonObject {
                    put("type", "list")
                    put("ordered", !bulleted)
                    put(
                        "items",
                        buildJsonArray {
                            items.forEach { item ->
                                add(
                                    buildJsonObject {
                                        put("type", "listItem")
                                        put("content", JsonArray(listOf(paragraph(item.trim(), people, sources))))
                                    },
                                )
                            }
                        },
                    )
                }
                continue
            }
            if (line.startsWith(">")) {
                val quoted = mutableListOf<String>()
                while (index < lines.size && lines[index].startsWith(">")) {
                    quoted += lines[index].replaceFirst(Regex("^> ?"), "")
                    index += 1
                }
                out += buildJsonObject {
                    put("type", "blockquote")
                    put("content", JsonArray(blocks(quoted.joinToString("\n"), people, sources)))
                }
                continue
            }
            // The first line is the paragraph's even when it looks like a block's start that is
            // not one, such as `#` with no words after it.
            val text = mutableListOf(line.trim())
            index += 1
            while (index < lines.size && lines[index].isNotBlank() && !STARTS_BLOCK.containsMatchIn(lines[index])) {
                text += lines[index].trim()
                index += 1
            }
            out += paragraph(text.joinToString(" "), people, sources)
        }
        return out
    }

    /** The document a person's text stands for. */
    fun document(text: String, people: List<Person>, sources: List<Source>): JsonObject = Doc.of(blocks(text, people, sources))
}
