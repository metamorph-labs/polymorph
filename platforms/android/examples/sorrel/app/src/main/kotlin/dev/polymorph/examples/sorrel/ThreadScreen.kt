// One conversation, pushed over the list: its toolbar, the notices that say
// where it rests, the messages with the earlier ones folded, each message's
// quoted text folded, its pictures that open in the Lightbox and its other
// files as chips, a waiting message's Send now and Cancel, and the answers at
// the foot. Written by hand: a message is a composition of several members
// whose parts depend on the message, which a spec draws only as a flat case.

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAttachmentChip
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMLightbox
import dev.polymorph.ui.PMLightboxImage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMRichTextContentSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMToolbar
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/** A JSON tree as the members read one. */
fun JsonElement.pm(): PMJSONValue = when (this) {
    is JsonNull -> PMJSONValue.Null
    is JsonPrimitive -> when {
        isString -> PMJSONValue.Text(content)
        booleanOrNull != null -> PMJSONValue.Bool(booleanOrNull == true)
        doubleOrNull != null -> PMJSONValue.Number(doubleOrNull ?: 0.0)
        else -> PMJSONValue.Text(content)
    }
    is JsonArray -> PMJSONValue.Array(map { it.pm() })
    is JsonObject -> PMJSONValue.Object(map { (name, value) -> PMJSONMember(name, value.pm()) })
}

/** How many of the newest messages stay open; the ones before them are folded. */
private const val OPEN_MESSAGES = 2

@Composable
fun ThreadRoute(app: Sorrel, conversationId: String) {
    val state by app.store.state.collectAsState()
    val conversation = state.conversations.firstOrNull { it.id == conversationId }
    val status = loadStatus(app, "thread")
    val ids = setOf(conversationId)
    var picture by remember(conversationId) { mutableIntStateOf(-1) }
    val back = { app.back() }

    // Archiving or deleting moves on, as the person's setting says: to the next conversation, the
    // previous one, or the list.
    val spot by app.router.spot.collectAsState()
    val view = (spot.root as? Root.Mail)?.view ?: View.Inbox
    val order = remember(conversationId) { Mailbox.conversationsIn(state.conversations, view, state.now, state.account).map { it.id } }
    app.acts.onLeave = { left ->
        if (conversationId in left) {
            val next = Mailbox.neighbour(order, conversationId, state.preferences?.afterArchive ?: AfterArchive.Next)
                ?.takeIf { id -> app.store.state.value.conversations.any { it.id == id && it.id !in left } }
            if (next == null) app.back() else {
                app.router.replace(Destination.Thread(next))
                app.store.opened(next)
            }
        }
    }

    if (conversation == null) {
        PMDetailPage(loadStatus = PMLoadStatus.Ready, title = Words.Thread.MISSING_TITLE, backLabel = Words.Thread.BACK, onBack = back) {
            PMEmptyState(
                title = Words.Thread.MISSING_TITLE,
                description = Words.Thread.MISSING_BODY,
                icon = PMIconRole.Mail,
                action = { PMButton(label = Words.Thread.TO_INBOX, appearance = PMButtonAppearance.SoftAccent, onClick = { app.router.show(Root.Mail(View.Inbox)) }) },
            )
        }
        return
    }

    val pictures = conversation.messages.flatMap { message -> message.attachments.filter { it.art != null } }
    val now = state.now
    val draft = state.drafts.firstOrNull { it.conversationId == conversationId && it.mode != DraftMode.Forward }
    val labels = conversation.labels.mapNotNull { id -> state.labels.firstOrNull { it.id == id } }
    PMDetailPage(
        loadStatus = when {
            status is PMLoadStatus.Failed -> PMLoadStatus.Failed(Words.Thread.FAIL_BODY)
            conversation.fails && status != PMLoadStatus.Loading -> PMLoadStatus.Failed(Words.Thread.FAIL_BODY)
            else -> status
        },
        onRetry = {
            app.loads.retry("thread")
            app.store.retry(conversationId)
        },
        title = conversation.subject.ifBlank { Words.Rows.NO_SUBJECT },
        backLabel = Words.Thread.BACK,
        onBack = back,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMText(Words.Thread.messages(conversation.messages.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                app.store.persona()?.accounts?.get(conversation.account)?.let { PMBadge(it.label, tone = PMBadgeTone.Neutral) }
                labels.forEach { PMBadge(it.name, tone = it.tone.badge()) }
            }
        },
        actions = { PMToolbar(label = Words.Act.ACTIONS, items = app.acts.toolbar(ids), overflowLabel = Words.Act.MORE) },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            when {
                conversation.place == Place.Trash -> PMAlert(Words.Thread.TRASH_NOTICE, tone = PMAlertTone.Warning)
                Mailbox.isSnoozed(conversation, now) ->
                    PMAlert(Words.Thread.snoozeNotice(app.store.whenText.ahead(conversation.snoozedUntil ?: now)), tone = PMAlertTone.Info)
            }
            draft?.let {
                PMAlert(
                    tone = PMAlertTone.Info,
                    action = { PMButton(label = Words.Thread.OPEN_DRAFT, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.openDraft(it.id) }) },
                ) { PMText(Words.Thread.DRAFT_NOTICE) }
            }
            val messages = conversation.messages
            val folded = if (messages.size > OPEN_MESSAGES + 1) messages.dropLast(OPEN_MESSAGES) else emptyList()
            if (folded.isNotEmpty()) {
                PMCollapsible(label = Words.Thread.earlier(folded.size)) {
                    PMStack(gap = PMSpaceStep.S4) {
                        folded.forEach { message -> key(message.id) { MessageCard(app, conversation, message, state.contacts, pictures) { picture = it } } }
                    }
                }
            }
            messages.drop(folded.size).forEach { message ->
                key(message.id) { MessageCard(app, conversation, message, state.contacts, pictures) { picture = it } }
            }
            if (conversation.place != Place.Trash) {
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    PMButton(label = Words.Act.REPLY, icon = PMIconRole.Back, onClick = { answer(app, conversationId, DraftMode.Reply) })
                    PMButton(label = Words.Act.REPLY_ALL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { answer(app, conversationId, DraftMode.ReplyAll) })
                    PMButton(label = Words.Act.FORWARD, icon = PMIconRole.Forward, appearance = PMButtonAppearance.OutlineNeutral, onClick = { answer(app, conversationId, DraftMode.Forward) })
                }
            }
        }
    }
    if (pictures.isNotEmpty()) {
        PMLightbox(
            images = pictures.map { PMLightboxImage(src = Pictures.url(it.art.orEmpty()), alt = it.alt ?: it.name) },
            label = Words.Thread.PICTURES,
            index = maxOf(picture, 0).toDouble(),
            onIndexChange = { picture = it.toInt() },
            open = picture >= 0,
            onOpenChange = { if (!it) picture = -1 },
        )
    }
    LaunchedEffect(conversationId) { app.store.opened(conversationId) }
}

private fun answer(app: Sorrel, conversationId: String, mode: DraftMode, messageId: String? = null) {
    app.store.answer(conversationId, mode, messageId)?.let(app::openDraft)
}

fun LabelTone.badge(): PMBadgeTone = when (this) {
    LabelTone.Neutral -> PMBadgeTone.Neutral
    LabelTone.Accent -> PMBadgeTone.Accent
    LabelTone.Info -> PMBadgeTone.Info
    LabelTone.Success -> PMBadgeTone.Success
    LabelTone.Warning -> PMBadgeTone.Warning
    LabelTone.Danger -> PMBadgeTone.Danger
}

@Composable
private fun MessageCard(app: Sorrel, conversation: Conversation, message: Message, contacts: List<Contact>, pictures: List<Attachment>, onPicture: (Int) -> Unit) {
    val whenText = app.store.whenText
    val mine = Mailbox.isMine(message)
    val me = Words.Thread.ME
    val to = message.to.joinToString(", ") { if (it.email in app.store.myAddresses()) me else it.name }
    val cc = message.cc.joinToString(", ") { if (it.email in app.store.myAddresses()) me else it.name }
    val contact = contacts.firstOrNull { it.email.equals(message.from.email, ignoreCase = true) }
    val menu = buildList {
        if (!mine) add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Act.REPLY, icon = PMIconRole.Back, onSelect = { answer(app, conversation.id, DraftMode.Reply, message.id) })))
        add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Act.FORWARD, icon = PMIconRole.Forward, onSelect = { answer(app, conversation.id, DraftMode.Forward, message.id) })))
        contact?.let { add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Thread.VIEW_CONTACT, icon = PMIconRole.User, onSelect = { app.router.open(Destination.Person(it.id)) }))) }
    }
    PMCard {
        PMStack(gap = PMSpaceStep.S3) {
            PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Start, justify = PMInlineJustify.Between) {
                PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center) {
                    PMAvatar(name = message.from.name, size = PMControlSize.Md)
                    PMStack(gap = PMSpaceStep.S1) {
                        PMText(message.from.name)
                        PMText(
                            listOf(Words.Thread.to(to), cc.takeIf(String::isNotBlank)?.let(Words.Thread::cc)).filterNotNull().joinToString(" · "),
                            size = PMTextSize.Sm,
                            tone = PMTextTone.Secondary,
                        )
                        PMText(whenText.full(message.at), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
                PMMenu(
                    trigger = {
                        PMButton(
                            label = Words.Thread.from(message.from.name),
                            icon = PMIconRole.Overflow,
                            iconOnly = true,
                            size = PMControlSize.Sm,
                            appearance = PMButtonAppearance.GhostNeutral,
                        )
                    },
                    items = menu,
                )
            }
            when (message.state) {
                MessageState.Sending -> PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                    PMBadge(Words.Thread.SENDING, tone = PMBadgeTone.Info)
                    PMButton(label = Words.Compose.DISCARD_CANCEL.let { Words.Done.UNDO }, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral, onClick = {
                        app.store.unsend(message.id)?.let { id ->
                            app.notify(Words.Compose.UNDONE)
                            app.openDraft(id)
                        }
                    })
                }
                MessageState.Scheduled -> PMStack(gap = PMSpaceStep.S2) {
                    PMBadge(Words.Thread.scheduledFor(whenText.ahead(message.sendAt ?: message.at)), tone = PMBadgeTone.Info)
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        PMButton(label = Words.Thread.SEND_NOW, size = PMControlSize.Sm, icon = PMIconRole.Send, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.store.deliver(message.id) })
                        PMButton(label = Words.Thread.CANCEL_SEND, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral, onClick = {
                            app.store.unsend(message.id)?.let { id ->
                                app.notify(Words.Compose.CANCELLED)
                                app.openDraft(id)
                            }
                        })
                    }
                }
                else -> if (message.id.endsWith("-away")) PMBadge(Words.Thread.AUTO_REPLY, tone = PMBadgeTone.Neutral)
            }
            PMRichTextContent(value = message.body.pm())
            message.quoted?.let { quoted ->
                PMCollapsible(label = Words.Thread.QUOTED) {
                    PMStack(gap = PMSpaceStep.S2) {
                        PMText(Words.Thread.wrote(quoted.from.name, whenText.full(quoted.at)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                        PMRichTextContent(value = quoted.body.pm(), size = PMRichTextContentSize.Sm)
                    }
                }
            }
            if (message.attachments.isNotEmpty()) {
                PMStack(gap = PMSpaceStep.S2) {
                    PMText(Words.Thread.attachments(message.attachments.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    message.attachments.forEach { attachment ->
                        val art = attachment.art
                        if (art != null) {
                            PMImage(
                                src = Pictures.url(art),
                                alt = attachment.alt ?: attachment.name,
                                aspectRatio = PICTURE_RATIO,
                                fit = PMImageFit.Cover,
                                onClick = { onPicture(pictures.indexOfFirst { it.id == attachment.id }) },
                            )
                        } else {
                            PMAttachmentChip(name = attachment.name, size = attachment.size.toDouble(), icon = attachment.kind.icon())
                        }
                    }
                }
            }
        }
    }
}

private const val PICTURE_RATIO = 1.5

fun AttachmentKind.icon(): PMIconRole = when (this) {
    AttachmentKind.Picture -> PMIconRole.Artifact
    AttachmentKind.Pdf -> PMIconRole.Document
    AttachmentKind.Sheet -> PMIconRole.Table
    AttachmentKind.Document -> PMIconRole.Document
    AttachmentKind.Archive -> PMIconRole.Folder
    AttachmentKind.Calendar -> PMIconRole.Calendar
}
