// Everything the person changes, as the web app's `state/store.tsx` holds it:
// the mailbox, the drafts, the contacts, the labels, the filters, the
// preferences, the pairing and the mode. It starts from the seed, is kept in a
// file and survives a relaunch. What belongs to one sitting (the ticked rows,
// the last act that can be undone, a send's undo window) is not kept.
//
// The scripted world runs here too: a message sent waits out the undo window
// and then leaves, a correspondent who is a contact answers a little later, one
// message arrives by itself a while after the first load, a pull to refresh
// brings the next, a snooze ends and a scheduled message leaves when its time
// comes.

package dev.polymorph.examples.sorrel

import java.time.LocalDate
import java.time.ZoneId
import kotlin.coroutines.CoroutineContext
import kotlin.coroutines.EmptyCoroutineContext
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put

/** The mode the person chose. System is the pairing's own, which for most pairings is the device's. */
enum class ModeChoice(val key: String) {
    System("system"),
    Light("light"),
    Dark("dark");

    companion object {
        fun of(key: String?): ModeChoice = entries.firstOrNull { it.key == key } ?: System
    }
}

/** What an undo puts back. */
data class Undo(val conversations: List<Conversation> = emptyList(), val contact: Contact? = null)

data class MailState(
    val signedIn: Boolean = false,
    val personaId: String? = null,
    val labels: List<Label> = emptyList(),
    val contacts: List<Contact> = emptyList(),
    val conversations: List<Conversation> = emptyList(),
    val drafts: List<Draft> = emptyList(),
    val filters: List<Filter> = emptyList(),
    val preferences: Preferences? = null,
    /** Messages still to arrive, first first. */
    val arrivals: List<Arrival> = emptyList(),
    val replies: List<String> = emptyList(),
    /** Whose mail the lists show; null is both addresses. */
    val account: AccountId? = null,
    val recentSearches: List<String> = emptyList(),
    /** The pairing worn, as `system/palette`. */
    val pairing: String,
    val mode: ModeChoice = ModeChoice.System,
    /** The instant the state was last settled against. */
    val now: Long,
    /* The sitting's own, never kept. */
    val selection: Set<String> = emptySet(),
    val undo: Undo? = null,
    /** Whether the mailbox has loaded once in this sitting. */
    val loaded: Boolean = false,
    /** The drafts of messages that wait to leave, by message, so an undo gives the draft back. */
    val outbox: Map<String, Draft> = emptyMap(),
)

/** What happened by itself, so the app can say so. */
sealed interface Happening {
    data class Sent(val conversationId: String) : Happening
    data class Arrived(val conversationId: String, val from: String, val subject: String) : Happening
}

/** Where the state is kept: a file on a phone, memory in a test. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

/** How long the store's own waits last, in milliseconds. A test passes short ones. */
data class Pace(
    val loadMs: Long = 650,
    /** The undo window of a send; null is the person's preference. */
    val undoMs: Long? = null,
    val replyMs: Long = 9_000,
    /** How long after the mailbox loads the first message arrives. Zero means none arrives by itself. */
    val arrivalMs: Long = 25_000,
    val tickMs: Long = 15_000,
    val saveMs: Long = 250,
)

class MailStore(
    val data: SorrelData,
    private val scope: CoroutineScope,
    val zone: ZoneId,
    private val clock: () -> Long,
    private val storage: Storage? = null,
    private val pace: Pace = Pace(),
    val defaultPairing: String = DEFAULT_PAIRING,
    /** Where the kept file is written, away from the thread that draws. */
    private val writing: CoroutineContext = EmptyCoroutineContext,
) {
    private val mutable = MutableStateFlow(start())
    val state: StateFlow<MailState> = mutable.asStateFlow()
    val now: Long get() = clock()
    val whenText = When(zone)

    /** Told when a message leaves or arrives by itself. */
    var onHappening: (Happening) -> Unit = {}

    private var serial = 0
    private val sendTimers = mutableMapOf<String, Job>()
    private var saveJob: Job? = null
    private var tickJob: Job? = null
    private var arrivalJob: Job? = null
    private var greeted = false

    init {
        if (mutable.value.signedIn) startClock()
    }

    /** An id nothing else has, with a prefix that says what it names. */
    fun newId(prefix: String): String {
        serial += 1
        return "$prefix-${clock().toString(36)}${serial.toString(36)}"
    }

    private fun start(): MailState {
        val kept = storage?.read()?.let { runCatching { Kept.read(it, defaultPairing) }.getOrNull() }
        val now = clock()
        if (kept == null) return MailState(pairing = defaultPairing, now = now)
        // A message that was waiting out its undo window when the app closed has left.
        val conversations = kept.conversations.map { held ->
            if (held.messages.none { it.state == MessageState.Sending }) held
            else held.copy(messages = held.messages.map { if (it.state == MessageState.Sending) it.copy(state = MessageState.Sent) else it })
        }
        return kept.copy(conversations = Mailbox.settle(conversations, now), now = now)
    }

    private fun set(change: (MailState) -> MailState) {
        mutable.update(change)
        save()
    }

    private fun save() {
        val storage = storage ?: return
        saveJob?.cancel()
        saveJob = scope.launch {
            delay(pace.saveMs)
            val held = mutable.value
            withContext(writing) { storage.write(Kept.write(held)) }
        }
    }

    /** Writes the state at once, as the app does when it goes to the background. */
    fun flush() {
        saveJob?.cancel()
        storage?.write(Kept.write(mutable.value))
    }

    /* The session ---------------------------------------------------------------- */

    fun signIn(personaId: String) {
        val seed = data.seed(personaId, clock(), zone)
        greeted = false
        set {
            MailState(
                signedIn = true,
                personaId = personaId,
                labels = seed.labels,
                contacts = seed.contacts,
                conversations = seed.conversations,
                drafts = seed.drafts,
                filters = seed.filters,
                preferences = seed.preferences,
                arrivals = seed.arrivals,
                replies = seed.replies,
                pairing = it.pairing,
                mode = it.mode,
                now = clock(),
            )
        }
        startClock()
    }

    /** Signs out and keeps the mailbox, so the next sign-in as the same person finds it as it was left. */
    fun signOut() {
        stopTimers()
        set { it.copy(signedIn = false, selection = emptySet(), undo = null, loaded = false) }
    }

    /** Signs back in to the kept mailbox, when the person chooses the account it belongs to. */
    fun resume(personaId: String) {
        val held = mutable.value
        if (held.personaId == personaId && held.preferences != null) {
            set { it.copy(signedIn = true) }
            startClock()
        } else {
            signIn(personaId)
        }
    }

    /** Puts the signed-in account's mailbox back as seeded. */
    fun reset() {
        stopTimers()
        signIn(mutable.value.personaId ?: data.personas.first().id)
        markLoaded()
    }

    fun setPairing(pairing: String) = set { it.copy(pairing = pairing) }

    fun setMode(mode: ModeChoice) = set { it.copy(mode = mode) }

    fun persona(): Persona? = mutable.value.personaId?.let(data::persona)

    /** The person as the sender of mail from one of their addresses. */
    fun meAs(account: AccountId): Party {
        val held = mutable.value
        val persona = persona()
        return Party(held.preferences?.name ?: persona?.name.orEmpty(), persona?.accounts?.get(account)?.email.orEmpty())
    }

    /** Every address that is the person's. */
    fun myAddresses(): List<String> = persona()?.accounts?.values?.map(Account::email).orEmpty()

    /* The clock and the arrivals ----------------------------------------------------- */

    private fun startClock() {
        tickJob?.cancel()
        tickJob = scope.launch {
            while (isActive) {
                delay(pace.tickMs)
                tick()
            }
        }
    }

    private fun stopTimers() {
        tickJob?.cancel()
        arrivalJob?.cancel()
        sendTimers.values.forEach(Job::cancel)
        sendTimers.clear()
    }

    /** A snooze ends and a scheduled message leaves when its instant passes. */
    fun tick() {
        val now = clock()
        mutable.update {
            val settled = Mailbox.settle(it.conversations, now)
            if (settled === it.conversations) it.copy(now = now) else it.copy(conversations = settled, now = now)
        }
        save()
    }

    /** The mailbox's first load in a sitting has ended. One message arrives by itself a while after. */
    fun markLoaded() {
        mutable.update { it.copy(loaded = true) }
        if (greeted || pace.arrivalMs <= 0) return
        greeted = true
        arrivalJob?.cancel()
        arrivalJob = scope.launch {
            delay(pace.arrivalMs)
            fetchNext()
        }
    }

    /** Brings the next waiting message in, as a refresh does. Returns whether one came. */
    fun fetchNext(): Boolean {
        val arrival = mutable.value.arrivals.firstOrNull() ?: return false
        val id = newId("a")
        arrive(arrival, id, fromQueue = true)
        onHappening(Happening.Arrived(arrival.conversationId ?: "c-$id", arrival.from.name, arrival.subject))
        return true
    }

    private fun arrive(arrival: Arrival, id: String, fromQueue: Boolean) {
        val at = clock()
        set { held ->
            if (!held.signedIn) return@set held
            val me = meAs(arrival.account)
            val arrived = Mailbox.arrive(held.conversations, arrival, at, id, me, held.filters)
            val target = arrival.conversationId ?: "c-$id"
            held.copy(
                arrivals = if (fromQueue) held.arrivals.drop(1) else held.arrivals,
                conversations = arrived.map { if (it.id == target) autoReply(it, held, at) else it },
                now = at,
            )
        }
    }

    /** Whether today falls in the out-of-office reply's dates. */
    fun isAway(preferences: Preferences? = mutable.value.preferences, at: Long = clock()): Boolean {
        val away = preferences?.outOfOffice ?: return false
        if (!away.on) return false
        val today = whenText.date(at)
        return !today.isBefore(away.start) && !today.isAfter(away.end)
    }

    /** The out-of-office reply, added once to a conversation that has just received a message. */
    private fun autoReply(conversation: Conversation, held: MailState, at: Long): Conversation {
        val preferences = held.preferences ?: return conversation
        val received = conversation.messages.lastOrNull() ?: return conversation
        if (!isAway(preferences, at) || conversation.messages.any { it.id.endsWith("-away") }) return conversation
        val reply = Message(
            id = "${received.id}-away",
            from = meAs(conversation.account),
            to = listOf(received.from),
            cc = emptyList(),
            at = at,
            body = RichText.fromText(preferences.outOfOffice.message),
            read = true,
            state = MessageState.Sent,
        )
        return conversation.copy(messages = conversation.messages + reply)
    }

    /* Triage --------------------------------------------------------------------------- */

    /** One act on some conversations. It can be undone until the next act. */
    fun triage(ids: Collection<String>, change: Change, silent: Boolean = false) = set { held ->
        val before = held.conversations.filter { it.id in ids }
        if (before.isEmpty()) return@set held
        held.copy(
            conversations = held.conversations.map { if (it.id in ids) Mailbox.change(it, change) else it },
            undo = if (silent) held.undo else Undo(conversations = before),
            // A conversation that leaves its place leaves the ticked set with it.
            selection = if (change is Change.Move || change is Change.Snooze) held.selection - ids.toSet() else held.selection,
        )
    }

    /** Puts back what the last act changed. Returns whether there was one. */
    fun undo(): Boolean {
        val undo = mutable.value.undo ?: return false
        set { held ->
            val kept = held.conversations.map { now -> undo.conversations.firstOrNull { it.id == now.id } ?: now }
            val gone = undo.conversations.filter { was -> kept.none { it.id == was.id } }
            held.copy(
                conversations = gone + kept,
                contacts = undo.contact?.let { held.contacts + it } ?: held.contacts,
                undo = null,
            )
        }
        return true
    }

    /** Deletes conversations for good. */
    fun purge(ids: Collection<String>) = set { held ->
        held.copy(
            conversations = held.conversations.filter { it.id !in ids },
            selection = held.selection - ids.toSet(),
            undo = null,
        )
    }

    fun toggle(id: String) = set { it.copy(selection = if (id in it.selection) it.selection - id else it.selection + id) }

    fun select(ids: Set<String>) = set { it.copy(selection = ids) }

    fun setAccount(account: AccountId?) = set { it.copy(account = account, selection = emptySet()) }

    /** The seeded conversation that failed to load loads now. */
    fun retry(id: String) = set { held ->
        held.copy(conversations = held.conversations.map { if (it.id == id) it.copy(fails = false) else it })
    }

    /** Opening a conversation reads it, when the person keeps that setting on. */
    fun opened(id: String) {
        val held = mutable.value
        val conversation = held.conversations.firstOrNull { it.id == id } ?: return
        if (held.preferences?.markReadOnOpen != false && (Mailbox.isUnread(conversation) || conversation.returned)) {
            triage(listOf(id), Change.Read(true), silent = true)
        }
    }

    /** Runs every filter on the inbox now, and returns how many conversations changed. */
    fun runFilters(): Int {
        var count = 0
        set { held ->
            val before = mutableListOf<Conversation>()
            val conversations = held.conversations.map {
                if (it.place != Place.Inbox) return@map it
                val next = Mailbox.applyFilters(it, held.filters)
                if (next == it) it else next.also { _ -> before += it }
            }
            count = before.size
            if (before.isEmpty()) held.copy(undo = null) else held.copy(conversations = conversations, undo = Undo(before))
        }
        return count
    }

    /* Writing ------------------------------------------------------------------------- */

    /** The drafts that hold something: a new message nobody has written in is not listed. */
    fun writtenDrafts(held: MailState = mutable.value): List<Draft> = held.drafts.filter {
        it.mode != DraftMode.New || !Writing.isUntouched(it, held.preferences?.signatures?.get(it.account).orEmpty())
    }

    /** A new draft, from the account a view shows, to some people when asked. Returns its id. */
    fun newDraft(to: List<Party> = emptyList()): String {
        val held = mutable.value
        val account = held.account ?: AccountId.Work
        val draft = Writing.blankDraft(newId("d"), clock(), account, held.preferences?.signatures?.get(account).orEmpty(), to)
        saveDraft(draft)
        return draft.id
    }

    /** A draft that answers or forwards a conversation. An open one for the same answer is reused. */
    fun answer(conversationId: String, mode: DraftMode, messageId: String? = null): String? {
        val held = mutable.value
        val conversation = held.conversations.firstOrNull { it.id == conversationId } ?: return null
        held.drafts.firstOrNull { it.conversationId == conversationId && it.mode == mode && (messageId == null || it.messageId == messageId) }
            ?.let { return it.id }
        val draft = Writing.draftFor(conversation, mode, newId("d"), clock(), myAddresses(), messageId)
        saveDraft(draft)
        return draft.id
    }

    fun saveDraft(draft: Draft) = set { held ->
        val stamped = draft.copy(savedAt = clock())
        held.copy(drafts = if (held.drafts.any { it.id == draft.id }) held.drafts.map { if (it.id == draft.id) stamped else it } else held.drafts + stamped)
    }

    /** Edits a draft and saves it. */
    fun editDraft(id: String, change: (Draft) -> Draft) {
        val draft = mutable.value.drafts.firstOrNull { it.id == id } ?: return
        saveDraft(change(draft))
    }

    fun discardDraft(id: String) = set { held -> held.copy(drafts = held.drafts.filter { it.id != id }) }

    /** Drops a draft nobody wrote in, as leaving a fresh one does. */
    fun dropIfUntouched(id: String) {
        val held = mutable.value
        val draft = held.drafts.firstOrNull { it.id == id } ?: return
        if (Writing.isUntouched(draft, held.preferences?.signatures?.get(draft.account).orEmpty())) discardDraft(id)
    }

    /**
     * Sends a draft: it waits out the undo window, or for `sendAt`. Returns the message's
     * conversation, or null when the draft cannot be sent.
     */
    fun send(draftId: String, sendAt: Long? = null): String? {
        val held = mutable.value
        val draft = held.drafts.firstOrNull { it.id == draftId } ?: return null
        if (Writing.sendProblem(draft) != null) return null
        val target = held.conversations.firstOrNull { it.id == draft.conversationId }
        val answered = target?.messages?.firstOrNull { it.id == draft.messageId }
        val message = Writing.messageFrom(draft, meAs(draft.account), clock(), answered, sendAt)
        val newConversation = target == null || draft.mode == DraftMode.Forward
        val conversationId = if (newConversation) "c-${draft.id}" else target.id
        set {
            val conversations = if (newConversation) {
                listOf(
                    Conversation(
                        id = conversationId,
                        account = draft.account,
                        subject = draft.subject,
                        messages = listOf(message),
                        labels = if (draft.mode == DraftMode.Forward) target?.labels.orEmpty() else emptyList(),
                        starred = false,
                        // A conversation only the person has written in is not in the inbox.
                        place = Place.Archive,
                    ),
                ) + it.conversations
            } else {
                it.conversations.map { held -> if (held.id == conversationId) held.copy(messages = held.messages + message) else held }
            }
            it.copy(conversations = conversations, drafts = it.drafts.filter { held -> held.id != draft.id }, outbox = it.outbox + (message.id to draft))
        }
        if (sendAt == null) wait(message.id)
        return conversationId
    }

    private fun undoMs(): Long = pace.undoMs ?: ((mutable.value.preferences?.undoSeconds ?: 10) * 1000L)

    private fun wait(messageId: String) {
        sendTimers[messageId]?.cancel()
        sendTimers[messageId] = scope.launch {
            delay(undoMs())
            sendTimers.remove(messageId)
            deliver(messageId)
        }
    }

    private fun ownerOf(messageId: String): Conversation? =
        mutable.value.conversations.firstOrNull { held -> held.messages.any { it.id == messageId } }

    /** A waiting message leaves now. A correspondent who is a contact answers a little later. */
    fun deliver(messageId: String) {
        sendTimers.remove(messageId)?.cancel()
        val owner = ownerOf(messageId) ?: return
        val message = owner.messages.first { it.id == messageId }
        val at = clock()
        set { held ->
            held.copy(
                outbox = held.outbox - messageId,
                conversations = held.conversations.map { conversation ->
                    if (conversation.id != owner.id) conversation
                    else conversation.copy(
                        messages = conversation.messages.map { if (it.id == messageId) it.copy(state = MessageState.Sent, at = at, sendAt = null) else it },
                    )
                },
            )
        }
        onHappening(Happening.Sent(owner.id))
        val held = mutable.value
        val answers = message.to.firstOrNull { party -> held.contacts.any { it.email == party.email } }
        if (held.preferences?.liveReplies != true || answers == null || held.replies.isEmpty()) return
        val line = held.replies[(owner.messages.size + owner.subject.length) % held.replies.size]
        scope.launch {
            delay(pace.replyMs)
            if (!mutable.value.signedIn) return@launch
            val arrival = Arrival(
                conversationId = owner.id,
                account = owner.account,
                subject = owner.subject,
                from = answers,
                body = RichText.fromText(line),
                attachments = emptyList(),
                labels = emptyList(),
            )
            arrive(arrival, newId("r"), fromQueue = false)
            onHappening(Happening.Arrived(owner.id, answers.name, owner.subject))
        }
    }

    /** A message that has not left yet goes back to being a draft. Returns the draft's id. */
    fun unsend(messageId: String): String? {
        sendTimers.remove(messageId)?.cancel()
        val held = mutable.value
        val owner = ownerOf(messageId) ?: return null
        val message = owner.messages.first { it.id == messageId }
        if (message.state == MessageState.Sent || message.state == MessageState.Received) return null
        val draft = held.outbox[messageId] ?: Draft(
            id = messageId.removePrefix("m-"),
            mode = if (owner.messages.size == 1) DraftMode.New else DraftMode.Reply,
            conversationId = if (owner.messages.size == 1) null else owner.id,
            messageId = if (owner.messages.size == 1) null else owner.messages.getOrNull(owner.messages.size - 2)?.id,
            account = owner.account,
            to = message.to,
            cc = message.cc,
            subject = owner.subject,
            text = RichText.plainText(message.body),
            attachments = message.attachments,
            savedAt = clock(),
        )
        val rest = owner.messages.filter { it.id != messageId }
        set {
            it.copy(
                outbox = it.outbox - messageId,
                drafts = it.drafts.filter { held -> held.id != draft.id } + draft,
                conversations = if (rest.isEmpty()) it.conversations.filter { held -> held.id != owner.id }
                else it.conversations.map { held -> if (held.id == owner.id) held.copy(messages = rest) else held },
            )
        }
        return draft.id
    }

    /* Contacts, labels and filters ---------------------------------------------------- */

    fun saveContact(contact: Contact) = set { held ->
        held.copy(contacts = if (held.contacts.any { it.id == contact.id }) held.contacts.map { if (it.id == contact.id) contact else it } else held.contacts + contact)
    }

    fun deleteContact(id: String) = set { held ->
        val contact = held.contacts.firstOrNull { it.id == id } ?: return@set held
        held.copy(contacts = held.contacts.filter { it.id != id }, undo = Undo(contact = contact))
    }

    fun saveLabel(label: Label) = set { held ->
        held.copy(labels = if (held.labels.any { it.id == label.id }) held.labels.map { if (it.id == label.id) label else it } else held.labels + label)
    }

    /** Deletes a label, takes it off every conversation, and deletes the filters that apply it. */
    fun deleteLabel(id: String) = set { held ->
        held.copy(
            labels = held.labels.filter { it.id != id },
            conversations = held.conversations.map { if (id in it.labels) it.copy(labels = it.labels - id) else it },
            filters = held.filters.filter { it.labelId != id },
        )
    }

    fun saveFilter(filter: Filter) = set { held ->
        held.copy(filters = if (held.filters.any { it.id == filter.id }) held.filters.map { if (it.id == filter.id) filter else it } else held.filters + filter)
    }

    fun deleteFilter(id: String) = set { held -> held.copy(filters = held.filters.filter { it.id != id }) }

    fun preferences(change: (Preferences) -> Preferences) = set { held ->
        held.preferences?.let { held.copy(preferences = change(it)) } ?: held
    }

    fun searched(query: String) {
        val clean = query.trim()
        if (clean.isEmpty()) return
        set { held ->
            held.copy(recentSearches = (listOf(clean) + held.recentSearches.filter { !it.equals(clean, ignoreCase = true) }).take(RECENT_SEARCHES))
        }
    }

    companion object {
        const val DEFAULT_PAIRING = "desktop/azure"
        const val RECENT_SEARCHES = 6
    }
}

/** The state as the app keeps it: everything but the sitting's own. */
object Kept {
    private const val VERSION = 1

    fun write(state: MailState): String = buildJsonObject {
        put("version", VERSION)
        put("signedIn", state.signedIn)
        state.personaId?.let { put("personaId", it) }
        put("labels", Codec.array(state.labels, Codec::write))
        put("contacts", Codec.array(state.contacts, Codec::write))
        put("conversations", Codec.array(state.conversations, Codec::write))
        put("drafts", Codec.array(state.drafts, Codec::write))
        put("filters", Codec.array(state.filters, Codec::write))
        state.preferences?.let { put("preferences", Codec.write(it)) }
        put("arrivals", Codec.array(state.arrivals, Codec::write))
        put("replies", kotlinx.serialization.json.JsonArray(state.replies.map(::JsonPrimitive)))
        state.account?.let { put("account", it.key) }
        put("recentSearches", kotlinx.serialization.json.JsonArray(state.recentSearches.map(::JsonPrimitive)))
        put("pairing", state.pairing)
        put("mode", state.mode.key)
    }.toString()

    fun read(text: String, defaultPairing: String): MailState {
        val json: JsonObject = Json.parseToJsonElement(text).jsonObject
        val instants = Instants { it }
        return MailState(
            signedIn = json.flag("signedIn"),
            personaId = json.textOrNull("personaId"),
            labels = json.list("labels").map(Codec::label),
            contacts = json.list("contacts").map(Codec::contact),
            conversations = json.list("conversations").map { Codec.conversation(it, instants) },
            drafts = json.list("drafts").map { Codec.draft(it, instants) },
            filters = json.list("filters").map(Codec::filter),
            preferences = (json["preferences"] as? JsonObject)?.let {
                Codec.preferences(it, Codec.outOfOffice(it.obj("outOfOffice")))
            },
            arrivals = json.list("arrivals").map(Codec::arrival),
            replies = json.texts("replies"),
            account = json.textOrNull("account")?.let(AccountId::of),
            recentSearches = json.texts("recentSearches"),
            pairing = json.textOrNull("pairing") ?: defaultPairing,
            mode = ModeChoice.of(json.textOrNull("mode")),
            now = 0,
        )
    }
}

/** A day the out-of-office reply names: `Mon 14 Dec`. */
fun When.awayDay(date: LocalDate): String = day(date)
