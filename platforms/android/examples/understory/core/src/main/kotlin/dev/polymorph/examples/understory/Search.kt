// Finding words. Fern's general answer searches a project's sources for the
// passages that share the most words with a question, the library filters its
// sources, and History searches every conversation's words. The rules are the
// web app's (`apps/research/src/logic/search.ts`).

package dev.polymorph.examples.understory

object Search {
    private val STOP = (
        "a an and are as at be been but by can could did do does for from had has have how i if in into " +
            "is it its me my of on or our should so than that the their them then there these they this to " +
            "us was we were what when where which who why will with would you your about tell say says said " +
            "show give find please any all some more most much many not no yes"
        ).split(" ").toSet()

    private val WORD = Regex("""[\p{L}\p{N}][\p{L}\p{N}'’-]*""")
    private val PLAIN = Regex("""[\p{L}\p{N}]+""")

    /** A word reduced to the form it is matched in: lower case, with a plural or a tense ending cut. */
    fun stem(word: String): String {
        val lower = word.lowercase()
        return when {
            lower.length > 5 && lower.endsWith("ing") -> lower.dropLast(3)
            lower.length > 4 && lower.endsWith("ies") -> lower.dropLast(3) + "y"
            lower.length > 4 && lower.endsWith("ed") -> lower.dropLast(2)
            lower.length > 3 && lower.endsWith("es") -> lower.dropLast(2)
            lower.length > 3 && lower.endsWith("s") && !lower.endsWith("ss") -> lower.dropLast(1)
            else -> lower
        }
    }

    fun words(text: String): List<String> = WORD.findAll(text).map { it.value }.toList()

    /** The words of a question that carry its meaning, stemmed, each once. */
    fun terms(text: String): List<String> {
        val out = mutableListOf<String>()
        for (word in words(text)) {
            val lower = word.lowercase()
            if (lower in STOP || lower.length < 3) continue
            val stemmed = stem(lower)
            if (stemmed !in out) out += stemmed
        }
        return out
    }

    /** Where a text holds the words of a question: the start and end of each whole word that shares a stem. */
    fun marks(text: String, question: String): List<Pair<Int, Int>> {
        val asked = terms(question).toSet()
        return PLAIN.findAll(text).filter { stem(it.value.lowercase()) in asked }.map { it.range.first to it.range.last + 1 }.toList()
    }

    data class Passage(val sourceId: String, val paragraph: Int, val score: Double, val matched: List<String>) {
        val cite: Cite get() = Cite(sourceId, paragraph)
    }

    /**
     * The paragraphs of the sources that best answer a question, best first. A paragraph scores
     * one for each term it holds, and a term in the source's title adds a half. At most two
     * paragraphs of one source are kept.
     */
    fun passages(sources: List<Source>, question: String, limit: Int = 3): List<Passage> {
        val asked = terms(question)
        if (asked.isEmpty()) return emptyList()
        val found = mutableListOf<Passage>()
        for (source in sources) {
            val inTitle = words(source.title).map(::stem).toSet()
            source.paragraphs.forEachIndexed { index, paragraph ->
                val matched = mutableListOf<String>()
                val seen = mutableSetOf<String>()
                for (word in words(paragraph)) {
                    val stemmed = stem(word)
                    if (stemmed in asked && seen.add(stemmed)) matched += word
                }
                if (matched.isEmpty()) return@forEachIndexed
                val bonus = asked.count { it in inTitle } * 0.5
                found += Passage(source.id, index, matched.size + bonus, matched)
            }
        }
        found.sortWith(compareByDescending<Passage> { it.score }.thenBy { it.sourceId }.thenBy { it.paragraph })
        val perSource = mutableMapOf<String, Int>()
        val out = mutableListOf<Passage>()
        for (passage in found) {
            val count = perSource[passage.sourceId] ?: 0
            if (count >= 2) continue
            perSource[passage.sourceId] = count + 1
            out += passage
            if (out.size == limit) break
        }
        return out
    }

    /** A conversation that holds every word of a query, and a line that holds them. */
    data class ConversationHit(val conversation: Conversation, val excerpt: String)

    /** The conversations that hold every word of a query, in their title or in any message. */
    fun conversations(conversations: List<Conversation>, query: String): List<ConversationHit> {
        val asked = query.lowercase().split(Regex("""\s+""")).filter { it.isNotEmpty() }
        if (asked.isEmpty()) return conversations.map { ConversationHit(it, "") }
        val out = mutableListOf<ConversationHit>()
        for (conversation in conversations) {
            val texts = conversation.messages.map { it.spoken }
            val all = (listOf(conversation.title) + texts).joinToString("\n").lowercase()
            if (!asked.all { all.contains(it) }) continue
            var excerpt = ""
            for (text in texts) {
                val lower = text.lowercase()
                val at = asked.map { lower.indexOf(it) }.firstOrNull { it >= 0 } ?: continue
                val start = maxOf(0, text.lastIndexOf(' ', maxOf(0, at - 40)))
                val flat = text.substring(start, minOf(text.length, start + 140))
                    .replace(Regex("""\*\*|`|\[\d+]"""), "")
                    .replace(Regex("""(?m)^#+\s"""), "")
                    .replace(Regex("""\s+"""), " ")
                    .trim()
                excerpt = (if (start > 0) "…" else "") + flat + (if (start + 140 < text.length) "…" else "")
                break
            }
            out += ConversationHit(conversation, excerpt)
        }
        return out
    }

    /** The sources whose title, author or text hold every word of a filter. */
    fun sources(sources: List<Source>, query: String): List<Source> {
        val asked = query.lowercase().split(Regex("""\s+""")).filter { it.isNotEmpty() }
        if (asked.isEmpty()) return sources
        return sources.filter { source ->
            val all = (listOf(source.title, source.author, source.origin) + source.paragraphs).joinToString("\n").lowercase()
            asked.all { all.contains(it) }
        }
    }
}
