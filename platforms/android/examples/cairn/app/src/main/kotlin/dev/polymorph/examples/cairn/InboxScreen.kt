// Inbox: the signed-in person's notifications beside the issue each is about.
// A phone shows the list, and a chosen notification replaces it with the way
// back. Opening one marks it read; it can be marked unread again or archived,
// with Undo.

package dev.polymorph.examples.cairn

import androidx.activity.compose.BackHandler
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
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMRichTextContentSize
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private const val ALL = "all"
private const val UNREAD = "unread"

@Composable
fun InboxRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val shownId by app.noticeShown.collectAsState()
    var show by rememberSaveable { mutableStateOf(ALL) }
    val inbox = state.inbox
    val listed = if (show == UNREAD) inbox.filter { !it.read || it.id == shownId } else inbox
    val shown = inbox.firstOrNull { it.id == shownId }

    fun choose(note: Notification) {
        app.noticeShown.value = note.id
        if (!note.read) app.tracker.markRead(listOf(note.id), true)
    }

    fun close() {
        app.noticeShown.value = null
    }

    BackHandler(enabled = shown != null) { close() }

    PMMasterDetailPage(
        loadStatus = loadStatus(app, "inbox"),
        onRetry = { app.loads.retry("inbox") },
        title = Words.Inbox.TITLE,
        description = Words.Inbox.description(state.unread),
        listLabel = Words.Inbox.LIST,
        backLabel = Words.Inbox.BACK,
        onBack = ::close,
        onRefresh = app::refresh,
        refreshing = refreshing,
        emptyState = PMEmptyStateProps(title = Words.Inbox.EMPTY_TITLE, description = Words.Inbox.EMPTY_BODY, icon = PMIconRole.Inbox),
        actions = {
            PMButton(
                label = Words.Inbox.MARK_ALL_READ,
                icon = PMIconRole.Confirm,
                appearance = PMButtonAppearance.OutlineNeutral,
                size = PMControlSize.Sm,
                disabled = state.unread == 0,
                onClick = {
                    app.tracker.markAllRead()
                    app.notify(Words.Said.READ_ALL)
                },
            )
        },
        list = {
            PMStack(gap = PMSpaceStep.S4) {
                PMSegmentedControl(
                    label = Words.Inbox.FILTER,
                    options = listOf(
                        PMSegmentedControlOption(value = ALL, label = Words.Inbox.ALL),
                        PMSegmentedControlOption(value = UNREAD, label = Words.Inbox.UNREAD_ONLY),
                    ),
                    value = show,
                    onChange = { show = it },
                )
                when {
                    inbox.isEmpty() -> PMEmptyState(
                        title = Words.Inbox.ZERO_TITLE,
                        description = Words.Inbox.ZERO_BODY,
                        icon = PMIconRole.Inbox,
                        headingLevel = PMEmptyStateHeadingLevel.HeadingLevel2,
                    )
                    listed.isEmpty() -> PMEmptyState(
                        title = Words.Inbox.NO_UNREAD,
                        icon = PMIconRole.Success,
                        headingLevel = PMEmptyStateHeadingLevel.HeadingLevel2,
                        action = { PMButton(label = Words.Inbox.ALL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { show = ALL }) },
                    )
                    else -> PMList(label = Words.Inbox.LIST) {
                        listed.forEach { note ->
                            val actor = state.person(note.actorId)?.name ?: Words.Activity.SOMEONE
                            val issue = state.issue(note.issueId)
                            PMListItem(
                                title = Words.Inbox.line(actor, note.summary),
                                description = issue?.let { "${it.id}: ${it.title}" } ?: Words.Inbox.GONE,
                                meta = Words.whenAt(note.at, app.today),
                                current = note.id == shownId,
                                onSelect = { choose(note) },
                                leading = { PMAvatar(name = actor, size = PMControlSize.Sm) },
                                trailing = {
                                    if (!note.read) {
                                        PMBadge(children = Words.Inbox.UNREAD, tone = PMBadgeTone.Accent, variant = PMBadgeVariant.Solid)
                                    } else {
                                        PMBadge(children = Words.Inbox.kind(note.kind), tone = PMBadgeTone.Neutral, variant = PMBadgeVariant.Outline)
                                    }
                                },
                            )
                        }
                    }
                }
            }
        },
        detail = shown?.let { note -> { NoticeDetail(app, state, note, onArchived = ::close) } },
    )
}

@Composable
private fun NoticeDetail(app: Cairn, state: TrackerState, note: Notification, onArchived: () -> Unit) {
    val actor = state.person(note.actorId)?.name ?: Words.Activity.SOMEONE
    val issue = state.issue(note.issueId)
    PMStack(gap = PMSpaceStep.S5) {
        PMStack(gap = PMSpaceStep.S2) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                PMAvatar(name = actor, size = PMControlSize.Sm)
                PMBadge(children = Words.Inbox.kind(note.kind), tone = PMBadgeTone.Neutral, variant = PMBadgeVariant.Outline)
                PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.whenAt(note.at, app.today)) }
            }
            PMHeading(children = Words.Inbox.line(actor, note.summary), level = PMHeadingLevel.Level2)
        }
        PMInline(gap = PMSpaceStep.S2, wrap = true) {
            if (issue != null) {
                PMButton(
                    label = Words.Inbox.OPEN_ISSUE,
                    icon = PMIconRole.Forward,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = { app.router.open(Destination.IssueDetail(issue.id)) },
                )
            }
            PMButton(
                label = if (note.read) Words.Inbox.MARK_UNREAD else Words.Inbox.MARK_READ,
                icon = PMIconRole.Mail,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = { app.tracker.markRead(listOf(note.id), !note.read) },
            )
            PMButton(
                label = Words.Inbox.ARCHIVE,
                icon = PMIconRole.Archive,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = {
                    val label = Words.Said.archived(1)
                    app.tracker.archive(listOf(note.id), label)
                    onArchived()
                    app.changed(label)
                },
            )
        }
        if (issue == null) {
            PMText(tone = PMTextTone.Secondary) { Text(Words.Inbox.GONE) }
        } else {
            PMCard(title = "${issue.id}: ${issue.title}", description = Words.Inbox.ABOUT) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        StatusBadge(issue.status)
                        PriorityBadge(issue.priority)
                        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                            Text(state.person(issue.assigneeId)?.name ?: Words.Person.UNASSIGNED)
                        }
                    }
                    val latest = issue.comments.flatMap { listOf(it) + it.replies }.maxByOrNull { it.at }
                    if (latest == null) {
                        PMText(tone = PMTextTone.Secondary) { Text(Words.Inbox.NO_COMMENT) }
                    } else {
                        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                            Text("${Words.Inbox.by(state.person(latest.authorId)?.name ?: Words.Activity.SOMEONE)} · ${Words.whenAt(latest.at, app.today)}")
                        }
                        PMRichTextContent(value = latest.body.member(), size = PMRichTextContentSize.Sm)
                    }
                }
            }
        }
    }
}
