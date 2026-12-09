// A view of the mailbox: a folder or a label, as a ListPage of conversation
// rows. A row opens its conversation; its long press and its own menu hold the
// same commands. "Select" ticks rows, and while any is ticked the page's
// filter row is the selection's toolbar. Drafts are rows that open the
// composer. Pull to refresh checks for mail. Written by hand: a row's menu and
// its long press are the app's composition of members the spec cannot repeat
// with a menu of each row's own.

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMContextMenu
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCursorPagination
import dev.polymorph.ui.PMCursorPaginationMode
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMToolbar
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val PAGE = 30
private const val BOTH = "both"

@Composable
fun MailboxRoute(app: Sorrel, view: View) {
    val state by app.store.state.collectAsState()
    val scope = rememberCoroutineScope()
    var shown by remember(view, state.account) { mutableIntStateOf(PAGE) }
    var refreshing by remember { mutableStateOf(false) }
    val now = state.now
    val folder = (view as? View.Of)?.folder
    val drafts = if (folder == Folder.Drafts) app.store.writtenDrafts(state).sortedByDescending { it.savedAt }.filter { state.account == null || it.account == state.account } else emptyList()
    val conversations = if (folder == Folder.Drafts) emptyList() else Mailbox.conversationsIn(state.conversations, view, now, state.account)
    val total = if (folder == Folder.Drafts) drafts.size else conversations.size
    val status = loadStatus(app, "mail", empty = total == 0)
    LaunchedEffect(status) { if (status == PMLoadStatus.Ready || status == PMLoadStatus.Empty) app.store.markLoaded() }
    val label = (view as? View.Labelled)?.let { labelled -> state.labels.firstOrNull { it.id == labelled.labelId } }
    val title = folder?.let(Words::folder) ?: label?.name ?: Words.EMPTY_LABEL.title
    // A screen held empty says it is empty, whatever the mailbox holds.
    val description = when (if (status == PMLoadStatus.Empty) null else folder) {
        null -> if (status == PMLoadStatus.Empty) Words.Rows.count(0) else Words.Rows.count(total)
        Folder.Inbox -> Words.Rows.inbox(conversations.count(Mailbox::isUnread), total)
        Folder.Drafts -> Words.Rows.drafts(total)
        else -> Words.Rows.count(total)
    }
    val empty = folder?.let(Words::empty) ?: Words.EMPTY_LABEL
    val me = state.preferences?.name.orEmpty()
    val selection = state.selection.filter { id -> conversations.any { it.id == id } }.toSet()
    val selecting = selection.isNotEmpty()
    app.acts.onLeave = {}

    PMListPage(
        loadStatus = status,
        onRetry = { app.loads.retry("mail") },
        title = title,
        description = description,
        emptyState = PMEmptyStateProps(
            title = empty.title,
            description = empty.description,
            icon = if (folder == Folder.Inbox) PMIconRole.Success else PMIconRole.Inbox,
            action = if (folder == Folder.Drafts || folder == Folder.Sent) {
                { PMButton(label = Words.Person.WRITE, appearance = PMButtonAppearance.SoftAccent, onClick = { app.openDraft(app.store.newDraft()) }) }
            } else {
                null
            },
            secondaryAction = if (state.account != null) {
                { PMButton(label = Words.OTHER_ACCOUNT, appearance = PMButtonAppearance.GhostNeutral, onClick = { app.store.setAccount(null) }) }
            } else {
                null
            },
        ),
        actions = if (folder == Folder.Trash && total > 0 && !selecting) {
            {
                PMButton(
                    label = Words.Act.EMPTY_TRASH,
                    appearance = PMButtonAppearance.OutlineDanger,
                    icon = PMIconRole.Delete,
                    onClick = { app.acts.ask(Sheet.EmptyTrash) },
                )
            }
        } else {
            null
        },
        onRefresh = {
            scope.launch {
                refreshing = true
                delay(REFRESH_MS)
                val came = app.store.fetchNext()
                refreshing = false
                if (!came) app.notify(Words.Done.NOTHING_NEW, success = false)
            }
        },
        refreshing = refreshing,
        refreshLabel = Words.Rows.REFRESH,
        // A bare body: the panel draws its shadow as one picture the size of the list, which a
        // long mailbox makes larger than a canvas can draw (findings.md).
        body = PMListPageBody.Bare,
        filters = {
            if (selecting) {
                SelectionBar(app, selection, conversations.map { it.id }.toSet())
            } else {
                PMSegmentedControl(
                    options = listOf(
                        PMSegmentedControlOption(BOTH, Words.Rows.BOTH),
                        PMSegmentedControlOption(AccountId.Work.key, app.store.persona()?.accounts?.get(AccountId.Work)?.label ?: AccountId.Work.key),
                        PMSegmentedControlOption(AccountId.Personal.key, app.store.persona()?.accounts?.get(AccountId.Personal)?.label ?: AccountId.Personal.key),
                    ),
                    label = Words.Rows.ACCOUNT,
                    value = state.account?.key ?: BOTH,
                    onChange = { app.store.setAccount(if (it == BOTH) null else AccountId.of(it)) },
                    size = PMSegmentedControlSize.Sm,
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMList(label = Words.Rows.LABEL) {
                if (folder == Folder.Drafts) {
                    drafts.take(shown).forEach { draft -> key(draft.id) { DraftRow(app, draft, now) } }
                } else {
                    conversations.take(shown).forEach { conversation ->
                        key(conversation.id) {
                            ConversationRow(app, conversation, me, now, selecting, conversation.id in selection, state.labels)
                        }
                    }
                }
            }
            if (total > PAGE) {
                PMCursorPagination(
                    hasPrevious = false,
                    hasNext = shown < total,
                    onNext = { shown += PAGE },
                    position = Words.Rows.position(minOf(shown, total), total),
                    label = Words.Rows.MORE_LABEL,
                    mode = PMCursorPaginationMode.Append,
                )
            }
        }
    }
}

/** The ticked rows' count and the commands for all of them, in place of the page's filter. */
@Composable
private fun SelectionBar(app: Sorrel, selection: Set<String>, all: Set<String>) {
    PMStack(gap = PMSpaceStep.S2) {
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
            PMText(Words.Bar.selected(selection.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            PMInline(gap = PMSpaceStep.S1) {
                if (selection.size < all.size) {
                    PMButton(label = Words.Bar.ALL, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral, onClick = { app.store.select(all) })
                }
                PMButton(
                    label = Words.Bar.CLEAR,
                    icon = PMIconRole.Close,
                    iconOnly = true,
                    size = PMControlSize.Sm,
                    appearance = PMButtonAppearance.GhostNeutral,
                    onClick = { app.store.select(emptySet()) },
                )
            }
        }
        PMToolbar(label = Words.Bar.LABEL, items = app.acts.toolbar(selection), overflowLabel = Words.Act.MORE)
    }
}

@Composable
private fun ConversationRow(
    app: Sorrel,
    conversation: Conversation,
    me: String,
    now: Long,
    selecting: Boolean,
    ticked: Boolean,
    labels: List<Label>,
) {
    val ids = setOf(conversation.id)
    val entries = app.acts.entries(ids, select = { app.store.toggle(conversation.id) }.takeIf { !selecting })
    val unread = Mailbox.isUnread(conversation)
    val people = Words.Rows.people(Mailbox.correspondents(conversation, me), Mailbox.delivered(conversation).size)
    val subject = conversation.subject.ifBlank { Words.Rows.NO_SUBJECT }
    val face = Mailbox.face(conversation)
    val names = conversation.labels.mapNotNull { id -> labels.firstOrNull { it.id == id }?.name }
    val marks = buildList {
        if (Mailbox.hasScheduled(conversation)) add(Words.Rows.SCHEDULED)
        if (Mailbox.isSnoozed(conversation, now)) add(Words.Rows.SNOOZED)
        if (conversation.returned) add(Words.Rows.RETURNED)
        addAll(names)
    }
    val time = app.store.whenText.row(Mailbox.latestAt(conversation), now)
    // At a large text size the time leads the description, so the text keeps the row's width.
    val large = LocalDensity.current.fontScale >= LARGE_TEXT
    PMContextMenu(entries = entries) {
        PMListItem(
            title = people,
            description = clip(listOf(if (large) time else "", marks.take(2).joinToString(" · "), subject, Mailbox.snippet(conversation)).filter(String::isNotBlank).joinToString(" — ")),
            meta = if (large) null else time,
            onSelect = { if (selecting) app.store.toggle(conversation.id) else app.openThread(conversation.id) },
            current = ticked,
            // A leading part is a mark, not a control (`list.md`): a ticked row shows the tick, and a
            // press anywhere on the row ticks or unticks it. The tick has no name of its own, because
            // the row is drawn current and TalkBack already says it is selected.
            leading = {
                if (ticked) {
                    PMIcon(PMIconRole.Confirm, size = PMControlSize.Md)
                } else {
                    PMAvatar(name = face?.name ?: people, size = PMControlSize.Md)
                }
            },
            // The trailing part is measured before the title, so it stays one short row of marks.
            trailing = {
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                    if (unread) PMBadge(Words.Rows.UNREAD, tone = PMBadgeTone.Accent, dot = true)
                    if (conversation.starred) PMIcon(PMIconRole.Favorite, size = PMControlSize.Sm, label = Words.Rows.STARRED)
                    if (Mailbox.hasAttachments(conversation)) PMIcon(PMIconRole.Attach, size = PMControlSize.Sm, label = Words.Rows.ATTACHMENT)
                    if (!selecting) {
                        PMMenu(
                            trigger = {
                                PMButton(
                                    label = Words.Rows.more(subject),
                                    icon = PMIconRole.Overflow,
                                    iconOnly = true,
                                    size = PMControlSize.Sm,
                                    appearance = PMButtonAppearance.GhostNeutral,
                                )
                            },
                            items = entries,
                        )
                    }
                }
            },
        )
    }
}

@Composable
private fun DraftRow(app: Sorrel, draft: Draft, now: Long) {
    val to = (draft.to + draft.cc).joinToString(", ") { it.name }.ifBlank { Words.Rows.TO_NOBODY }
    val subject = draft.subject.ifBlank { Words.Rows.NO_SUBJECT }
    val discard = PMMenuEntry.Item(
        PMMenuItemEntry(
            label = Words.Compose.DISCARD,
            icon = PMIconRole.Delete,
            tone = PMMenuItemEntryTone.Danger,
            onSelect = {
                app.store.discardDraft(draft.id)
                app.notify(Words.Compose.DISCARDED)
            },
        ),
    )
    PMContextMenu(entries = listOf(discard)) {
        PMListItem(
            title = to,
            description = clip(listOf(subject, draft.text.replace(Regex("\\s+"), " ").trim()).filter(String::isNotBlank).joinToString(" — ")),
            meta = app.store.whenText.row(draft.savedAt, now),
            onSelect = { app.openDraft(draft.id) },
            leading = { PMAvatar(name = draft.to.firstOrNull()?.name ?: Words.Rows.DRAFT, size = PMControlSize.Md) },
            trailing = {
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                    PMBadge(Words.Rows.DRAFT, tone = PMBadgeTone.Warning)
                    PMMenu(
                        trigger = {
                            PMButton(
                                label = Words.Rows.more(subject),
                                icon = PMIconRole.Overflow,
                                iconOnly = true,
                                size = PMControlSize.Sm,
                                appearance = PMButtonAppearance.GhostNeutral,
                            )
                        },
                        items = listOf(discard),
                    )
                }
            },
        )
    }
}

/** A row's description at most this long, about two lines on a phone, so a list scans by row. */
private const val ROW_TEXT = 96

private fun clip(text: String): String = if (text.length <= ROW_TEXT) text else text.take(ROW_TEXT - 1).trimEnd() + "…"

private const val REFRESH_MS = 700L

/** The font scale from which a row folds its time into its description. */
private const val LARGE_TEXT = 1.5f
