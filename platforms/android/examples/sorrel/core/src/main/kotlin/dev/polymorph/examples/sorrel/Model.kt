// The mailbox's records, as the web app's `data/types.ts` names them. An
// instant is milliseconds since the epoch. A message's body is the rich-text
// document the web writes (`polymorph-rich-text/1`), held as the JSON tree the
// thread's RichTextContent draws.

package dev.polymorph.examples.sorrel

import kotlinx.serialization.json.JsonElement

/** The two addresses the person reads in one mailbox. */
enum class AccountId(val key: String) {
    Work("work"),
    Personal("personal");

    companion object {
        fun of(key: String): AccountId = entries.first { it.key == key }
    }
}

data class Account(val id: AccountId, val label: String, val email: String)

/** Where a conversation rests. Sent, drafts, starred, snoozed and scheduled are views, not places. */
enum class Place(val key: String) {
    Inbox("inbox"),
    Archive("archive"),
    Trash("trash");

    companion object {
        fun of(key: String): Place = entries.first { it.key == key }
    }
}

/** A badge tone a label wears. */
enum class LabelTone(val key: String) {
    Neutral("neutral"),
    Accent("accent"),
    Info("info"),
    Success("success"),
    Warning("warning"),
    Danger("danger");

    companion object {
        fun of(key: String): LabelTone = entries.firstOrNull { it.key == key } ?: Neutral
    }
}

data class Label(val id: String, val name: String, val tone: LabelTone)

/** Someone a message is from or to. The address identifies them, and a contact may share it. */
data class Party(val name: String, val email: String)

enum class AttachmentKind(val key: String) {
    Picture("picture"),
    Pdf("pdf"),
    Sheet("sheet"),
    Document("document"),
    Archive("archive"),
    Calendar("calendar");

    companion object {
        fun of(key: String): AttachmentKind = entries.firstOrNull { it.key == key } ?: Document
    }
}

data class Attachment(
    val id: String,
    val name: String,
    val kind: AttachmentKind,
    /** Bytes. */
    val size: Long,
    /** For a picture: the name of its drawing, without the extension. */
    val art: String? = null,
    /** For a picture: what it shows, its alternative text. */
    val alt: String? = null,
)

/**
 * `Received` came from someone else. `Sent` left the outbox. `Sending` waits out the undo window,
 * and `Scheduled` waits for `sendAt`.
 */
enum class MessageState(val key: String) {
    Received("received"),
    Sent("sent"),
    Sending("sending"),
    Scheduled("scheduled");

    companion object {
        fun of(key: String): MessageState = entries.first { it.key == key }
    }
}

/** The message a reply answers, quoted under its body. */
data class Quoted(val from: Party, val at: Long, val body: JsonElement)

data class Message(
    val id: String,
    val from: Party,
    val to: List<Party>,
    val cc: List<Party>,
    /** When it was sent or received. For a scheduled message, when it was written. */
    val at: Long,
    val body: JsonElement,
    val quoted: Quoted? = null,
    val attachments: List<Attachment> = emptyList(),
    val read: Boolean,
    val state: MessageState,
    /** For a scheduled message: the instant it leaves. */
    val sendAt: Long? = null,
)

data class Conversation(
    val id: String,
    val account: AccountId,
    val subject: String,
    val messages: List<Message>,
    val labels: List<String>,
    val starred: Boolean,
    val place: Place,
    /** While it is in the future the conversation is out of the inbox. */
    val snoozedUntil: Long? = null,
    /** The conversation came back from a snooze and has not been opened since. */
    val returned: Boolean = false,
    /** The seeded conversation whose messages fail to load until the person tries again. */
    val fails: Boolean = false,
)

enum class DraftMode(val key: String) {
    New("new"),
    Reply("reply"),
    ReplyAll("replyAll"),
    Forward("forward");

    companion object {
        fun of(key: String): DraftMode = entries.first { it.key == key }
    }
}

data class Draft(
    val id: String,
    val mode: DraftMode,
    /** The conversation a reply or a forward belongs to. */
    val conversationId: String? = null,
    /** The message it answers or forwards. */
    val messageId: String? = null,
    val account: AccountId,
    val to: List<Party>,
    val cc: List<Party>,
    val subject: String,
    /** What the person writes, as plain text: Android writes a message in a Textarea. */
    val text: String,
    val attachments: List<Attachment>,
    val savedAt: Long,
)

enum class ContactKind(val key: String) {
    Work("work"),
    Personal("personal");

    companion object {
        fun of(key: String): ContactKind = entries.firstOrNull { it.key == key } ?: Work
    }
}

data class Contact(
    val id: String,
    val name: String,
    val email: String,
    val company: String,
    val role: String,
    val phone: String,
    val notes: String,
    val favourite: Boolean,
    val kind: ContactKind,
)

enum class FilterField(val key: String) {
    From("from"),
    Subject("subject"),
    Body("body");

    companion object {
        fun of(key: String): FilterField = entries.first { it.key == key }
    }
}

enum class FilterAction(val key: String) {
    Label("label"),
    Star("star"),
    Archive("archive"),
    Read("read");

    companion object {
        fun of(key: String): FilterAction = entries.first { it.key == key }
    }
}

data class Filter(
    val id: String,
    val name: String,
    val field: FilterField,
    /** The text the field holds, compared without case. */
    val contains: String,
    val action: FilterAction,
    /** For a label action: the label it applies. */
    val labelId: String? = null,
    val enabled: Boolean,
)

/** The out-of-office reply. Its dates are days of the device's calendar, both inclusive. */
data class OutOfOffice(
    val on: Boolean,
    val start: java.time.LocalDate,
    val end: java.time.LocalDate,
    val subject: String,
    val message: String,
)

enum class AfterArchive(val key: String) {
    Next("next"),
    Previous("previous"),
    List("list");

    companion object {
        fun of(key: String): AfterArchive = entries.firstOrNull { it.key == key } ?: Next
    }
}

data class Preferences(
    val name: String,
    /** Seconds a sent message waits before it leaves: 5, 10 or 20. */
    val undoSeconds: Int,
    val markReadOnOpen: Boolean,
    val afterArchive: AfterArchive,
    /** Whether the scripted correspondents answer. */
    val liveReplies: Boolean,
    /** Each address's signature, as plain text. */
    val signatures: Map<AccountId, String>,
    val outOfOffice: OutOfOffice,
)

/** A message that arrives during the session: into a seeded conversation, or as a new one. */
data class Arrival(
    /** The conversation it joins. Null for a new conversation. */
    val conversationId: String? = null,
    val account: AccountId,
    val subject: String,
    val from: Party,
    val body: JsonElement,
    val attachments: List<Attachment>,
    val labels: List<String>,
)

/** A stand-in account the sign-in screen offers. */
data class Persona(
    val id: String,
    val name: String,
    val role: String,
    val accounts: Map<AccountId, Account>,
)

/** Everything one persona's mailbox starts from, resolved against one instant. */
data class Seed(
    val labels: List<Label>,
    val contacts: List<Contact>,
    val conversations: List<Conversation>,
    val drafts: List<Draft>,
    val filters: List<Filter>,
    val preferences: Preferences,
    /** In the order they arrive. */
    val arrivals: List<Arrival>,
    /** Lines a scripted correspondent answers with, chosen by the conversation. */
    val replies: List<String>,
)
