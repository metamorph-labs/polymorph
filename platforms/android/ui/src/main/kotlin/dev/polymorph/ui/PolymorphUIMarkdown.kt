// Markdown's parser: the web's (`packages/engine/src/markdown/parse.ts`),
// written here in Kotlin, so a reply draws the same tree on every platform.
// Small and tolerant: the source is a model's reply that is usually still
// arriving, so the parser never throws, and an unfinished construct is the text
// received so far: an open fence is a code block of what has arrived, and an
// unmatched `**` is two asterisks. The tree names kinds (a heading, a list, a
// code block) and never an element or a style. Raw HTML is text.
//
// The grammar is the CommonMark core models write: headings, paragraphs,
// fenced code, block quotes, lists nested by indentation, pipe tables,
// thematic breaks, and the inline set (code spans, emphasis, strikethrough,
// links, images, autolinks, hard breaks), with `[n]` a citation mark when the
// reply has `n` sources. Setext headings are read for `===` only; a line of
// `---` is always a rule. `MarkdownSyntaxTest` holds it to the web's tests.
//
// The source may be hostile, because a reply can repeat text another person
// wrote. So the time a parse takes grows with the length of the source, and
// nesting and the cells a table adds have the web's limits (`NESTED_MOST`,
// `PADDED_MOST`).

package dev.polymorph.ui

/** An inline run of a paragraph, a heading or a table cell. */
sealed interface PMMarkdownInline {
    data class Text(val text: String) : PMMarkdownInline
    data class Code(val text: String) : PMMarkdownInline
    data class Strong(val children: List<PMMarkdownInline>) : PMMarkdownInline
    data class Em(val children: List<PMMarkdownInline>) : PMMarkdownInline
    data class Strike(val children: List<PMMarkdownInline>) : PMMarkdownInline
    data class Link(val href: String, val children: List<PMMarkdownInline>) : PMMarkdownInline
    /** The web's `image` node; named so that no call reads as Compose's `Image`, which only the foundation draws. */
    data class Picture(val alt: String, val src: String) : PMMarkdownInline
    data object Break : PMMarkdownInline
    data class Citation(val index: Int) : PMMarkdownInline
}

/** A table column's alignment, from its delimiter's colons. */
enum class PMMarkdownAlign { Start, Center, End }

/** A block of a reply. */
sealed interface PMMarkdownBlock {
    data class Paragraph(val children: List<PMMarkdownInline>) : PMMarkdownBlock
    data class Heading(val depth: Int, val children: List<PMMarkdownInline>) : PMMarkdownBlock
    data class Code(val lang: String, val text: String, val closed: Boolean) : PMMarkdownBlock
    data class Quote(val children: List<PMMarkdownBlock>) : PMMarkdownBlock
    data class Items(val ordered: Boolean, val start: Int, val items: List<List<PMMarkdownBlock>>) : PMMarkdownBlock
    data class Table(
        val align: List<PMMarkdownAlign?>,
        val header: List<List<PMMarkdownInline>>,
        val rows: List<List<List<PMMarkdownInline>>>,
    ) : PMMarkdownBlock
    data object Rule : PMMarkdownBlock
}

object PMMarkdownSyntax {
    // Each expression has one way to divide a run of characters among its parts, as the web's
    // have. A possessive quantifier (`*+`) gives nothing back, so a line that fails to match is
    // not tried at every division, and a repeated group does not deepen the stack.
    private val FENCE = Regex("""^ {0,3}(`{3,}+|~{3,}+)[ \t]*+([^`\s]*+)[^`]*+$""")
    private val FENCE_CLOSE = Regex("""^ {0,3}(`{3,}|~{3,})[ \t]*$""")
    private val HEADING = Regex("""^ {0,3}(#{1,6})(?:[ \t]++((?:.*?(?:[^ \t#\n\r\u0085\u2028\u2029]|#(?!#)))??))?(?:[ \t]*+#++)?[ \t]*+$""")
    private val RULE = Regex("""^ {0,3}(?:(?:-[ \t]*+){3,}+|(?:\*[ \t]*+){3,}+|(?:_[ \t]*+){3,}+)$""")
    private val SETEXT_H1 = Regex("""^ {0,3}=+[ \t]*$""")
    private val QUOTE = Regex("""^ {0,3}>[ ]?(.*)$""")
    private val LIST_ITEM = Regex("""^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+|$)(.*)$""")
    private val TABLE_DELIMITER = Regex("""^[ \t]*+(?:\|[ \t]*+)?:?-++:?[ \t]*+(?:\|[ \t]*+:?-++:?[ \t]*+)*+(?:\|[ \t]*+)?$""")
    private val BLANK = Regex("""^[ \t]*$""")
    private val DIGIT = Regex("""^\d""")
    private val LINE_ENDS = Regex("""\r\n?""")

    /** The blocks of `source`, `citations` being the number of sources a `[n]` may name. */
    fun parse(source: String, citations: Int = 0): List<PMMarkdownBlock> =
        blocks(source.replace(LINE_ENDS, NEWLINE).split(NEWLINE), citations)

    private fun blocks(lines: List<String>, citations: Int, depth: Int = 0): List<PMMarkdownBlock> {
        val blocks = mutableListOf<PMMarkdownBlock>()
        val paragraph = mutableListOf<String>()
        fun flush() {
            if (paragraph.isEmpty()) return
            blocks += PMMarkdownBlock.Paragraph(inlines(paragraph.joinToString(NEWLINE), citations))
            paragraph.clear()
        }

        var at = 0
        while (at < lines.size) {
            val line = lines[at]

            if (BLANK.matches(line)) {
                flush()
                at += 1
                continue
            }

            val fence = FENCE.find(line)
            if (fence != null) {
                flush()
                val marker = fence.groupValues[1]
                val lang = fence.groupValues[2]
                val body = mutableListOf<String>()
                var closed = false
                at += 1
                while (at < lines.size) {
                    val candidate = lines[at]
                    val close = FENCE_CLOSE.find(candidate)
                    if (close != null && close.groupValues[1][0] == marker[0] && close.groupValues[1].length >= marker.length) {
                        closed = true
                        at += 1
                        break
                    }
                    body += candidate
                    at += 1
                }
                blocks += PMMarkdownBlock.Code(lang, body.joinToString(NEWLINE), closed)
                continue
            }

            // Setext `===` turns the paragraph above it into a heading; no other setext form is read.
            if (paragraph.isNotEmpty() && SETEXT_H1.matches(line)) {
                val text = paragraph.joinToString(NEWLINE)
                paragraph.clear()
                blocks += PMMarkdownBlock.Heading(1, inlines(text, citations))
                at += 1
                continue
            }

            if (RULE.matches(line)) {
                flush()
                blocks += PMMarkdownBlock.Rule
                at += 1
                continue
            }

            val heading = HEADING.find(line)
            if (heading != null) {
                flush()
                blocks += PMMarkdownBlock.Heading(heading.groupValues[1].length, inlines(heading.groupValues[2], citations))
                at += 1
                continue
            }

            if (depth < NESTED_MOST && QUOTE.containsMatchIn(line)) {
                flush()
                val inner = mutableListOf<String>()
                while (at < lines.size) {
                    val quoted = QUOTE.find(lines[at]) ?: break
                    inner += quoted.groupValues[1]
                    at += 1
                }
                blocks += PMMarkdownBlock.Quote(blocks(inner, citations, depth + 1))
                continue
            }

            val item = if (depth < NESTED_MOST) LIST_ITEM.find(line) else null
            if (item != null && !(paragraph.isNotEmpty() && DIGIT.containsMatchIn(item.groupValues[2]) && item.groupValues[2] != FIRST_ORDERED)) {
                flush()
                val (list, next) = list(lines, at, citations, depth + 1)
                blocks += list
                at = next
                continue
            }

            if (PIPE in line && at + 1 < lines.size && TABLE_DELIMITER.matches(lines[at + 1])) {
                val header = splitRow(line)
                val align = splitRow(lines[at + 1]).map(::alignOf)
                if (header.size == align.size) {
                    flush()
                    val rows = mutableListOf<List<List<PMMarkdownInline>>>()
                    var padded = 0
                    at += 2
                    while (at < lines.size && PIPE in lines[at] && !BLANK.matches(lines[at])) {
                        val cells = splitRow(lines[at])
                        padded += maxOf(0, header.size - cells.size)
                        if (padded > PADDED_MOST) break
                        // A short row is padded and a long one trimmed: a table still
                        // being written has an unfinished last row.
                        rows += List(header.size) { column -> inlines(cells.getOrElse(column) { EMPTY }, citations) }
                        at += 1
                    }
                    blocks += PMMarkdownBlock.Table(align, header.map { inlines(it, citations) }, rows)
                    continue
                }
            }

            paragraph += line
            at += 1
        }

        flush()
        return blocks
    }

    /** `| a | b |` as `[a, b]`; an escaped pipe stays in its cell. */
    private fun splitRow(line: String): List<String> {
        val trimmed = line.trim().removePrefix(PIPE).removeSuffix(PIPE)
        val cells = mutableListOf<String>()
        val current = StringBuilder()
        var index = 0
        while (index < trimmed.length) {
            val character = trimmed[index]
            if (character == '\\' && trimmed.getOrNull(index + 1) == '|') {
                current.append('|')
                index += 1
            } else if (character == '|') {
                cells += current.toString().trim()
                current.clear()
            } else {
                current.append(character)
            }
            index += 1
        }
        cells += current.toString().trim()
        return cells
    }

    private fun alignOf(cell: String): PMMarkdownAlign? {
        val left = cell.startsWith(COLON)
        val right = cell.endsWith(COLON)
        return when {
            left && right -> PMMarkdownAlign.Center
            right -> PMMarkdownAlign.End
            left -> PMMarkdownAlign.Start
            else -> null
        }
    }

    /**
     * One list: every following item with the same marker kind and indent. An
     * item runs through every following line indented to its content column,
     * blank lines included while indented content follows them, so it can hold
     * a nested list, a fence or a second paragraph; each item is parsed again
     * as blocks.
     */
    private fun list(lines: List<String>, start: Int, citations: Int, depth: Int): Pair<PMMarkdownBlock, Int> {
        val first = LIST_ITEM.find(lines[start])!!
        val ordered = DIGIT.containsMatchIn(first.groupValues[2])
        val startNumber = if (ordered) first.groupValues[2].takeWhile { it.isDigit() }.toInt() else 1
        val indent = first.groupValues[1].length
        val items = mutableListOf<List<PMMarkdownBlock>>()

        var at = start
        while (at < lines.size) {
            val match = LIST_ITEM.find(lines[at]) ?: break
            if (match.groupValues[1].length != indent) break
            if (DIGIT.containsMatchIn(match.groupValues[2]) != ordered) break

            val marker = match.groupValues[2]
            val gap = match.groupValues[3].length
            val contentColumn = indent + marker.length + maxOf(1, minOf(gap, MAX_GAP))
            val body = mutableListOf(match.groupValues[4])
            at += 1

            while (at < lines.size) {
                val candidate = lines[at]
                if (BLANK.matches(candidate)) {
                    // A blank line belongs to the item only if indented content follows it.
                    val following = lines.getOrNull(at + 1)
                    if (following != null && leadingSpaces(following) >= contentColumn) {
                        body += EMPTY
                        at += 1
                        continue
                    }
                    break
                }
                if (leadingSpaces(candidate) >= contentColumn) {
                    body += candidate.substring(contentColumn)
                    at += 1
                    continue
                }
                // A lazy continuation: an unindented line that is not a new item joins the paragraph it follows.
                if (!LIST_ITEM.containsMatchIn(candidate) && body.isNotEmpty() && body.last() != EMPTY) {
                    body += candidate.trimStart()
                    at += 1
                    continue
                }
                break
            }

            items += blocks(body, citations, depth)

            // Blank lines between items belong to the list and do not end it.
            while (at < lines.size && BLANK.matches(lines[at])) {
                val following = lines.getOrNull(at + 1)
                if (following == null || !LIST_ITEM.containsMatchIn(following)) break
                at += 1
            }
        }
        return PMMarkdownBlock.Items(ordered, startNumber, items) to at
    }

    private fun leadingSpaces(line: String): Int = line.takeWhile { it == ' ' }.length

    /* Inlines ---------------------------------------------------------------- */

    private val ENTITIES = mapOf(
        "amp" to "&",
        "lt" to "<",
        "gt" to ">",
        "quot" to "\"",
        "apos" to "'",
        "nbsp" to " ",
    )

    private val BARE_URL = Regex("""https?://[^\s<>()]++(?:\([^\s<>()]*+\)[^\s<>()]*+)*+""")
    private val ESCAPABLE = Regex("""[\\`*_{}\[\]()#+\-.!~<>|]""")
    private val CITE = Regex("""\[(\d{1,3})]""")
    private val AUTOLINK = Regex("""<(https?://[^\s<>]+|mailto:[^\s<>]+)>""")
    private val ENTITY = Regex("""&(#\d{1,6}|#x[0-9a-f]{1,5}|[a-z]+);""", RegexOption.IGNORE_CASE)
    private val BEFORE_URL = Regex("""[\s(]""")
    private val SPACE = Regex("""\s""")
    private val WORD = Regex("""\w""")

    /**
     * The target if a link or a picture may point at it, or null: the engine's rule for an
     * address from content (`PMContentAddress`). A refused link draws as its text, and a refused
     * picture as its alternative text.
     */
    fun safeHref(raw: String): String? = PMContentAddress.check(raw)

    fun inlines(text: String, citations: Int = 0): List<PMMarkdownInline> = inlines(text, citations, 0)

    /** The inline run of `text`, `depth` being how many emphases and links it is inside. */
    private fun inlines(text: String, citations: Int, depth: Int): List<PMMarkdownInline> {
        // Read once for the whole text, so an opener that never closes does not scan to the end again.
        val pairs by lazy(LazyThreadSafetyMode.NONE) { Pairs(text) }
        val unclosed = mutableSetOf<String>()
        fun inside(inner: String): List<PMMarkdownInline> =
            if (depth < NESTED_MOST) inlines(inner, citations, depth + 1) else listOf(PMMarkdownInline.Text(inner))

        val nodes = mutableListOf<PMMarkdownInline>()
        val buffer = StringBuilder()
        fun flush() {
            if (buffer.isEmpty()) return
            nodes += PMMarkdownInline.Text(buffer.toString())
            buffer.clear()
        }

        var at = 0
        while (at < text.length) {
            val character = text[at]

            // Escapes: the next character is literal, whatever it is.
            if (character == '\\' && at + 1 < text.length) {
                val next = text[at + 1]
                if (next == '\n') {
                    flush()
                    nodes += PMMarkdownInline.Break
                    at += 2
                    continue
                }
                if (ESCAPABLE.matches(next.toString())) {
                    buffer.append(next)
                    at += 2
                    continue
                }
            }

            // A line break inside a paragraph: hard after two spaces, soft otherwise.
            if (character == '\n') {
                if (buffer.endsWith(TWO_SPACES)) {
                    val kept = buffer.trimEnd(' ')
                    buffer.clear()
                    buffer.append(kept)
                    flush()
                    nodes += PMMarkdownInline.Break
                } else {
                    buffer.append(' ')
                }
                at += 1
                continue
            }

            if (character == '`') {
                var run = 0
                while (text.getOrNull(at + run) == '`') run += 1
                val opener = BACKTICK.repeat(run)
                val close = text.indexOf(opener, at + run)
                if (close != -1 && text.getOrNull(close + run) != '`') {
                    flush()
                    nodes += PMMarkdownInline.Code(text.substring(at + run, close).replace('\n', ' ').trim())
                    at = close + run
                    continue
                }
                buffer.append(opener)
                at += run
                continue
            }

            if (character == '!' && text.getOrNull(at + 1) == '[') {
                val image = bracketed(text, at + 1, pairs)
                if (image != null) {
                    val src = safeHref(image.target)
                    if (src != null) {
                        flush()
                        nodes += PMMarkdownInline.Picture(image.label, src)
                    } else {
                        buffer.append(image.label)
                    }
                    at = image.end
                    continue
                }
            }

            if (character == '[') {
                val cite = CITE.matchAt(text, at)
                if (cite != null && text.getOrNull(at + cite.value.length) != '(') {
                    val index = cite.groupValues[1].toInt()
                    if (index in 1..citations) {
                        flush()
                        nodes += PMMarkdownInline.Citation(index)
                        at += cite.value.length
                        continue
                    }
                }
                val link = bracketed(text, at, pairs)
                if (link != null) {
                    val href = safeHref(link.target)
                    flush()
                    if (href != null) {
                        nodes += PMMarkdownInline.Link(href, inside(link.label))
                    } else {
                        nodes += inside(link.label)
                    }
                    at = link.end
                    continue
                }
            }

            if (character == '<') {
                val auto = AUTOLINK.matchAt(text, at)
                if (auto != null) {
                    val target = auto.groupValues[1]
                    val href = safeHref(target)
                    flush()
                    if (href != null) nodes += PMMarkdownInline.Link(href, listOf(PMMarkdownInline.Text(target))) else buffer.append(target)
                    at += auto.value.length
                    continue
                }
            }

            if (character == '&') {
                val entity = ENTITY.matchAt(text, at)
                if (entity != null) {
                    val name = entity.groupValues[1]
                    val decoded = when {
                        name.startsWith(HEX_ENTITY, ignoreCase = true) -> codePoint(name.substring(2).toInt(HEX))
                        name.startsWith(NUMBER_ENTITY) -> codePoint(name.substring(1).toInt())
                        else -> ENTITIES[name.lowercase()]
                    }
                    if (decoded != null) {
                        buffer.append(decoded)
                        at += entity.value.length
                        continue
                    }
                }
            }

            if (character == 'h' && (at == 0 || BEFORE_URL.matches(text[at - 1].toString()))) {
                val url = BARE_URL.matchAt(text, at)
                if (url != null) {
                    // Trailing prose punctuation belongs to the sentence, not the address.
                    val raw = url.value.trimEnd { it in PROSE_END }
                    val href = safeHref(raw)
                    if (href != null) {
                        flush()
                        nodes += PMMarkdownInline.Link(href, listOf(PMMarkdownInline.Text(raw)))
                        at += raw.length
                        continue
                    }
                }
            }

            val emphasis = emphasis(text, at, unclosed)
            if (emphasis != null) {
                flush()
                val inner = inside(text.substring(at + emphasis.marker.length, emphasis.close))
                nodes += when (emphasis.kind) {
                    Kind.Strong -> PMMarkdownInline.Strong(inner)
                    Kind.Em -> PMMarkdownInline.Em(inner)
                    Kind.Strike -> PMMarkdownInline.Strike(inner)
                }
                at = emphasis.close + emphasis.marker.length
                continue
            }

            buffer.append(character)
            at += 1
        }

        flush()
        return merged(nodes)
    }

    /** A code point as a string, a surrogate pair above the basic plane. */
    private fun codePoint(value: Int): String =
        if (value < SUPPLEMENTARY) {
            value.toChar().toString()
        } else {
            val offset = value - SUPPLEMENTARY
            charArrayOf((HIGH_SURROGATE + (offset shr SURROGATE_BITS)).toChar(), (LOW_SURROGATE + (offset and SURROGATE_MASK)).toChar()).concatToString()
        }

    private class Bracketed(val label: String, val target: String, val end: Int)

    /**
     * Where each `[` and `(` of a text closes, by its index: 0 where it never
     * does. Brackets and parentheses are each balanced by themselves, escapes skipped.
     */
    private class Pairs(text: String) {
        val brackets = IntArray(text.length)
        val parens = IntArray(text.length)

        init {
            val openBrackets = ArrayDeque<Int>()
            val openParens = ArrayDeque<Int>()
            var index = 0
            while (index < text.length) {
                when (text[index]) {
                    '\\' -> index += 1
                    '[' -> openBrackets.addLast(index)
                    '(' -> openParens.addLast(index)
                    ']' -> openBrackets.removeLastOrNull()?.let { brackets[it] = index }
                    ')' -> openParens.removeLastOrNull()?.let { parens[it] = index }
                }
                index += 1
            }
        }
    }

    /**
     * `[label](target "title")`, with balanced brackets, so a nested image or a
     * bracketed word in the label does not end it early. Null when it is
     * unfinished, as it is while streaming: its characters draw as text until
     * the closing parenthesis arrives.
     */
    private fun bracketed(text: String, open: Int, pairs: Pairs): Bracketed? {
        val close = pairs.brackets[open]
        if (close == 0 || text.getOrNull(close + 1) != '(') return null
        val end = pairs.parens[close + 1]
        if (end == 0) return null
        val inside = text.substring(close + 2, end).trim()
        // An optional quoted title is dropped: the vocabulary has no tooltip for it.
        val quote = inside.lastOrNull()
        val title = if (quote == '"' || quote == '\'') inside.lastIndexOf(quote, inside.length - 2) else -1
        val titled = title > 0 && SPACE.matches(inside[title - 1].toString())
        return Bracketed(text.substring(open + 1, close), if (titled) inside.substring(0, title).trim() else inside, end + 1)
    }

    private enum class Kind { Strong, Em, Strike }

    private class Emphasis(val marker: String, val kind: Kind, val close: Int)

    private val MARKERS = listOf(
        "**" to Kind.Strong,
        "__" to Kind.Strong,
        "~~" to Kind.Strike,
        "*" to Kind.Em,
        "_" to Kind.Em,
    )

    /**
     * The emphasis a delimiter run opens, when it closes somewhere after it, by
     * the flanking rule: an opener is not followed by whitespace, a closer not
     * preceded by it, and the underscore forms neither open nor close inside a
     * word, so `snake_case_name` is three words. An unclosed run is null and
     * draws as text, which is the streaming case.
     *
     * Whether a marker can close at a place does not depend on where it opened,
     * so once one opener finds no close no later one has one, and `unclosed`
     * keeps the marker so the rest of the text is not searched again.
     */
    private fun emphasis(text: String, at: Int, unclosed: MutableSet<String>): Emphasis? {
        for ((marker, kind) in MARKERS) {
            if (marker in unclosed || !text.startsWith(marker, at)) continue
            val after = text.getOrNull(at + marker.length)
            if (after == null || SPACE.matches(after.toString()) || after == marker[0]) continue
            if (marker[0] == '_' && at > 0 && WORD.matches(text[at - 1].toString())) continue

            var search = at + marker.length
            while (search < text.length) {
                val close = text.indexOf(marker, search)
                if (close == -1) break
                val before = text[close - 1]
                val following = text.getOrNull(close + marker.length)
                val flanks = !SPACE.matches(before.toString())
                val wordBound = marker[0] != '_' || following == null || !WORD.matches(following.toString())
                // The same character continuing the run makes a longer delimiter, not this one's close.
                if (flanks && wordBound && following != marker[0]) return Emphasis(marker, kind, close)
                search = close + marker.length
            }
            unclosed += marker
        }
        return null
    }

    private fun merged(nodes: List<PMMarkdownInline>): List<PMMarkdownInline> {
        val out = mutableListOf<PMMarkdownInline>()
        for (node in nodes) {
            val last = out.lastOrNull()
            if (node is PMMarkdownInline.Text && last is PMMarkdownInline.Text) {
                out[out.lastIndex] = PMMarkdownInline.Text(last.text + node.text)
            } else {
                out += node
            }
        }
        return out
    }

    /** The plain text of a run, for a heading's string or an accessible name. */
    fun plain(nodes: List<PMMarkdownInline>): String = nodes.joinToString(EMPTY) { node ->
        when (node) {
            is PMMarkdownInline.Text -> node.text
            is PMMarkdownInline.Code -> node.text
            is PMMarkdownInline.Picture -> node.alt
            PMMarkdownInline.Break -> SPACE_TEXT
            is PMMarkdownInline.Citation -> "[${node.index}]"
            is PMMarkdownInline.Strong -> plain(node.children)
            is PMMarkdownInline.Em -> plain(node.children)
            is PMMarkdownInline.Strike -> plain(node.children)
            is PMMarkdownInline.Link -> plain(node.children)
        }
    }

    /** The shallowest heading depth in a reply, which draws as level 2, or null when it has none. */
    fun shallowestHeading(blocks: List<PMMarkdownBlock>): Int? = blocks.mapNotNull { block ->
        when (block) {
            is PMMarkdownBlock.Heading -> block.depth
            is PMMarkdownBlock.Quote -> shallowestHeading(block.children)
            is PMMarkdownBlock.Items -> block.items.mapNotNull { shallowestHeading(it) }.minOrNull()
            else -> null
        }
    }.minOrNull()

    /**
     * The level a heading draws at: the reply's shallowest is 2, deeper ones a
     * level more each, at most 4. A reply is never the page, so no heading is
     * level 1.
     */
    fun headingLevel(depth: Int, shallowest: Int): Int = (2 + depth - shallowest).coerceIn(2, 4)

    /** Whether a streaming reply's last block ends in a paragraph, where the caret then sits. */
    fun endsInProse(blocks: List<PMMarkdownBlock>): Boolean = when (val last = blocks.lastOrNull()) {
        is PMMarkdownBlock.Paragraph -> true
        is PMMarkdownBlock.Quote -> endsInProse(last.children)
        is PMMarkdownBlock.Items -> endsInProse(last.items.lastOrNull() ?: emptyList())
        else -> false
    }

    /**
     * The most levels of quotes and lists inside each other, and of emphasis and
     * links inside each other. Each level is a call of the parser and of the
     * member that draws the tree. Past the limit the markers are text.
     */
    private const val NESTED_MOST = 32

    /** The most empty cells a table adds to its short rows; it ends at the row that would pass it. */
    private const val PADDED_MOST = 10_000

    /** The punctuation that ends a sentence and not an address. */
    private const val PROSE_END = ".,;:!?'\""

    private const val NEWLINE = "\n"
    private const val EMPTY = ""
    private const val SPACE_TEXT = " "
    private const val TWO_SPACES = "  "
    private const val PIPE = "|"
    private const val COLON = ":"
    private const val BACKTICK = "`"
    private const val FIRST_ORDERED = "1."
    private const val HEX_ENTITY = "#x"
    private const val NUMBER_ENTITY = "#"
    private const val HEX = 16
    private const val MAX_GAP = 4

    /** The first code point above the basic plane, and the surrogates that write one. */
    private const val SUPPLEMENTARY = 65536
    private const val HIGH_SURROGATE = 55296
    private const val LOW_SURROGATE = 56320
    private const val SURROGATE_BITS = 10
    private const val SURROGATE_MASK = 1023
}
