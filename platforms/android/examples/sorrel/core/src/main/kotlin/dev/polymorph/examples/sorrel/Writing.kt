// What writing a message needs, as the web app's `logic/compose.ts` writes it:
// who a reply goes to, what a draft starts as, whether an address is one, and
// the message a draft becomes when it is sent.

package dev.polymorph.examples.sorrel

/** Why a draft cannot be sent yet. */
enum class SendProblem { NoRecipient, NoSubject }

object Writing {
    private val ADDRESS = Regex("^[^\\s@<>,;]+@[^\\s@<>,;]+\\.[^\\s@<>,;]+$")

    /** Whether a string is an address a message can go to. */
    fun isAddress(text: String): Boolean = ADDRESS.matches(text.trim())

    private fun same(a: String, b: String) = a.equals(b, ignoreCase = true)

    /** The party an address names: the contact that has it, else the address under its own name. */
    fun partyOf(email: String, contacts: List<Contact>): Party {
        val clean = email.trim()
        val contact = contacts.firstOrNull { same(it.email, clean) }
        return Party(contact?.name ?: clean, contact?.email ?: clean)
    }

    /** The parties with no address twice. The first of each stays. */
    fun distinct(parties: List<Party>): List<Party> = parties.distinctBy { it.email.lowercase() }

    private fun prefixed(subject: String, prefix: String): String =
        if (subject.trim().startsWith("$prefix:", ignoreCase = true)) subject else "$prefix: $subject"

    /** A conversation's subject as an answer of one kind carries it. */
    fun subjectFor(subject: String, mode: DraftMode): String = when (mode) {
        DraftMode.New -> subject
        DraftMode.Forward -> prefixed(subject, "Fwd")
        else -> prefixed(subject, "Re")
    }

    /** Who a reply to `message` goes to. A reply to the person's own message goes to whom it went. */
    fun replyRecipients(message: Message, mode: DraftMode, mine: List<String>): Pair<List<Party>, List<Party>> {
        val notMe = { party: Party -> mine.none { same(it, party.email) } }
        if (mode == DraftMode.Forward || mode == DraftMode.New) return emptyList<Party>() to emptyList()
        val to = if (Mailbox.isMine(message)) message.to else listOf(message.from)
        if (mode == DraftMode.Reply) return distinct(to) to emptyList()
        val others = if (Mailbox.isMine(message)) emptyList() else message.to.filter(notMe)
        val everyone = distinct(to + others)
        val cc = distinct(message.cc.filter(notMe)).filter { party -> everyone.none { same(it.email, party.email) } }
        return everyone to cc
    }

    /** A signature under an empty first line, which is where the person writes. */
    fun withSignature(signature: String): String = if (signature.isBlank()) "" else "\n\n$signature"

    /** A draft that answers or forwards the newest message of a conversation, or one message of it. */
    fun draftFor(
        conversation: Conversation,
        mode: DraftMode,
        id: String,
        at: Long,
        mine: List<String>,
        messageId: String? = null,
    ): Draft {
        val message = conversation.messages.firstOrNull { it.id == messageId } ?: Mailbox.latest(conversation)
        val (to, cc) = message?.let { replyRecipients(it, mode, mine) } ?: (emptyList<Party>() to emptyList())
        return Draft(
            id = id,
            mode = mode,
            conversationId = conversation.id,
            messageId = message?.id,
            account = conversation.account,
            to = to,
            cc = cc,
            subject = subjectFor(conversation.subject, mode),
            // An answer starts empty. The signature is for a new message.
            text = "",
            // A forward carries the files on. A reply does not, because its reader has them.
            attachments = if (mode == DraftMode.Forward) message?.attachments.orEmpty() else emptyList(),
            savedAt = at,
        )
    }

    /** An empty draft of a new message, to some people when the person asked to write to them. */
    fun blankDraft(id: String, at: Long, account: AccountId, signature: String, to: List<Party> = emptyList()) = Draft(
        id = id,
        mode = DraftMode.New,
        account = account,
        to = to,
        cc = emptyList(),
        subject = "",
        text = withSignature(signature),
        attachments = emptyList(),
        savedAt = at,
    )

    /** Whether a draft holds nothing the person wrote: a fresh one may be dropped without asking. */
    fun isUntouched(draft: Draft, signature: String): Boolean {
        val started = if (draft.mode == DraftMode.New) withSignature(signature) else ""
        return draft.to.isEmpty() && draft.cc.isEmpty() &&
            (draft.mode != DraftMode.New || draft.subject.isEmpty()) &&
            (draft.mode == DraftMode.Forward || draft.attachments.isEmpty()) &&
            draft.text.trim() == started.trim()
    }

    /** What stops a draft from being sent, or null. */
    fun sendProblem(draft: Draft): SendProblem? = when {
        draft.to.size + draft.cc.size == 0 -> SendProblem.NoRecipient
        draft.subject.isBlank() -> SendProblem.NoSubject
        else -> null
    }

    /**
     * The message a draft becomes. It waits out the undo window as sending, or for `sendAt` as
     * scheduled. A reply quotes the message it answers.
     */
    fun messageFrom(draft: Draft, from: Party, at: Long, answered: Message?, sendAt: Long? = null) = Message(
        id = "m-${draft.id}",
        from = from,
        to = draft.to,
        cc = draft.cc,
        at = at,
        body = RichText.fromText(draft.text),
        quoted = answered?.let { Quoted(it.from, it.at, it.body) },
        attachments = draft.attachments,
        read = true,
        state = if (sendAt == null) MessageState.Sending else MessageState.Scheduled,
        sendAt = sendAt,
    )

    /** The kind of file a name's extension says it is. */
    fun kindOf(name: String): AttachmentKind = when (name.substringAfterLast('.', "").lowercase()) {
        "png", "jpg", "jpeg", "gif", "webp", "svg", "heic" -> AttachmentKind.Picture
        "pdf" -> AttachmentKind.Pdf
        "xls", "xlsx", "csv", "numbers" -> AttachmentKind.Sheet
        "zip", "tar", "gz", "7z" -> AttachmentKind.Archive
        "ics" -> AttachmentKind.Calendar
        else -> AttachmentKind.Document
    }
}
