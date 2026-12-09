// Search over the whole mailbox but the trash, as the web app's
// `logic/search.ts` writes it. A query is words, and a conversation matches
// when every word is in its subject, its people or its text. The filters
// narrow what matches.

package dev.polymorph.examples.sorrel

data class SearchFilters(
    /** An address: only conversations that hold a message from it. */
    val from: String? = null,
    val labelId: String? = null,
    val attachment: Boolean = false,
) {
    val isFiltered: Boolean get() = from != null || labelId != null || attachment
}

data class SearchHit(
    val conversation: Conversation,
    /** The message whose text holds the query, or the newest one when only the subject does. */
    val message: Message,
    /** A stretch of that message's text around the first word found. */
    val excerpt: String,
)

object Search {
    private const val EXCERPT = 150
    private const val LEAD = 40

    /** The words of a query, lower case, with nothing empty. */
    fun wordsOf(query: String): List<String> = query.lowercase().split(Regex("\\s+")).filter(String::isNotEmpty)

    private fun people(message: Message): String =
        (listOf(message.from) + message.to + message.cc).joinToString(" ") { "${it.name} ${it.email}" }

    /** The text around the first place any word is found, cut at word edges. */
    fun excerptAround(text: String, words: List<String>): String {
        val lower = text.lowercase()
        val found = words.map { lower.indexOf(it) }.filter { it != -1 }.minOrNull()
        val flat = text.replace(Regex("\\s+"), " ")
        if (found == null || found <= LEAD) {
            return if (flat.length <= EXCERPT) flat else flat.take(EXCERPT).trimEnd() + "…"
        }
        val from = flat.indexOf(' ', maxOf(0, found - LEAD)) + 1
        val piece = flat.substring(from, minOf(flat.length, from + EXCERPT))
        return "…${piece.trimEnd()}${if (from + EXCERPT < flat.length) "…" else ""}"
    }

    private fun passes(conversation: Conversation, filters: SearchFilters): Boolean {
        if (conversation.place == Place.Trash) return false
        if (filters.labelId != null && filters.labelId !in conversation.labels) return false
        if (filters.attachment && !Mailbox.hasAttachments(conversation)) return false
        val from = filters.from?.lowercase()
        return from == null || conversation.messages.any { it.from.email.lowercase() == from }
    }

    /**
     * The conversations a query and its filters find, newest first. With no words the filters
     * alone decide, and with neither nothing is found.
     */
    fun search(conversations: List<Conversation>, query: String, filters: SearchFilters): List<SearchHit> {
        val words = wordsOf(query)
        if (words.isEmpty() && !filters.isFiltered) return emptyList()
        val hits = mutableListOf<SearchHit>()
        for (conversation in conversations) {
            if (!passes(conversation, filters)) continue
            val texts = conversation.messages.map { it to RichText.plainText(it.body) }
            val everything = (conversation.subject + " " + texts.joinToString(" ") { (message, text) ->
                "${people(message)} $text"
            }).lowercase()
            if (!words.all { it in everything }) continue
            val held = texts.lastOrNull { (_, text) -> words.any { it in text.lowercase() } } ?: texts.lastOrNull() ?: continue
            hits += SearchHit(conversation, held.first, excerptAround(held.second, words))
        }
        return hits.sortedByDescending { Mailbox.latestAt(it.conversation) }
    }
}
