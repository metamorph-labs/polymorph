// A conversation with Fern: the thread of the branch being read, each reply's
// reasoning, plan, tools, prose with its citations, approvals and the artifacts
// it wrote, and the composer with its attachments. Written by hand, because a
// reply's parts, its actions and the sheets beside the thread take what the spec
// format has no form for.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.platform.LocalUriHandler
import dev.polymorph.ui.PMApprovalCard
import dev.polymorph.ui.PMApprovalCardDecision
import dev.polymorph.ui.PMApprovalCardTone
import dev.polymorph.ui.PMAttachmentChip
import dev.polymorph.ui.PMAttachmentStatus
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChatMessage
import dev.polymorph.ui.PMChatMessageRole
import dev.polymorph.ui.PMChatMessageStatus
import dev.polymorph.ui.PMChatThread
import dev.polymorph.ui.PMChatThreadMessages
import dev.polymorph.ui.PMCitationSource
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMConversationPage
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFileRejection
import dev.polymorph.ui.PMFileRejectionReason
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMMarkdown
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMPlan
import dev.polymorph.ui.PMPlanStatus
import dev.polymorph.ui.PMPlanStep
import dev.polymorph.ui.PMPromptAttachment
import dev.polymorph.ui.PMPromptInput
import dev.polymorph.ui.PMPromptInputMessages
import dev.polymorph.ui.PMReasoningDisclosure
import dev.polymorph.ui.PMSourceList
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMToolCall
import dev.polymorph.ui.PMToolCallStatus
import java.time.Instant
import kotlinx.coroutines.launch

/** A file in the composer: read, being read, or refused, with its paragraphs once read. */
private data class Pending(
    val id: String,
    val name: String,
    val size: Long,
    val status: PMAttachmentStatus,
    val message: String? = null,
    val paragraphs: List<String> = emptyList(),
)

/** The app's own addresses, followed by its router: a citation's mark opens the source at the paragraph. */
@Composable
fun AppLinks(app: Understory, content: @Composable () -> Unit) {
    val outer = LocalUriHandler.current
    val handler = remember(app, outer) {
        object : UriHandler {
            override fun openUri(uri: String) {
                val (sourceId, paragraph) = Links.parse(uri) ?: return outer.openUri(uri)
                app.router.open(Destination.SourceView(sourceId, paragraph))
            }
        }
    }
    CompositionLocalProvider(LocalUriHandler provides handler) { content() }
}

@Composable
fun ChatRoute(app: Understory, at: Destination.Chat) {
    val state by app.store.state.collectAsState()
    val fresh by app.fresh.collectAsState()
    val workspace = state.workspace
    val conversation = workspace.conversation(at.conversationId)
    val project = workspace.project(conversation?.projectId ?: at.projectId)
    if (project == null || (conversation == null && at.conversationId !in fresh)) {
        Missing(Words.Chat.GONE_TITLE, Words.Chat.GONE_BODY, Words.Missing.HISTORY) {
            app.router.back()
            app.router.select(Tab.History)
        }
        return
    }
    AppLinks(app) { Chat(app, state, project, conversation, at.conversationId) }
}

@Composable
private fun Chat(app: Understory, state: AppState, project: Project, conversation: Conversation?, conversationId: String) {
    val workspace = state.workspace
    val me = state.person(state.me)
    val drafts by app.drafts.collectAsState()
    val draft = drafts[conversationId] ?: ""
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val pending = remember(conversationId) { mutableStateListOf<Pending>() }
    var sourcesOf by rememberSaveable(conversationId) { mutableStateOf<String?>(null) }
    var editing by rememberSaveable(conversationId) { mutableStateOf<String?>(null) }
    var editText by rememberSaveable(conversationId) { mutableStateOf("") }
    var renaming by rememberSaveable(conversationId) { mutableStateOf(false) }
    var renameValue by rememberSaveable(conversationId) { mutableStateOf("") }
    var deleting by rememberSaveable(conversationId) { mutableStateOf(false) }
    val sources = workspace.sourcesOf(project.id)
    val thread = if (conversation == null || heldEmpty(app)) emptyList() else Tree.thread(conversation)
    val running = conversation?.let { Tree.running(it) }
    val archived = conversation?.archivedAt != null
    val now = app.now
    val playbook = app.store.playbookOf(project.id)
    val lastArtifact = thread.lastOrNull()?.takeIf { !it.fromPerson && it.status == MessageStatus.Complete }?.parts
        ?.filterIsInstance<Part.ArtifactRef>()?.lastOrNull()?.let { workspace.artifact(it.artifactId) }
    val suggested = when {
        thread.isEmpty() -> playbook?.prompts ?: Words.Chat.GENERIC_PROMPTS
        lastArtifact != null -> Words.Chat.FOLLOW_UPS[lastArtifact.kind].orEmpty()
        else -> emptyList()
    }

    fun send(text: String) {
        val ready = pending.filter { it.status == PMAttachmentStatus.Done }
        if (text.isBlank() && ready.isEmpty()) return
        val at = Instant.now()
        val added = mutableListOf<Source>()
        val attachments = ready.map { file ->
            val sourceId = app.store.newId("s")
            added += Uploads.source(sourceId, project.id, file.name, me?.name ?: "", at, file.paragraphs)
            Attachment(file.id, file.name, file.size, sourceId)
        }
        app.store.send(Prompt(project.id, conversationId, text.trim(), attachments, added))
        app.setDraft(conversationId, "")
        pending.clear()
    }

    fun attach(files: List<PMFile>) {
        for (file in files) {
            val id = app.store.newId("f")
            pending += Pending(id, file.name, file.size.toLong(), PMAttachmentStatus.Uploading)
            scope.launch {
                val read = Files.read(context, file)
                val index = pending.indexOfFirst { it.id == id }
                if (index < 0) return@launch
                pending[index] = when (read) {
                    is Read.Text -> pending[index].copy(status = PMAttachmentStatus.Done, paragraphs = read.paragraphs)
                    is Read.Refused -> pending[index].copy(status = PMAttachmentStatus.Error, message = read.message)
                }
            }
        }
    }

    fun reject(rejections: List<PMFileRejection>) {
        for (rejection in rejections) {
            pending += Pending(
                id = app.store.newId("f"),
                name = rejection.file.name,
                size = rejection.file.size.toLong(),
                status = PMAttachmentStatus.Error,
                message = if (rejection.reason == PMFileRejectionReason.Size) Words.Chat.TOO_BIG else Words.Chat.WRONG_TYPE,
            )
        }
    }

    PMConversationPage(
        loadStatus = loadStatus(app, "chat:$conversationId"),
        onRetry = { app.loads.retry("chat:$conversationId") },
        title = conversation?.title?.ifBlank { null } ?: Words.Chat.NEW_TITLE,
        description = Words.Chat.description(project.name, sources.size),
        backLabel = Words.Load.BACK,
        onBack = { app.router.back() },
        actions = conversation?.let { held ->
            {
                PMMenu(
                    align = PMMenuAlign.End,
                    trigger = { PMButton(label = Words.Chat.MORE, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Overflow, iconOnly = true) },
                    items = conversationMenu(
                        app,
                        held,
                        onRename = {
                            renameValue = held.title
                            renaming = true
                        },
                        onDelete = { deleting = true },
                    ),
                )
            }
        },
        thread = {
            PMChatThread(
                label = Words.Chat.THREAD,
                streaming = running != null,
                messages = PMChatThreadMessages(jumpToLatest = Words.Chat.JUMP),
                empty = {
                    PMEmptyState(
                        title = Words.Chat.emptyTitle(project.name),
                        description = if (sources.isEmpty()) Words.Chat.EMPTY_BODY_NONE else Words.Chat.emptyBody(sources.size),
                        icon = PMIconRole.Comment,
                    )
                },
            ) {
                thread.forEach { message ->
                    if (message.fromPerson) {
                        PersonMessage(app, conversation!!, message, me?.name ?: Words.Chat.YOU, now, archived) {
                            editText = message.text
                            editing = message.id
                        }
                    } else {
                        Reply(app, state, conversation!!, message, now, archived) { sourcesOf = message.id }
                    }
                }
            }
        },
        composer = {
            if (archived) {
                PMBanner(
                    tone = PMBannerTone.Info,
                    action = {
                        PMButton(label = Words.Chat.RESTORE_IT, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Undo, onClick = {
                            app.store.archiveConversation(conversationId, false)
                            app.notify(Words.Chat.RESTORED)
                        })
                    },
                ) { PMText(text = Words.Chat.archived(Words.day(conversation.archivedAt!!))) }
            } else {
                PMPromptInput(
                    label = Words.Chat.COMPOSER,
                    value = draft,
                    onChange = { app.setDraft(conversationId, it) },
                    onSubmit = ::send,
                    onStop = { app.store.stop(conversationId) },
                    streaming = running != null,
                    placeholder = Words.Chat.PLACEHOLDER,
                    attachments = pending.map { PMPromptAttachment(it.id, it.name, it.size.toDouble(), it.status, it.message) },
                    onRemoveAttachment = { id -> pending.removeAll { it.id == id } },
                    onAttach = ::attach,
                    onReject = ::reject,
                    accept = Uploads.ACCEPT,
                    multiple = true,
                    maxSize = Uploads.MAX_BYTES.toDouble(),
                    suggestedPrompts = suggested,
                    hint = Words.Chat.HINT,
                    messages = PMPromptInputMessages(
                        send = Words.Chat.SEND,
                        stop = Words.Chat.STOP,
                        attach = Words.Chat.ATTACH,
                        remove = Words.Chat::removeFile,
                        uploading = Words.Chat::reading,
                        suggestedPrompts = Words.Chat.SUGGESTED,
                    ),
                )
            }
        },
    )

    // The passages a reply rests on, in a sheet from the bottom.
    val citing = conversation?.messages?.firstOrNull { it.id == sourcesOf }
    PMDrawer(
        title = Words.Passages.TITLE,
        description = citing?.let { Words.Passages.description(it.cites.size) },
        side = PMDrawerSide.Bottom,
        open = citing != null,
        onOpenChange = { if (!it) sourcesOf = null },
        closeLabel = Words.Passages.CLOSE,
    ) {
        citing?.let { message -> PMSourceList(sources = citations(workspace, message), label = Words.Passages.TITLE) }
    }

    val edited = conversation?.messages?.firstOrNull { it.id == editing }
    PMDialog(
        title = Words.Turn.EDIT_TITLE,
        description = Words.Turn.EDIT_HELP,
        open = edited != null,
        onOpenChange = { if (!it) editing = null },
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Turn.EDIT_CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { editing = null })
                PMButton(label = Words.Turn.EDIT_SEND, appearance = PMButtonAppearance.SolidAccent, disabled = editText.isBlank(), onClick = {
                    val id = editing ?: return@PMButton
                    editing = null
                    app.store.edit(conversationId, id, editText.trim())
                })
            }
        },
    ) {
        PMFormField(label = Words.Turn.EDIT_LABEL) { PMTextarea(value = editText, onChange = { editText = it }, rows = 4.0, autosize = true) }
    }

    if (conversation != null) {
        PMDialog(
            title = Words.Rename.CONVERSATION,
            open = renaming,
            onOpenChange = { renaming = it },
            footer = {
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                    PMButton(label = Words.Rename.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { renaming = false })
                    PMButton(label = Words.Rename.SAVE, appearance = PMButtonAppearance.SolidAccent, disabled = renameValue.isBlank(), onClick = {
                        renaming = false
                        app.store.renameConversation(conversation.id, renameValue.trim())
                        app.notify(Words.Conversations.RENAMED)
                    })
                }
            },
        ) {
            PMFormField(label = Words.Rename.LABEL, required = true, error = Words.Rename.CONVERSATION_REQUIRED.takeIf { renameValue.isBlank() }) {
                PMInput(value = renameValue, onChange = { renameValue = it })
            }
        }
        PMConfirmDialog(
            title = Words.Conversations.deleteTitle(conversation.title),
            description = Words.Conversations.DELETE_BODY,
            confirmLabel = Words.Conversations.DELETE_CONFIRM,
            cancelLabel = Words.Conversations.KEEP,
            tone = PMConfirmDialogTone.Danger,
            open = deleting,
            onOpenChange = { deleting = it },
            onConfirm = {
                deleting = false
                val removed = app.store.deleteConversation(conversation.id)
                app.router.back()
                app.removed(Words.Conversations.deleted(conversation.title), removed)
            },
        )
    }
}

/** A reply's cited passages as SourceList and Markdown take them, in the order `[n]` numbers them. */
fun citations(workspace: Workspace, message: Message): List<PMCitationSource> = message.cites.map { cite ->
    workspace.source(cite.sourceId)?.citation(cite.paragraph) ?: PMCitationSource(title = Words.Turn.REMOVED_SOURCE, snippet = Words.Passages.REMOVED)
}

@Composable
private fun PersonMessage(app: Understory, conversation: Conversation, message: Message, author: String, now: Instant, archived: Boolean, onEdit: () -> Unit) {
    PMChatMessage(
        role = PMChatMessageRole.User,
        author = author,
        time = Words.ago(message.at, now),
        actions = {
            PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center, wrap = true) {
                if (!archived) {
                    PMButton(label = Words.Turn.EDIT, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Edit, iconOnly = true, onClick = onEdit)
                }
                Versions(app, conversation, message)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S2) {
            if (message.text.isNotBlank()) PMText(text = message.text)
            if (message.attachments.isNotEmpty()) {
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    message.attachments.forEach { PMAttachmentChip(name = it.name, size = it.size.toDouble(), icon = PMIconRole.Document) }
                }
            }
        }
    }
}

/** The switcher between the versions of a turn: the one before, where this one stands, the one after. */
@Composable
private fun Versions(app: Understory, conversation: Conversation, message: Message) {
    val standing = Tree.standing(conversation, message)
    if (standing.count < 2) return
    PMButton(
        label = Words.Turn.PREVIOUS,
        appearance = PMButtonAppearance.GhostNeutral,
        size = PMControlSize.Sm,
        icon = PMIconRole.Previous,
        iconOnly = true,
        disabled = standing.previous == null,
        onClick = { standing.previous?.let { app.store.showBranch(conversation.id, it) } },
    )
    PMText(text = Words.Turn.place(standing.place, standing.count), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
    PMButton(
        label = Words.Turn.NEXT,
        appearance = PMButtonAppearance.GhostNeutral,
        size = PMControlSize.Sm,
        icon = PMIconRole.Next,
        iconOnly = true,
        disabled = standing.next == null,
        onClick = { standing.next?.let { app.store.showBranch(conversation.id, it) } },
    )
}

@Composable
private fun Reply(app: Understory, state: AppState, conversation: Conversation, message: Message, now: Instant, archived: Boolean, onSources: () -> Unit) {
    val workspace = state.workspace
    val ref = Ref(conversation.id, message.id)
    val cited = citations(workspace, message)
    val done = !message.status.running
    PMChatMessage(
        role = PMChatMessageRole.Assistant,
        author = Words.ASSISTANT,
        time = Words.ago(message.at, now),
        status = when (message.status) {
            MessageStatus.Streaming -> PMChatMessageStatus.Streaming
            MessageStatus.Waiting, MessageStatus.Complete -> PMChatMessageStatus.Complete
            MessageStatus.Stopped -> PMChatMessageStatus.Stopped
            MessageStatus.Error -> PMChatMessageStatus.Error
        },
        statusMessage = when (message.status) {
            MessageStatus.Stopped -> Words.Turn.STOPPED
            MessageStatus.Error -> Words.Turn.FAILED
            else -> null
        },
        actions = if (!done) {
            null
        } else {
            {
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center, wrap = true) {
                    if (message.spoken.isNotBlank()) {
                        PMCopyButton(value = message.spoken, label = Words.Turn.COPY, copiedLabel = Words.Turn.COPIED, size = PMCopyButtonSize.Sm)
                    }
                    if (!archived) {
                        PMButton(
                            label = if (message.status == MessageStatus.Error) Words.Turn.RETRY else Words.Turn.REGENERATE,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            icon = PMIconRole.Refresh,
                            iconOnly = true,
                            onClick = { message.parentId?.let { app.store.regenerate(conversation.id, it) } },
                        )
                    }
                    PMButton(
                        label = Words.Turn.HELPFUL,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        icon = PMIconRole.Helpful,
                        iconOnly = true,
                        pressed = message.feedback == "helpful",
                        onClick = {
                            if (message.feedback != "helpful") app.notify(Words.Turn.THANKS)
                            app.store.feedback(ref, "helpful")
                        },
                    )
                    PMButton(
                        label = Words.Turn.UNHELPFUL,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        icon = PMIconRole.Unhelpful,
                        iconOnly = true,
                        pressed = message.feedback == "unhelpful",
                        onClick = {
                            if (message.feedback != "unhelpful") app.notify(Words.Turn.THANKS)
                            app.store.feedback(ref, "unhelpful")
                        },
                    )
                    if (cited.isNotEmpty()) {
                        PMButton(label = Words.Turn.VIEW_SOURCES, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Cite, iconOnly = true, onClick = onSources)
                    }
                    Versions(app, conversation, message)
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            val last = message.parts.lastIndex
            message.parts.forEachIndexed { index, part ->
                ReplyPart(app, state, conversation, message, part, streaming = message.status == MessageStatus.Streaming && index == last, cited)
            }
        }
    }
}

@Composable
private fun ReplyPart(app: Understory, state: AppState, conversation: Conversation, message: Message, part: Part, streaming: Boolean, cited: List<PMCitationSource>) {
    val workspace = state.workspace
    when (part) {
        is Part.Reasoning -> if (state.preferences.showReasoning || part.seconds == null) {
            PMReasoningDisclosure(
                label = part.seconds?.let { Words.Turn.reasoned(it) } ?: Words.Turn.REASONING,
                streaming = part.seconds == null,
            ) { PMText(text = part.text, size = PMTextSize.Sm, tone = PMTextTone.Secondary) }
        }
        is Part.Plan -> PMPlan(
            label = Words.Turn.PLAN,
            steps = part.steps.map { step -> PMPlanStep(id = step.id, title = step.title, description = step.description, status = PMPlanStatus.valueOf(step.status.name)) },
        )
        is Part.Tool -> PMToolCall(
            name = part.name,
            status = PMToolCallStatus.valueOf(part.status.name),
            summary = part.summary,
            icon = iconOf(part.icon),
            input = part.input?.member(),
            output = part.output?.let { output -> { PMCodeBlock(children = output, copyable = false) } },
            duration = part.duration,
            message = part.message,
        )
        is Part.Text -> PMMarkdown(children = part.text, streaming = streaming, sources = cited)
        is Part.ArtifactRef -> {
            val artifact = workspace.artifact(part.artifactId)
            if (artifact == null) {
                PMText(text = Words.Turn.ARTIFACT_GONE, tone = PMTextTone.Secondary)
            } else {
                val version = artifact.versions.firstOrNull { it.number == part.version } ?: artifact.latest
                PMCard(
                    title = artifact.title,
                    description = when {
                        version?.streaming == true -> Words.Turn.WRITING
                        version?.partial == true -> Words.Turn.PARTIAL
                        else -> Words.Turn.artifactMeta(artifact.kind.label, part.version)
                    },
                    leading = { PMIcon(name = artifact.kind.icon()) },
                    href = "understory://artifact/${artifact.id}",
                    label = Words.Turn.openArtifact(artifact.title),
                    onNavigate = { app.router.open(Destination.ArtifactView(artifact.id, part.version)) },
                )
            }
        }
        is Part.Approval -> PMApprovalCard(
            title = part.title,
            description = part.description,
            tone = if (part.tone == "warning") PMApprovalCardTone.Warning else PMApprovalCardTone.Neutral,
            decision = part.decision?.let { if (it == Decision.Approved) PMApprovalCardDecision.Approved else PMApprovalCardDecision.Denied },
            approveLabel = part.approveLabel,
            denyLabel = part.denyLabel,
            onApprove = { app.store.answer(Ref(conversation.id, message.id), Decision.Approved) },
            onDeny = { app.store.answer(Ref(conversation.id, message.id), Decision.Denied) },
        ) { PMCodeBlock(children = part.detail, copyable = false) }
    }
}
