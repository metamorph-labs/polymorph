// One issue: its title edited in place, its description and sub-issues, the
// comment thread, its history, and every field it has, each saved as it
// changes. It is written by hand because its fields, its comment thread and its
// way to the next issue in the list read the store directly.

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMCommentThread
import dev.polymorph.ui.PMCommentThreadComment
import dev.polymorph.ui.PMCommentThreadMessages
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import dev.polymorph.ui.PMTreeSelect

private enum class IssueTab(val label: String) { Overview(Words.Issue.OVERVIEW), Comments(Words.Issue.COMMENTS), Activity(Words.Issue.ACTIVITY), Details(Words.Issue.DETAILS) }

@Composable
fun IssueRoute(app: Cairn, issueId: String) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val issue = state.issue(issueId)
    if (issue == null) {
        Missing(Words.Issue.NOT_FOUND_TITLE, Words.Issue.NOT_FOUND_BODY, Words.Issue.BACK) { app.router.back() }
        return
    }
    val me = state.me ?: return
    val today = app.today
    val project = app.seed.project(issue.projectId)
    val ids = listOf(issue.id)
    val key = "issue:${issue.id}"
    var tab by rememberSaveable(issue.id) { mutableStateOf(IssueTab.Overview.name) }
    var deleteOpen by remember { mutableStateOf(false) }
    var labelsOpen by remember { mutableStateOf(false) }
    var titleError by remember { mutableStateOf<String?>(null) }

    // The issues the list shows now, so the page can step to the one before or after.
    val listed = Logic.sort(Logic.filter(state.issues, state.list.filters, me.id, today), state.list.sort, state.people)
    val neighbours = Logic.neighbours(state.issues, listed, issue.id)
    val comments = issue.comments.sumOf { 1 + it.replies.size }

    fun go(to: Issue?) = to?.let { app.router.replace(Destination.IssueDetail(it.id)) }

    PMDetailPage(
        loadStatus = loadStatus(app, key, fails = issue.flaky, failed = Words.Issue.failed(issue.id)),
        onRetry = { app.loads.retry(key) },
        title = issue.title,
        backLabel = Words.Issue.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        titleEdit = {
            PMInlineEdit(
                value = issue.title,
                label = Words.Issue.TITLE_LABEL,
                required = true,
                maxLength = 200.0,
                error = titleError,
                onCommit = { value ->
                    if (value.isBlank()) {
                        titleError = Words.Create.E_TITLE
                    } else {
                        titleError = null
                        if (value.trim() != issue.title) app.change(ids, Change.Title(value.trim()), Words.Said.field(issue.id, Field.Title.label))
                    }
                },
            )
        },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(children = issue.id, tone = PMBadgeTone.Neutral, variant = PMBadgeVariant.Outline)
                StatusBadge(issue.status)
                PriorityBadge(issue.priority)
                if (Logic.isOverdue(issue, today)) PMBadge(children = Words.Issues.OVERDUE, tone = PMBadgeTone.Danger, variant = PMBadgeVariant.Soft)
                project?.let { PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(it.name) } }
            }
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                if (neighbours.total > 0) {
                    PMButton(
                        label = Words.Issue.PREVIOUS,
                        icon = PMIconRole.Previous,
                        iconOnly = true,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        disabled = neighbours.previous == null,
                        onClick = { go(neighbours.previous) },
                    )
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Issue.position(neighbours.at, neighbours.total)) }
                    PMButton(
                        label = Words.Issue.NEXT,
                        icon = PMIconRole.Next,
                        iconOnly = true,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        disabled = neighbours.next == null,
                        onClick = { go(neighbours.next) },
                    )
                }
                PMMenu(
                    trigger = { PMButton(label = Words.Issue.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
                    items = issueMenu(
                        app,
                        ids,
                        onLabels = { labelsOpen = true },
                        onDelete = { deleteOpen = true },
                        onDuplicated = { id -> app.router.open(Destination.IssueDetail(id)) },
                    ),
                )
            }
        },
        tabs = {
            PMTabs(
                tabs = IssueTab.entries.map {
                    PMTabDescriptor(value = it.name, label = it.label, count = if (it == IssueTab.Comments && comments > 0) comments.toDouble() else null)
                },
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent(value = IssueTab.Overview.name) { Overview(app, state, issue) }
                PMTabsContent(value = IssueTab.Comments.name) { Comments(app, state, issue) }
                PMTabsContent(value = IssueTab.Activity.name) { History(app, state, issue) }
                PMTabsContent(value = IssueTab.Details.name) { Details(app, state, issue) }
            }
        },
    )

    DeleteIssues(app, ids, deleteOpen, onOpenChange = { deleteOpen = it }, onDeleted = { app.router.back() })
    AddLabels(app, ids, labelsOpen, onOpenChange = { labelsOpen = it })
}

/** A mention in a description or comment: a teammate's name, or an issue that opens. */
@Composable
private fun Entity(app: Cairn, state: TrackerState, entity: dev.polymorph.ui.PMRichTextEntity) {
    if (entity.kind == "issue" && state.issue(entity.id) != null) {
        PMLink(children = entity.label, href = entity.id, onNavigate = { app.router.open(Destination.IssueDetail(it)) })
    } else {
        PMText { Text(entity.label) }
    }
}

@Composable
private fun Overview(app: Cairn, state: TrackerState, issue: Issue) {
    val children = Logic.subIssues(state.issues, issue.id)
    val parent = state.issue(issue.parentId)
    var subTitle by rememberSaveable(issue.id) { mutableStateOf("") }
    PMStack(gap = PMSpaceStep.S6) {
        parent?.let {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMText(tone = PMTextTone.Secondary) { Text(Words.Issue.SUB_OF) }
                PMLink(children = "${it.id} ${it.title}", href = it.id, onNavigate = { id -> app.router.open(Destination.IssueDetail(id)) })
            }
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMHeading(children = Words.Issue.DESCRIPTION, level = PMHeadingLevel.Level2)
            if (RichText.isEmpty(issue.description)) {
                PMText(tone = PMTextTone.Secondary) { Text(Words.Issue.NO_DESCRIPTION) }
            } else {
                PMRichTextContent(value = issue.description.member(), entity = { Entity(app, state, it) })
            }
            PMInline {
                PMButton(
                    label = if (RichText.isEmpty(issue.description)) Words.Issue.ADD_DESCRIPTION else Words.Issue.EDIT_DESCRIPTION,
                    icon = PMIconRole.Edit,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = { app.router.open(Destination.Write(issue.id, Writing.Description)) },
                )
            }
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMHeading(children = Words.Issue.SUB_ISSUES, level = PMHeadingLevel.Level2)
            if (children.isNotEmpty()) {
                val done = children.count { it.status == Status.Done }
                PMProgress(value = Logic.subProgress(children).toDouble(), label = Words.Issue.subProgress(done, children.size))
                PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Issue.subProgress(done, children.size)) }
                PMList(label = Words.Issue.SUB_ISSUES) {
                    children.forEach { child ->
                        PMListItem(
                            title = child.title,
                            meta = child.id,
                            description = state.person(child.assigneeId)?.name ?: Words.Person.UNASSIGNED,
                            onSelect = { app.router.open(Destination.IssueDetail(child.id)) },
                            trailing = { StatusBadge(child.status) },
                        )
                    }
                }
            }
            PMFormField(label = Words.Issue.ADD_SUB) {
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    PMInput(value = subTitle, onChange = { subTitle = it }, placeholder = Words.Issue.ADD_SUB_PLACEHOLDER, maxLength = 200.0)
                    PMButton(
                        label = Words.Issue.ADD_SUB_ACTION,
                        icon = PMIconRole.Add,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        disabled = subTitle.isBlank(),
                        onClick = {
                            app.tracker.addSubIssue(issue.id, subTitle.trim())?.let { id ->
                                subTitle = ""
                                app.changed(Words.Said.subAdded(id))
                            }
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun Comments(app: Cairn, state: TrackerState, issue: Issue) {
    val draft = state.commentDrafts[issue.id] ?: ""
    var deleting by remember { mutableStateOf<String?>(null) }

    @Composable
    fun Entry(comment: Comment, reply: Boolean) {
        val author = state.person(comment.authorId)
        val name = author?.name ?: Words.Activity.SOMEONE
        PMCommentThreadComment(
            author = name,
            avatar = { PMAvatar(name = name, size = PMControlSize.Sm) },
            time = { PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.whenAt(comment.at, app.today)) } },
            edited = comment.edited,
            actions = {
                PMMenu(
                    trigger = { PMButton(label = Words.Comments.actions(name), icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm) },
                    items = buildList {
                        if (!reply) {
                            add(
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(label = Words.Comments.REPLY, icon = PMIconRole.Comment, onSelect = {
                                        app.router.open(Destination.Write(issue.id, Writing.Reply, comment.id))
                                    }),
                                ),
                            )
                        }
                        if (comment.authorId == state.accountId) {
                            add(
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(label = Words.Comments.EDIT, icon = PMIconRole.Edit, onSelect = {
                                        app.router.open(Destination.Write(issue.id, Writing.EditComment, comment.id))
                                    }),
                                ),
                            )
                            add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Comments.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = comment.id })))
                        }
                    },
                )
            },
            replies = if (comment.replies.isEmpty()) null else { { comment.replies.forEach { Entry(it, reply = true) } } },
        ) {
            PMRichTextContent(value = comment.body.member(), size = dev.polymorph.ui.PMRichTextContentSize.Sm, entity = { Entity(app, state, it) })
        }
    }

    PMStack(gap = PMSpaceStep.S5) {
        if (issue.comments.isEmpty()) {
            PMText(tone = PMTextTone.Secondary) { Text(Words.Comments.NONE) }
        } else {
            PMCommentThread(label = Words.Comments.label(issue.id), messages = PMCommentThreadMessages(edited = Words.Comments.EDITED, replies = Words.Comments.REPLIES)) {
                issue.comments.forEach { Entry(it, reply = false) }
            }
        }
        PMCard {
            PMStack(gap = PMSpaceStep.S3) {
                PMFormField(label = Words.Comments.FIELD, description = Words.Comments.WRITE_HINT) {
                    PMTextarea(
                        value = draft,
                        onChange = { app.tracker.setCommentDraft(issue.id, it) },
                        placeholder = Words.Comments.PLACEHOLDER,
                        rows = 3.0,
                        autosize = true,
                    )
                }
                PMInline {
                    PMButton(
                        label = Words.Comments.SUBMIT,
                        icon = PMIconRole.Send,
                        appearance = PMButtonAppearance.SolidAccent,
                        disabled = draft.isBlank(),
                        onClick = {
                            val notified = app.tracker.comment(issue.id, draft) ?: return@PMButton
                            app.tracker.setCommentDraft(issue.id, "")
                            app.notify(if (notified.isEmpty()) Words.Said.COMMENT_POSTED else Words.Said.mentioned(notified.joinToString(", ")))
                        },
                    )
                }
            }
        }
    }

    PMConfirmDialog(
        title = Words.Comments.DELETE_TITLE,
        description = Words.Comments.DELETE_BODY,
        confirmLabel = Words.Comments.DELETE_CONFIRM,
        cancelLabel = Words.Comments.DELETE_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = deleting != null,
        onOpenChange = { if (!it) deleting = null },
        onConfirm = {
            val id = deleting ?: return@PMConfirmDialog
            deleting = null
            app.tracker.deleteComment(issue.id, id, Words.Said.COMMENT_DELETED)
            app.changed(Words.Said.COMMENT_DELETED)
        },
    )
}

@Composable
private fun History(app: Cairn, state: TrackerState, issue: Issue) {
    PMTimeline(
        label = Words.Activity.label(issue.id),
        events = issue.activity.sortedByDescending { it.at }.map { entry ->
            val (title, change) = activityLine(entry, state)
            PMTimelineEvent(
                title = title,
                time = Words.whenAt(entry.at, app.today),
                detail = change,
                icon = when (entry) {
                    is Activity.Created -> PMIconRole.Add
                    is Activity.Commented -> PMIconRole.Comment
                    is Activity.Changed -> PMIconRole.Edit
                },
                tone = if (entry is Activity.Changed && entry.field == Field.Status && entry.to == Words.status(Status.Done)) PMTimelineTone.Success else PMTimelineTone.Neutral,
            )
        },
    )
}

/** Every field of the issue, each saved as it changes, and who made it and when. */
@Composable
private fun Details(app: Cairn, state: TrackerState, issue: Issue) {
    val ids = listOf(issue.id)
    val project = app.seed.project(issue.projectId)
    val today = app.today
    var estimate by remember(issue.id, issue.estimate) { mutableStateOf(issue.estimate?.toDouble()) }
    fun said(field: Field) = Words.Said.field(issue.id, field.label)
    PMStack(gap = PMSpaceStep.S5) {
        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Issue.FIELDS_NOTE) }
        PMFormField(label = Words.Issue.STATUS) {
            PMSelect(options = Options.statuses(), value = issue.status.key, onChange = { key ->
                Status.of(key ?: "")?.takeIf { it != issue.status }?.let { app.change(ids, Change.ToStatus(it), Words.Said.status(ids, Words.status(it))) }
            })
        }
        PMFormField(label = Words.Issue.PRIORITY) {
            PMSelect(options = Options.priorities(), value = issue.priority.key, onChange = { key ->
                Priority.of(key ?: "")?.takeIf { it != issue.priority }?.let { app.change(ids, Change.ToPriority(it), Words.Said.priority(ids, Words.priority(it))) }
            })
        }
        PMFormField(label = Words.Issue.ASSIGNEE) {
            PMCombobox(
                options = Options.people(state, project),
                value = issue.assigneeId,
                placeholder = Words.Issue.ASSIGNEE_PLACEHOLDER,
                emptyMessage = Words.Create.NO_PEOPLE,
                clearable = true,
                onChange = { id ->
                    if (id == issue.assigneeId) return@PMCombobox
                    val label = state.person(id)?.let { Words.Said.assigned(ids, it.name) } ?: Words.Said.unassigned(ids)
                    app.change(ids, Change.Assign(id), label)
                },
            )
        }
        PMFormField(label = Words.Issue.LABELS) {
            PMTagInput(
                value = issue.labels,
                placeholder = Words.Issue.LABELS_PLACEHOLDER,
                onChange = { next ->
                    val clean = next.map(Logic::cleanLabel).filter { it.isNotEmpty() }.distinct()
                    if (clean != issue.labels) app.change(ids, Change.Labels(clean), said(Field.Labels))
                },
            )
        }
        PMFormField(label = Words.Issue.ESTIMATE) {
            PMNumberInput(
                value = estimate,
                min = 0.0,
                max = 40.0,
                step = 1.0,
                suffix = Words.Create.F_ESTIMATE_SUFFIX,
                onChange = { estimate = it },
                onBlur = {
                    val next = estimate?.toInt()
                    if (next != issue.estimate) app.change(ids, Change.Estimate(next), said(Field.Estimate))
                },
            )
        }
        PMFormField(label = Words.Issue.DUE) {
            PMDatePicker(value = issue.due?.calendar(), clearable = true, onChange = { date ->
                val next = date?.local()
                if (next != issue.due) app.change(ids, Change.Due(next), said(Field.Due))
            })
        }
        PMFormField(label = Words.Issue.CYCLE) {
            PMSelect(
                options = app.seed.cycles.reversed().map { option(it.id, it.name, Words.span(it.start, it.end, today)) },
                value = issue.cycleId,
                emptyOption = Words.IssueMenu.NO_CYCLE,
                onChange = { id ->
                    if (id == issue.cycleId) return@PMSelect
                    val label = app.seed.cycle(id)?.let { Words.Said.cycle(ids, it.name) } ?: Words.Said.noCycle(ids)
                    app.change(ids, Change.ToCycle(id), label)
                },
            )
        }
        if (project != null && project.components.isNotEmpty()) {
            PMFormField(label = Words.Issue.COMPONENT) {
                PMTreeSelect(
                    label = Words.Issue.COMPONENT,
                    items = Options.components(project.components),
                    value = issue.componentId,
                    valueLabel = Logic.componentPath(project.components, issue.componentId ?: ""),
                    emptyOption = Words.Create.NO_COMPONENT,
                    onChange = { id -> if (id != issue.componentId) app.change(ids, Change.ToComponent(id), said(Field.Component)) },
                )
            }
        }
        PMFormField(label = Words.Issue.PARENT) {
            PMCombobox(
                options = state.issues
                    .filter { it.projectId == issue.projectId && it.id != issue.id && it.parentId != issue.id }
                    .sortedBy { it.number }
                    .map { PMComboboxOption(value = it.id, label = "${it.id} ${it.title}") },
                value = issue.parentId,
                placeholder = Words.Issue.NO_PARENT,
                clearable = true,
                onChange = { id -> if (id != issue.parentId) app.change(ids, Change.Parent(id), said(Field.Parent)) },
            )
        }
        PMDescriptionList(
            items = listOfNotNull(
                PMDescriptionListItem(term = Words.Issue.PROJECT, detail = { PMText { Text(project?.name ?: "") } }),
                PMDescriptionListItem(term = Words.Issue.REPORTER, detail = { PMText { Text(state.person(issue.reporterId)?.name ?: "") } }),
                PMDescriptionListItem(term = Words.Issue.CREATED, detail = { PMText { Text(Words.whenAt(issue.createdAt, today)) } }),
                PMDescriptionListItem(term = Words.Issue.UPDATED, detail = { PMText { Text(Words.whenAt(issue.updatedAt, today)) } }),
                issue.completedAt?.let { at -> PMDescriptionListItem(term = Words.Issue.COMPLETED, detail = { PMText { Text(Words.whenAt(at, today)) } }) },
            ),
        )
    }
}
