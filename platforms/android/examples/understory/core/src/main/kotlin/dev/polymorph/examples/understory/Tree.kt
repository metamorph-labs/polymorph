// A conversation is a tree. Editing an earlier message, retrying and regenerating
// each add a message beside an older one, under the same parent, and both stay.
// The thread a person reads is the path from the first message to the
// conversation's leaf (`apps/research/src/logic/tree.ts`).

package dev.polymorph.examples.understory

object Tree {
    private fun Conversation.byId(id: String?): Message? = if (id == null) null else messages.firstOrNull { it.id == id }

    /** The messages of the branch being read, first to last. */
    fun thread(conversation: Conversation): List<Message> {
        val out = mutableListOf<Message>()
        var at = conversation.byId(conversation.leafId)
        var guard = conversation.messages.size
        while (at != null && guard > 0) {
            out += at
            at = conversation.byId(at.parentId)
            guard -= 1
        }
        return out.reversed()
    }

    /** The messages that share a parent with one, in the order they were written, itself included. */
    fun siblings(conversation: Conversation, message: Message): List<Message> =
        conversation.messages.filter { it.parentId == message.parentId }

    /** The last message of the branch under one: at each step, the child written last. */
    fun leafUnder(conversation: Conversation, id: String): String {
        var at = id
        repeat(conversation.messages.size) {
            val last = conversation.messages.lastOrNull { it.parentId == at } ?: return at
            at = last.id
        }
        return at
    }

    /** The conversation reading the branch that holds a message. */
    fun showBranch(conversation: Conversation, id: String): Conversation =
        if (conversation.byId(id) == null) conversation else conversation.copy(leafId = leafUnder(conversation, id))

    /** The conversation with a message added under its parent, and read to it. */
    fun append(conversation: Conversation, message: Message): Conversation =
        conversation.copy(messages = conversation.messages + message, leafId = message.id, updatedAt = message.at)

    /** The conversation with one message replaced by what `change` makes of it. */
    fun amend(conversation: Conversation, id: String, change: (Message) -> Message): Conversation {
        if (conversation.messages.none { it.id == id }) return conversation
        return conversation.copy(messages = conversation.messages.map { if (it.id == id) change(it) else it })
    }

    /** Where a message stands among the versions of its turn. */
    data class Standing(val place: Int, val count: Int, val previous: String?, val next: String?)

    fun standing(conversation: Conversation, message: Message): Standing {
        val all = siblings(conversation, message)
        val index = all.indexOfFirst { it.id == message.id }
        return Standing(index + 1, all.size, all.getOrNull(index - 1)?.id, all.getOrNull(index + 1)?.id)
    }

    /** The person's message a reply answers. */
    fun promptOf(conversation: Conversation, reply: Message): Message? =
        conversation.byId(reply.parentId)?.takeIf { it.fromPerson }

    /** A reply still being written or waiting on an answer, anywhere in the conversation. */
    fun running(conversation: Conversation): Message? = conversation.messages.firstOrNull { it.status.running }

    /** A title for a conversation from its first words: one line, cut at a word. */
    fun titleFrom(text: String, limit: Int = 40): String {
        val line = text.trim().split(Regex("""\s*\n\s*""")).firstOrNull() ?: ""
        val clean = line.replace(Regex("""^/\w+\s*"""), "").replace(Regex("""\s+"""), " ")
        if (clean.length <= limit) return clean.replace(Regex("""[.?!]+$"""), "")
        val cut = clean.take(limit)
        val space = cut.lastIndexOf(' ')
        return (if (space > 20) cut.take(space) else cut).trimEnd(' ', ',', ';', ':', '.') + "…"
    }
}
