// The mailbox's rules, as the web app's `logic/mailbox.ts` writes them: which
// conversations a view holds and in what order, what a row says about one, and
// what each act does to it. Every function is pure and takes the instant it
// reads the clock at.

package dev.polymorph.examples.sorrel

/** The views of the mailbox that are not a label, in the drawer's order. */
enum class Folder(val key: String) {
    Inbox("inbox"),
    Starred("starred"),
    Snoozed("snoozed"),
    Drafts("drafts"),
    Scheduled("scheduled"),
    Sent("sent"),
    Archive("archive"),
    Trash("trash"),
    All("all");

    companion object {
        fun of(key: String): Folder? = entries.firstOrNull { it.key == key }
    }
}

/** A view of the mailbox: a folder, or the conversations that carry one label. */
sealed interface View {
    data class Of(val folder: Folder) : View
    data class Labelled(val labelId: String) : View

    companion object {
        val Inbox: View = Of(Folder.Inbox)
    }
}

/** Which account's mail a view shows. Null is both. */
typealias AccountFilter = AccountId?

/** What one act does to a conversation. */
sealed interface Change {
    data class Move(val place: Place) : Change
    data class Read(val read: Boolean) : Change
    data class Star(val starred: Boolean) : Change
    data class Snooze(val until: Long?) : Change
    data class Labelling(val labelId: String, val on: Boolean) : Change
}

object Mailbox {
    private const val SNIPPET_LENGTH = 70

    fun isMine(message: Message): Boolean = message.state != MessageState.Received

    /** The messages that have left or arrived: everything but one that waits for its time. */
    fun delivered(conversation: Conversation): List<Message> =
        conversation.messages.filter { it.state != MessageState.Scheduled }

    /** The message a row is about: the newest delivered one, or the only one when all wait. */
    fun latest(conversation: Conversation): Message? =
        delivered(conversation).lastOrNull() ?: conversation.messages.lastOrNull()

    fun latestAt(conversation: Conversation): Long = latest(conversation)?.at ?: 0

    fun isUnread(conversation: Conversation): Boolean =
        conversation.messages.any { it.state == MessageState.Received && !it.read }

    fun isSnoozed(conversation: Conversation, now: Long): Boolean =
        conversation.snoozedUntil?.let { it > now } ?: false

    fun hasScheduled(conversation: Conversation): Boolean =
        conversation.messages.any { it.state == MessageState.Scheduled }

    fun hasAttachments(conversation: Conversation): Boolean =
        conversation.messages.any { it.attachments.isNotEmpty() }

    /** Whether a folder holds a conversation at `now`. Drafts are not conversations. */
    fun inFolder(conversation: Conversation, folder: Folder, now: Long): Boolean {
        val trashed = conversation.place == Place.Trash
        return when (folder) {
            Folder.Inbox -> conversation.place == Place.Inbox && !isSnoozed(conversation, now)
            Folder.Starred -> conversation.starred && !trashed
            Folder.Snoozed -> isSnoozed(conversation, now) && !trashed
            Folder.Scheduled -> hasScheduled(conversation) && !trashed
            Folder.Sent -> !trashed && conversation.messages.any {
                it.state == MessageState.Sent || it.state == MessageState.Sending
            }
            Folder.Archive -> conversation.place == Place.Archive
            Folder.Trash -> trashed
            Folder.All -> !trashed
            Folder.Drafts -> false
        }
    }

    /** The conversations a view holds, newest first. */
    fun conversationsIn(
        conversations: List<Conversation>,
        view: View,
        now: Long,
        account: AccountFilter = null,
    ): List<Conversation> = conversations
        .filter { account == null || it.account == account }
        .filter {
            when (view) {
                is View.Of -> inFolder(it, view.folder, now)
                is View.Labelled -> view.labelId in it.labels && it.place != Place.Trash
            }
        }
        .sortedByDescending(::latestAt)

    /** How many conversations in a view hold an unread message. */
    fun unreadIn(conversations: List<Conversation>, view: View, now: Long, account: AccountFilter = null): Int =
        conversationsIn(conversations, view, now, account).count(::isUnread)

    private fun firstName(name: String): String = name.substringBefore(' ')

    /** Who a conversation is with: the full name for one person, first names for several. */
    fun correspondents(conversation: Conversation, me: String): String {
        val names = mutableListOf<String>()
        for (message in conversation.messages) {
            val name = if (isMine(message)) me else message.from.name
            if (name !in names) names += name
        }
        if (names.size == 1) return if (names[0] == me) toLine(conversation) else names[0]
        return names.joinToString(", ") { if (it == me) "me" else firstName(it) }
    }

    /** A conversation only the person wrote in is named by who it is to. */
    private fun toLine(conversation: Conversation): String {
        val to = conversation.messages.firstOrNull()?.to?.map(Party::name).orEmpty()
        return if (to.isEmpty()) "me" else "To ${to.joinToString(", ")}"
    }

    /** One line of the newest message's text. */
    fun snippet(conversation: Conversation): String =
        latest(conversation)?.let { RichText.excerpt(it.body, SNIPPET_LENGTH) }.orEmpty()

    /** The person a row's avatar shows: the newest sender who is not the person, else the first addressee. */
    fun face(conversation: Conversation): Party? =
        conversation.messages.lastOrNull { !isMine(it) }?.from ?: conversation.messages.firstOrNull()?.to?.firstOrNull()

    /** A conversation after one act. A move ends a snooze, because the person has dealt with it. */
    fun change(conversation: Conversation, act: Change): Conversation = when (act) {
        is Change.Move -> conversation.copy(place = act.place, snoozedUntil = null, returned = false)
        is Change.Read -> conversation.copy(
            returned = if (act.read) false else conversation.returned,
            messages = markRead(conversation.messages, act.read),
        )
        is Change.Star -> conversation.copy(starred = act.starred)
        is Change.Snooze ->
            if (act.until == null) conversation.copy(snoozedUntil = null, returned = false)
            else conversation.copy(place = Place.Inbox, snoozedUntil = act.until, returned = false)
        is Change.Labelling -> {
            val without = conversation.labels - act.labelId
            conversation.copy(labels = if (act.on) without + act.labelId else without)
        }
    }

    /** Read marks every received message. Unread marks the newest received one, which is what a row shows. */
    private fun markRead(messages: List<Message>, read: Boolean): List<Message> {
        if (read) return messages.map { if (it.read) it else it.copy(read = true) }
        val last = messages.indexOfLast { it.state == MessageState.Received }
        return messages.mapIndexed { at, message -> if (at == last) message.copy(read = false) else message }
    }

    /** Whether a filter's condition holds for a message with a subject. */
    fun filterMatches(filter: Filter, subject: String, message: Message): Boolean {
        val needle = filter.contains.trim().lowercase()
        if (!filter.enabled || needle.isEmpty()) return false
        val hay = when (filter.field) {
            FilterField.From -> "${message.from.name} ${message.from.email}"
            FilterField.Subject -> subject
            FilterField.Body -> RichText.plainText(message.body)
        }
        return needle in hay.lowercase()
    }

    /** A conversation after every filter that matches its newest received message has acted. */
    fun applyFilters(conversation: Conversation, filters: List<Filter>): Conversation {
        val message = conversation.messages.lastOrNull { it.state == MessageState.Received } ?: return conversation
        return filters.filter { filterMatches(it, conversation.subject, message) }.fold(conversation) { held, filter ->
            when (filter.action) {
                FilterAction.Label -> filter.labelId?.let { change(held, Change.Labelling(it, true)) } ?: held
                FilterAction.Star -> change(held, Change.Star(true))
                FilterAction.Archive -> if (held.place == Place.Inbox) change(held, Change.Move(Place.Archive)) else held
                FilterAction.Read -> change(held, Change.Read(true))
            }
        }
    }

    /**
     * The conversations after a message arrives at `at`: into the conversation it names, which
     * returns to the inbox, or as a new one. The filters act on the result.
     */
    fun arrive(
        conversations: List<Conversation>,
        arrival: Arrival,
        at: Long,
        id: String,
        me: Party,
        filters: List<Filter>,
    ): List<Conversation> {
        val message = Message(
            id = "m-$id",
            from = arrival.from,
            to = listOf(me),
            cc = emptyList(),
            at = at,
            body = arrival.body,
            attachments = arrival.attachments,
            read = false,
            state = MessageState.Received,
        )
        val target = conversations.firstOrNull { it.id == arrival.conversationId }
        if (target == null) {
            val made = Conversation(
                id = "c-$id",
                account = arrival.account,
                subject = arrival.subject,
                messages = listOf(message),
                labels = arrival.labels,
                starred = false,
                place = Place.Inbox,
            )
            return listOf(applyFilters(made, filters)) + conversations
        }
        val previous = latest(target)
        val quoted = previous?.let { Quoted(it.from, it.at, it.body) }
        val joined = target.copy(
            snoozedUntil = null,
            place = if (target.place == Place.Trash) Place.Trash else Place.Inbox,
            messages = target.messages + message.copy(quoted = quoted),
        )
        return conversations.map { if (it.id == target.id) applyFilters(joined, filters) else it }
    }

    /**
     * The conversations at `now`: a snooze that has ended returns its conversation to the inbox,
     * and a scheduled message whose time has come is sent.
     */
    fun settle(conversations: List<Conversation>, now: Long): List<Conversation> {
        var changed = false
        val next = conversations.map { conversation ->
            var held = conversation
            val until = held.snoozedUntil
            if (until != null && until <= now) held = held.copy(snoozedUntil = null, returned = true)
            if (held.messages.any { it.state == MessageState.Scheduled && (it.sendAt ?: Long.MAX_VALUE) <= now }) {
                held = held.copy(
                    messages = held.messages.map {
                        val due = it.sendAt
                        if (it.state == MessageState.Scheduled && due != null && due <= now) {
                            it.copy(state = MessageState.Sent, at = due, sendAt = null)
                        } else {
                            it
                        }
                    },
                )
            }
            if (held != conversation) changed = true
            held
        }
        return if (changed) next else conversations
    }

    /** The conversation after the one at `id` in a list, or before it, for moving on after an act. */
    fun neighbour(ids: List<String>, id: String, direction: AfterArchive): String? {
        val at = ids.indexOf(id)
        if (at == -1 || direction == AfterArchive.List) return null
        val step = if (direction == AfterArchive.Next) 1 else -1
        return ids.getOrNull(at + step) ?: ids.getOrNull(at - step)
    }
}
