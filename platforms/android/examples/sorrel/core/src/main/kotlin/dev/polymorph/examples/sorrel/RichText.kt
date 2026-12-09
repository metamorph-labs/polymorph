// The rich-text document a message's body is (`polymorph-rich-text/1`), read
// and written as a JSON tree: plain text from a document, a document from the
// plain text a person types, and the one line a list row shows.

package dev.polymorph.examples.sorrel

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

    /**
     * A document from typed text, as the engine's `richTextFromText` makes one: a blank line ends
     * a paragraph, and a single newline is a line break inside it.
     */
    fun fromText(text: String): JsonElement {
        val paragraphs = mutableListOf<List<String>>()
        var lines = mutableListOf<String>()
        for (line in text.split(Regex("\r\n?|\n"))) {
            if (line.isBlank()) {
                if (lines.isNotEmpty()) paragraphs += lines
                lines = mutableListOf()
            } else {
                lines += line
            }
        }
        if (lines.isNotEmpty()) paragraphs += lines
        return buildJsonObject {
            put("format", FORMAT)
            put(
                "blocks",
                buildJsonArray {
                    for (paragraph in paragraphs) {
                        add(
                            buildJsonObject {
                                put("type", "paragraph")
                                put(
                                    "content",
                                    buildJsonArray {
                                        paragraph.forEachIndexed { index, line ->
                                            if (index > 0) add(buildJsonObject { put("type", "break") })
                                            add(
                                                buildJsonObject {
                                                    put("type", "text")
                                                    put("text", line)
                                                },
                                            )
                                        }
                                    },
                                )
                            },
                        )
                    }
                },
            )
        }
    }

    /** The document's words: blocks a blank line apart, a list's items one a line. */
    fun plainText(document: JsonElement): String =
        blocks(document).joinToString("\n\n") { block(it) }.trim()

    /** One line of the document's words, at most `length` long, cut at a word's edge. */
    fun excerpt(document: JsonElement, length: Int): String {
        val flat = plainText(document).replace(Regex("\\s+"), " ").trim()
        if (flat.length <= length) return flat
        val cut = flat.take(length)
        val edge = cut.lastIndexOf(' ').takeIf { it > length / 2 } ?: cut.length
        return cut.take(edge).trimEnd() + "…"
    }

    fun isEmpty(document: JsonElement): Boolean = plainText(document).isBlank()

    private fun blocks(document: JsonElement): List<JsonObject> =
        ((document as? JsonObject)?.get("blocks") as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()

    private fun block(block: JsonObject): String = when (block.type()) {
        "list" -> {
            val ordered = (block["ordered"] as? JsonPrimitive)?.contentOrNull == "true"
            val start = (block["start"] as? JsonPrimitive)?.contentOrNull?.toIntOrNull() ?: 1
            (block["items"] as? JsonArray).orEmpty().mapIndexed { index, item ->
                val words = ((item as? JsonObject)?.get("content") as? JsonArray).orEmpty()
                    .mapNotNull { it as? JsonObject }
                    .joinToString(" ") { block(it) }
                if (ordered) "${start + index}. $words" else "- $words"
            }.joinToString("\n")
        }
        else -> inline((block["content"] as? JsonArray).orEmpty())
    }

    private fun inline(content: List<JsonElement>): String = buildString {
        for (node in content.mapNotNull { it as? JsonObject }) {
            when (node.type()) {
                "text" -> append(node["text"]?.jsonPrimitive?.contentOrNull.orEmpty())
                "break" -> append('\n')
                else -> append(inline((node["content"] as? JsonArray).orEmpty()))
            }
        }
    }

    private fun JsonObject.type(): String? = (this["type"] as? JsonPrimitive)?.contentOrNull
}
