// A page's comments, in a drawer over the page. A thread is about a sentence of
// the page: words cannot be selected on a phone, so a new comment picks its
// sentence from a list, and the page marks it. Each thread can be replied to,
// resolved and reopened; a person can edit and delete their own comments.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMCommentThread
import dev.polymorph.ui.PMCommentThreadComment
import dev.polymorph.ui.PMCommentThreadMessages
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMRichTextContentSize
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

@Composable
fun CommentsDrawer(app: Brindle, page: Page, open: Boolean, onOpenChange: (Boolean) -> Unit, active: String?, onActive: (String?) -> Unit) {
    val state by app.wiki.state.collectAsState()
    val threads = state.threadsOf(page.id)
    val openThreads = threads.filter { it.open }.sortedByDescending { it.comments.lastOrNull()?.at }
    val resolved = threads.filter { !it.open }
    val anchors = Doc.annotations(page.body)
    var composing by rememberSaveable(page.id) { mutableStateOf(false) }
    var editing by rememberSaveable(page.id) { mutableStateOf<String?>(null) }
    // The active thread comes first, so a press on marked words shows its thread at the top.
    val ordered = openThreads.sortedBy { if (it.id == active) 0 else 1 }

    PMDrawer(
        title = Words.Comments.TITLE,
        description = Words.Comments.description(openThreads.size),
        open = open,
        onOpenChange = {
            if (!it) composing = false
            onOpenChange(it)
        },
        side = PMDrawerSide.End,
        closeLabel = Words.Comments.CLOSE,
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            if (page.live) {
                if (composing) {
                    NewThread(app, page, onDone = { id ->
                        composing = false
                        if (id != null) onActive(id)
                    })
                } else {
                    PMInline {
                        PMButton(label = Words.Comments.NEW, icon = PMIconRole.Add, appearance = PMButtonAppearance.SoftAccent, onClick = { composing = true })
                    }
                }
            }
            if (openThreads.isEmpty() && !composing) {
                PMEmptyState(title = Words.Comments.EMPTY_TITLE, description = Words.Comments.EMPTY_BODY, icon = PMIconRole.Comment, headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3)
            }
            ordered.forEach { thread ->
                ThreadCard(app, state, page, thread, lost = thread.id !in anchors, active = thread.id == active, onEdit = { editing = it }, onActive = onActive)
            }
            if (resolved.isNotEmpty() && state.prefs.showResolved) {
                PMCollapsible(label = Words.Comments.showResolved(resolved.size)) {
                    PMStack(gap = PMSpaceStep.S4) {
                        resolved.forEach { thread -> ThreadCard(app, state, page, thread, lost = false, active = false, onEdit = { editing = it }, onActive = onActive) }
                    }
                }
            }
        }
    }
    EditComment(app, threads, editing, onDone = { editing = null })
}

/** A new thread: the sentence it is about, then the comment. */
@Composable
private fun NewThread(app: Brindle, page: Page, onDone: (String?) -> Unit) {
    val sentences = Doc.sentences(page.body)
    var quote by rememberSaveable(page.id) { mutableStateOf<String?>(null) }
    var text by rememberSaveable(page.id) { mutableStateOf("") }
    var quoteError by rememberSaveable(page.id) { mutableStateOf<String?>(null) }
    var textError by rememberSaveable(page.id) { mutableStateOf<String?>(null) }
    PMCard(title = Words.Comments.NEW, headingLevel = PMCardHeadingLevel.HeadingLevel3) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = Words.Comments.ON, description = Words.Comments.ON_HELP, error = quoteError, required = true) {
                PMSelect(
                    options = sentences.map { option(it, it) },
                    value = quote,
                    placeholder = Words.Comments.ON,
                    onChange = {
                        quote = it
                        quoteError = null
                    },
                )
            }
            PMFormField(label = Words.Comments.FIELD, error = textError, required = true) {
                PMTextarea(
                    value = text,
                    onChange = {
                        text = it
                        if (it.isNotBlank()) textError = null
                    },
                    placeholder = Words.Comments.PLACEHOLDER,
                    rows = 3.0,
                    autosize = true,
                )
            }
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = Words.Comments.POST, icon = PMIconRole.Send, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    quoteError = if (quote == null) Words.Comments.MISSING_QUOTE else null
                    textError = if (text.isBlank()) Words.Comments.MISSING_TEXT else null
                    val chosen = quote
                    if (chosen == null || text.isBlank()) return@PMButton
                    val id = app.wiki.startThread(page.id, chosen, text.trim())
                    if (id != null) {
                        text = ""
                        quote = null
                        app.notify(Words.Comments.POSTED)
                    }
                    onDone(id)
                })
                PMButton(label = Words.Comments.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = { onDone(null) })
            }
        }
    }
}

@Composable
private fun ThreadCard(app: Brindle, state: WikiState, page: Page, thread: Thread, lost: Boolean, active: Boolean, onEdit: (String) -> Unit, onActive: (String?) -> Unit) {
    var replying by rememberSaveable(thread.id) { mutableStateOf(false) }
    var reply by rememberSaveable(thread.id) { mutableStateOf("") }
    var replyError by rememberSaveable(thread.id) { mutableStateOf<String?>(null) }

    @Composable
    fun Entry(comment: Comment) {
        val name = state.nameOf(comment.by)
        PMCommentThreadComment(
            author = name,
            avatar = { PMAvatar(name = name, size = PMControlSize.Sm) },
            time = { PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.ago(comment.at, app.now)) } },
            edited = comment.edited,
            actions = if (comment.by == state.me) {
                {
                    PMMenu(
                        trigger = { PMButton(label = Words.Comments.actions(name), icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm) },
                        items = listOf(
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Comments.EDIT, icon = PMIconRole.Edit, onSelect = { onEdit("${thread.id}/${comment.id}") })),
                            PMMenuEntry.Item(
                                PMMenuItemEntry(label = Words.Comments.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = {
                                    app.wiki.deleteComment(thread.id, comment.id, Words.Comments.DELETED)
                                    app.changed(Words.Comments.DELETED)
                                }),
                            ),
                        ),
                    )
                }
            } else {
                null
            },
        ) {
            PMRichTextContent(value = comment.body.member(), size = PMRichTextContentSize.Sm, entity = { found ->
                if (found.kind == "person" && state.person(found.id) != null) {
                    PMLink(children = found.label, href = "/people/${found.id}", onNavigate = app::follow)
                } else {
                    PMText { Text(found.label) }
                }
            })
        }
    }

    PMCard {
        PMStack(gap = PMSpaceStep.S3) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMIcon(name = PMIconRole.Quote)
                PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary, lines = 3.0) { Text("“${thread.quote}”") }
            }
            if (lost) PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Comments.LOST) }
            if (!thread.open) PMBadge(children = Words.Comments.resolvedBy(state.nameOf(thread.resolvedBy)), tone = PMBadgeTone.Success, icon = PMIconRole.Success)
            PMCommentThread(label = Words.Comments.threadLabel(thread.quote), messages = PMCommentThreadMessages(edited = Words.Comments.EDITED, replies = Words.Comments.REPLIES)) {
                thread.comments.forEach { Entry(it) }
            }
            if (replying) {
                PMFormField(label = Words.Comments.REPLY_FIELD, error = replyError) {
                    PMTextarea(
                        value = reply,
                        onChange = {
                            reply = it
                            if (it.isNotBlank()) replyError = null
                        },
                        placeholder = Words.Comments.REPLY_PLACEHOLDER,
                        rows = 2.0,
                        autosize = true,
                        autoFocus = true,
                    )
                }
            }
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                if (thread.open && page.live) {
                    if (replying) {
                        PMButton(label = Words.Comments.SEND, icon = PMIconRole.Send, appearance = PMButtonAppearance.SolidAccent, size = PMControlSize.Sm, onClick = {
                            if (reply.isBlank()) {
                                replyError = Words.Comments.MISSING_TEXT
                                return@PMButton
                            }
                            app.wiki.reply(thread.id, reply.trim())
                            reply = ""
                            replying = false
                            app.notify(Words.Comments.REPLIED)
                        })
                        PMButton(label = Words.Comments.CANCEL, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, onClick = { replying = false })
                    } else {
                        PMButton(label = Words.Comments.REPLY_TITLE, icon = PMIconRole.Comment, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                            replying = true
                            onActive(thread.id)
                        })
                        PMButton(label = Words.Comments.RESOLVE, icon = PMIconRole.Confirm, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                            app.wiki.resolve(thread.id)
                            app.notify(Words.Comments.RESOLVED, Words.Comments.REOPEN) { app.wiki.reopen(thread.id) }
                        })
                    }
                } else if (!thread.open && page.live) {
                    PMButton(label = Words.Comments.REOPEN, icon = PMIconRole.Undo, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                        app.wiki.reopen(thread.id)
                        app.notify(Words.Comments.REOPENED)
                    })
                }
            }
        }
    }
}

/** Edits a comment the person wrote. `key` is the thread's id and the comment's, joined by a slash. */
@Composable
private fun EditComment(app: Brindle, threads: List<Thread>, key: String?, onDone: () -> Unit) {
    val threadId = key?.substringBefore('/')
    val commentId = key?.substringAfter('/')
    val thread = threads.firstOrNull { it.id == threadId }
    val comment = thread?.comments?.firstOrNull { it.id == commentId }
    var text by rememberSaveable(key) { mutableStateOf(comment?.let { Markup.text(it.body, emptyList()) } ?: "") }
    var error by rememberSaveable(key) { mutableStateOf<String?>(null) }
    PMDialog(
        title = Words.Comments.EDIT_TITLE,
        open = comment != null,
        onOpenChange = { if (!it) onDone() },
        closeLabel = Words.Comments.CANCEL,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Comments.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = onDone)
                PMButton(label = Words.Comments.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    if (text.isBlank()) {
                        error = Words.Comments.MISSING_TEXT
                        return@PMButton
                    }
                    if (thread != null && comment != null) app.wiki.editComment(thread.id, comment.id, text.trim())
                    onDone()
                    app.notify(Words.Comments.SAVED)
                })
            }
        },
    ) {
        PMFormField(label = Words.Comments.FIELD, error = error) {
            PMTextarea(value = text, onChange = {
                text = it
                if (it.isNotBlank()) error = null
            }, rows = 3.0, autosize = true)
        }
    }
}
