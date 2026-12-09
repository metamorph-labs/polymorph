// The records as JSON, both ways. One reader reads the bundled data, whose
// instants are minutes from the launch, and the file the app keeps, whose
// instants are milliseconds since the epoch: each call says how to read an
// instant. One writer writes the kept file.

package dev.polymorph.examples.sorrel

import java.time.LocalDate
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/** How a record's instants are written: minutes from the launch, or milliseconds since the epoch. */
fun interface Instants {
    fun read(value: Long): Long
}

internal fun JsonObject.text(name: String): String = this[name]?.jsonPrimitive?.contentOrNull.orEmpty()

internal fun JsonObject.textOrNull(name: String): String? =
    (this[name] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull

internal fun JsonObject.flag(name: String): Boolean = (this[name] as? JsonPrimitive)?.booleanOrNull ?: false

internal fun JsonObject.long(name: String): Long? = (this[name] as? JsonPrimitive)?.longOrNull

internal fun JsonObject.list(name: String): List<JsonObject> =
    (this[name] as? JsonArray)?.map { it.jsonObject } ?: emptyList()

internal fun JsonObject.texts(name: String): List<String> =
    (this[name] as? JsonArray)?.map { it.jsonPrimitive.content } ?: emptyList()

internal fun JsonObject.obj(name: String): JsonObject = this[name]?.jsonObject ?: JsonObject(emptyMap())

object Codec {
    /* Reading ------------------------------------------------------------------ */

    fun party(json: JsonObject) = Party(json.text("name"), json.text("email"))

    fun attachment(json: JsonObject) = Attachment(
        id = json.text("id"),
        name = json.text("name"),
        kind = AttachmentKind.of(json.text("kind")),
        size = json.long("size") ?: 0,
        art = json.textOrNull("art"),
        alt = json.textOrNull("alt"),
    )

    fun message(json: JsonObject, instants: Instants) = Message(
        id = json.text("id"),
        from = party(json.obj("from")),
        to = json.list("to").map(::party),
        cc = json.list("cc").map(::party),
        at = instants.read(json.long("at") ?: 0),
        body = json["body"] ?: RichText.fromText(""),
        quoted = (json["quoted"] as? JsonObject)?.let {
            Quoted(party(it.obj("from")), instants.read(it.long("at") ?: 0), it["body"] ?: RichText.fromText(""))
        },
        attachments = json.list("attachments").map(::attachment),
        read = json.flag("read"),
        state = MessageState.of(json.text("state")),
        sendAt = json.long("sendAt")?.let(instants::read),
    )

    fun conversation(json: JsonObject, instants: Instants) = Conversation(
        id = json.text("id"),
        account = AccountId.of(json.text("account")),
        subject = json.text("subject"),
        messages = json.list("messages").map { message(it, instants) },
        labels = json.texts("labels"),
        starred = json.flag("starred"),
        place = Place.of(json.text("place")),
        snoozedUntil = json.long("snoozedUntil")?.let(instants::read),
        returned = json.flag("returned"),
        fails = json.flag("fails"),
    )

    /** A draft's words are `text`; the bundled data writes them as a document in `body`. */
    fun draft(json: JsonObject, instants: Instants) = Draft(
        id = json.text("id"),
        mode = DraftMode.of(json.text("mode")),
        conversationId = json.textOrNull("conversationId"),
        messageId = json.textOrNull("messageId"),
        account = AccountId.of(json.text("account")),
        to = json.list("to").map(::party),
        cc = json.list("cc").map(::party),
        subject = json.text("subject"),
        text = json.textOrNull("text") ?: json["body"]?.let(RichText::plainText).orEmpty(),
        attachments = json.list("attachments").map(::attachment),
        savedAt = instants.read(json.long("savedAt") ?: 0),
    )

    fun label(json: JsonObject) = Label(json.text("id"), json.text("name"), LabelTone.of(json.text("tone")))

    fun contact(json: JsonObject) = Contact(
        id = json.text("id"),
        name = json.text("name"),
        email = json.text("email"),
        company = json.text("company"),
        role = json.text("role"),
        phone = json.text("phone"),
        notes = json.text("notes"),
        favourite = json.flag("favourite"),
        kind = ContactKind.of(json.text("kind")),
    )

    fun filter(json: JsonObject) = Filter(
        id = json.text("id"),
        name = json.text("name"),
        field = FilterField.of(json.text("field")),
        contains = json.text("contains"),
        action = FilterAction.of(json.text("action")),
        labelId = json.textOrNull("labelId"),
        enabled = json.flag("enabled"),
    )

    fun arrival(json: JsonObject) = Arrival(
        conversationId = json.textOrNull("conversationId"),
        account = AccountId.of(json.text("account")),
        subject = json.text("subject"),
        from = party(json.obj("from")),
        body = json["body"] ?: RichText.fromText(""),
        attachments = json.list("attachments").map(::attachment),
        labels = json.texts("labels"),
    )

    fun persona(json: JsonObject) = Persona(
        id = json.text("id"),
        name = json.text("name"),
        role = json.text("role"),
        accounts = json.obj("accounts").mapNotNull { (key, value) ->
            val id = AccountId.entries.firstOrNull { it.key == key } ?: return@mapNotNull null
            val account = value.jsonObject
            id to Account(id, account.text("label"), account.text("email"))
        }.toMap(),
    )

    /** A signature is a document in the bundled data and text in the kept file. */
    private fun signature(value: JsonElement?): String = when (value) {
        null, is JsonNull -> ""
        is JsonPrimitive -> value.content
        else -> RichText.plainText(value)
    }

    fun preferences(json: JsonObject, outOfOffice: OutOfOffice) = Preferences(
        name = json.text("name"),
        undoSeconds = json.long("undoSeconds")?.toInt() ?: 10,
        markReadOnOpen = json.flag("markReadOnOpen"),
        afterArchive = AfterArchive.of(json.text("afterArchive")),
        liveReplies = json.flag("liveReplies"),
        signatures = AccountId.entries.associateWith { signature(json.obj("signatures")[it.key]) },
        outOfOffice = outOfOffice,
    )

    fun outOfOffice(json: JsonObject) = OutOfOffice(
        on = json.flag("on"),
        start = LocalDate.parse(json.text("start")),
        end = LocalDate.parse(json.text("end")),
        subject = json.text("subject"),
        message = json.text("message"),
    )

    /* Writing ------------------------------------------------------------------ */

    fun write(party: Party): JsonObject = buildJsonObject {
        put("name", party.name)
        put("email", party.email)
    }

    fun write(attachment: Attachment): JsonObject = buildJsonObject {
        put("id", attachment.id)
        put("name", attachment.name)
        put("kind", attachment.kind.key)
        put("size", attachment.size)
        attachment.art?.let { put("art", it) }
        attachment.alt?.let { put("alt", it) }
    }

    private fun parties(list: List<Party>): JsonArray = JsonArray(list.map { write(it) })

    private fun files(list: List<Attachment>): JsonArray = JsonArray(list.map { write(it) })

    private fun strings(list: List<String>) = JsonArray(list.map(::JsonPrimitive))

    fun write(message: Message): JsonObject = buildJsonObject {
        put("id", message.id)
        put("from", write(message.from))
        put("to", parties(message.to))
        put("cc", parties(message.cc))
        put("at", message.at)
        put("body", message.body)
        message.quoted?.let {
            put(
                "quoted",
                buildJsonObject {
                    put("from", write(it.from))
                    put("at", it.at)
                    put("body", it.body)
                },
            )
        }
        put("attachments", files(message.attachments))
        put("read", message.read)
        put("state", message.state.key)
        message.sendAt?.let { put("sendAt", it) }
    }

    fun write(conversation: Conversation): JsonObject = buildJsonObject {
        put("id", conversation.id)
        put("account", conversation.account.key)
        put("subject", conversation.subject)
        put("messages", JsonArray(conversation.messages.map { write(it) }))
        put("labels", strings(conversation.labels))
        put("starred", conversation.starred)
        put("place", conversation.place.key)
        conversation.snoozedUntil?.let { put("snoozedUntil", it) }
        if (conversation.returned) put("returned", true)
        if (conversation.fails) put("fails", true)
    }

    fun write(draft: Draft): JsonObject = buildJsonObject {
        put("id", draft.id)
        put("mode", draft.mode.key)
        draft.conversationId?.let { put("conversationId", it) }
        draft.messageId?.let { put("messageId", it) }
        put("account", draft.account.key)
        put("to", parties(draft.to))
        put("cc", parties(draft.cc))
        put("subject", draft.subject)
        put("text", draft.text)
        put("attachments", files(draft.attachments))
        put("savedAt", draft.savedAt)
    }

    fun write(label: Label): JsonObject = buildJsonObject {
        put("id", label.id)
        put("name", label.name)
        put("tone", label.tone.key)
    }

    fun write(contact: Contact): JsonObject = buildJsonObject {
        put("id", contact.id)
        put("name", contact.name)
        put("email", contact.email)
        put("company", contact.company)
        put("role", contact.role)
        put("phone", contact.phone)
        put("notes", contact.notes)
        put("favourite", contact.favourite)
        put("kind", contact.kind.key)
    }

    fun write(filter: Filter): JsonObject = buildJsonObject {
        put("id", filter.id)
        put("name", filter.name)
        put("field", filter.field.key)
        put("contains", filter.contains)
        put("action", filter.action.key)
        filter.labelId?.let { put("labelId", it) }
        put("enabled", filter.enabled)
    }

    fun write(arrival: Arrival): JsonObject = buildJsonObject {
        arrival.conversationId?.let { put("conversationId", it) }
        put("account", arrival.account.key)
        put("subject", arrival.subject)
        put("from", write(arrival.from))
        put("body", arrival.body)
        put("attachments", files(arrival.attachments))
        put("labels", strings(arrival.labels))
    }

    fun write(preferences: Preferences): JsonObject = buildJsonObject {
        put("name", preferences.name)
        put("undoSeconds", preferences.undoSeconds)
        put("markReadOnOpen", preferences.markReadOnOpen)
        put("afterArchive", preferences.afterArchive.key)
        put("liveReplies", preferences.liveReplies)
        put(
            "signatures",
            buildJsonObject { preferences.signatures.forEach { (account, text) -> put(account.key, text) } },
        )
        put(
            "outOfOffice",
            buildJsonObject {
                val away = preferences.outOfOffice
                put("on", away.on)
                put("start", away.start.toString())
                put("end", away.end.toString())
                put("subject", away.subject)
                put("message", away.message)
            },
        )
    }

    fun <T> array(items: List<T>, write: (T) -> JsonObject) = buildJsonArray { items.forEach { add(write(it)) } }
}
