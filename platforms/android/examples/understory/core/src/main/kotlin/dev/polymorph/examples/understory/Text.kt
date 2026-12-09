// Text, read and written. A reply streams in tokens, and a table and a chart are
// held as comma-separated rows, so each has a reader and a writer here. The rules
// are the web app's (`apps/research/src/logic/text.ts`).

package dev.polymorph.examples.understory

object TextKit {
    private val TOKEN = Regex("""\S+\s*|\s+""")
    private val SENTENCE = Regex("""[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$""")
    private val WORD = Regex("""[\p{L}\p{N}][\p{L}\p{N}'’-]*""")

    /** A text cut into the pieces it streams in: each word with the space after it. */
    fun tokens(text: String): List<String> = TOKEN.findAll(text).map { it.value }.toList()

    /** A text's sentences. A sentence ends at a full stop, a question mark or an exclamation mark. */
    fun sentences(text: String): List<String> = SENTENCE.findAll(text).map { it.value.trim() }.filter { it.isNotEmpty() }.toList()

    /** A text cut to a length at a word, with an ellipsis when it was cut. */
    fun clip(text: String, limit: Int): String {
        if (text.length <= limit) return text
        val cut = text.take(limit)
        val space = cut.lastIndexOf(' ')
        return (if (space > limit / 2) cut.take(space) else cut).trimEnd(' ', ',', ';', ':', '\n', '\t') + "…"
    }

    /** How many words a text holds. */
    fun wordCount(text: String): Int = WORD.findAll(text).count()

    /** A text cut into pieces of a few characters, for a screen spec, whose words are short. */
    fun chunks(text: String, size: Int): List<String> = text.chunked(size)

    /** A text's lines, each with its line break. */
    fun lines(text: String): List<String> = Regex("""[^\n]*\n|[^\n]+$""").findAll(text).map { it.value }.filter { it.isNotEmpty() }.toList()

    /* Comma-separated rows --------------------------------------------------- */

    data class Sheet(val columns: List<String>, val rows: List<List<String>>, val numeric: List<Boolean>)

    private fun readRow(line: String): List<String> {
        val out = mutableListOf<String>()
        val cell = StringBuilder()
        var quoted = false
        var index = 0
        while (index < line.length) {
            val char = line[index]
            if (quoted) {
                if (char == '"' && line.getOrNull(index + 1) == '"') {
                    cell.append('"')
                    index += 1
                } else if (char == '"') {
                    quoted = false
                } else {
                    cell.append(char)
                }
            } else if (char == '"') {
                quoted = true
            } else if (char == ',') {
                out += cell.toString().trim()
                cell.clear()
            } else {
                cell.append(char)
            }
            index += 1
        }
        out += cell.toString().trim()
        return out
    }

    fun isNumber(value: String): Boolean = value.isNotEmpty() && value.toDoubleOrNull()?.isFinite() == true

    /**
     * Comma-separated text as a sheet. The first line names the columns. While the text is still
     * arriving, `streaming` leaves out a last line that has not ended, so a half-written row is
     * never drawn.
     */
    fun readSheet(text: String, streaming: Boolean = false): Sheet {
        val lines = text.split("\n").toMutableList()
        if (streaming && !text.endsWith("\n")) lines.removeAt(lines.lastIndex)
        val kept = lines.filter { it.isNotBlank() }
        val head = kept.firstOrNull() ?: return Sheet(emptyList(), emptyList(), emptyList())
        val columns = readRow(head)
        val rows = kept.drop(1).map { line ->
            val row = readRow(line)
            columns.indices.map { row.getOrElse(it) { "" } }
        }
        val numeric = columns.indices.map { index -> rows.isNotEmpty() && rows.all { isNumber(it.getOrElse(index) { "" }) } }
        return Sheet(columns, rows, numeric)
    }

    private fun writeCell(value: String): String =
        if (value.any { it == '"' || it == ',' || it == '\n' }) "\"${value.replace("\"", "\"\"")}\"" else value

    /** A sheet as comma-separated text, each row ended by a line break. */
    fun writeSheet(columns: List<String>, rows: List<List<String>>): String =
        (listOf(columns) + rows).joinToString("") { row -> row.joinToString(",") { writeCell(it) } + "\n" }

    /** A number as JavaScript writes it: no fraction for a whole number. */
    fun number(value: Double): String =
        if (value == Math.floor(value) && !value.isInfinite() && kotlin.math.abs(value) < 1e15) value.toLong().toString() else value.toString()
}

/** A text file the person adds, made into a source (`apps/research/src/parts/Composer.tsx`). */
object Uploads {
    const val MAX_BYTES = 500L * 1024
    val EXTENSIONS = setOf("txt", "md", "csv", "json", "log")
    const val ACCEPT = ".txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json"

    /** The paragraphs of a text: its blank-line blocks, or its lines when it has one block. */
    fun paragraphsOf(text: String): List<String> {
        val blocks = text.split(Regex("""\n\s*\n""")).map { it.replace(Regex("""\s+"""), " ").trim() }.filter { it.isNotEmpty() }
        if (blocks.size > 1) return blocks
        return text.split('\n').map { it.trim() }.filter { it.isNotEmpty() }
    }

    fun isText(name: String, type: String): Boolean =
        name.substringAfterLast('.', "").lowercase() in EXTENSIONS || type.startsWith("text/") || type == "application/json"

    fun source(id: String, projectId: String, name: String, author: String, at: java.time.Instant, paragraphs: List<String>): Source = Source(
        id = id,
        projectId = projectId,
        title = name.replace(Regex("""\.[A-Za-z0-9]+$"""), ""),
        kind = SourceKind.Upload,
        author = author,
        published = java.time.format.DateTimeFormatter.ofPattern("MMMM yyyy", java.util.Locale.UK).format(at.atZone(java.time.ZoneId.systemDefault())),
        origin = name,
        addedAt = at,
        paragraphs = paragraphs,
    )
}
