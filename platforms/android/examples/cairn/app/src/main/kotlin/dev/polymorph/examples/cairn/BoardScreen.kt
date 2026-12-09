// A project's board: its issues by status. A phone has no room for six columns
// side by side, so each status is a section down the page, and a card moves
// from the menu a press and hold opens. A wide screen puts the sections in a
// grid of columns.

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMCardSize
import dev.polymorph.ui.PMContextMenu
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** How many finished issues the Done and Cancelled sections show before pointing to Issues. */
private const val FINISHED_SHOWN = 8

@Composable
fun BoardRoute(app: Cairn, projectId: String) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var deleting by remember { mutableStateOf<String?>(null) }
    var labelling by remember { mutableStateOf<String?>(null) }
    val project = app.seed.project(projectId)
    if (project == null) {
        Missing(Words.Project.NOT_FOUND_TITLE, Words.Project.NOT_FOUND_BODY, Words.Project.BACK) { app.router.back() }
        return
    }
    val issues = state.issues.filter { it.projectId == project.id }
    val key = "board:${project.id}"
    PMListPage(
        loadStatus = loadStatus(app, key, empty = issues.isEmpty()),
        onRetry = { app.loads.retry(key) },
        title = "${project.name}: ${Words.Board.TITLE}",
        description = Words.Board.DESCRIPTION,
        backLabel = project.name,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        body = PMListPageBody.Bare,
        emptyState = PMEmptyStateProps(
            title = Words.Board.EMPTY_TITLE,
            description = Words.Board.EMPTY_BODY,
            icon = PMIconRole.Table,
            action = {
                PMButton(
                    label = Words.Board.EMPTY_ACTION,
                    icon = PMIconRole.Add,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = { startIssue(app, projectId = project.id) },
                )
            },
        ),
        filters = {
            PMSelect(
                options = Options.projects(app.seed),
                value = project.id,
                ariaLabel = Words.Board.PROJECT,
                onChange = { id -> id?.takeIf { it != project.id }?.let { app.router.replace(Destination.Board(it)) } },
            )
        },
    ) {
        PMGrid(columns = PMGridColumns.Columns3, gap = PMSpaceStep.S6) {
            Status.entries.forEach { status ->
                val column = issues.filter { it.status == status }.sortedWith(compareBy({ it.priority.ordinal }, { it.number }))
                val finished = !status.open
                val shown = if (finished) column.sortedByDescending { it.updatedAt }.take(FINISHED_SHOWN) else column
                PMStack(gap = PMSpaceStep.S3) {
                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between) {
                        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                            StatusBadge(status)
                            PMHeading(children = Words.issues(column.size), level = PMHeadingLevel.Level2)
                        }
                        if (status.open) {
                            PMButton(
                                label = Words.Board.addTo(Words.status(status)),
                                icon = PMIconRole.Add,
                                iconOnly = true,
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = PMControlSize.Sm,
                                onClick = { startIssue(app, projectId = project.id, status = status) },
                            )
                        }
                    }
                    if (column.isEmpty()) PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Board.EMPTY) }
                    shown.forEach { issue ->
                        BoardCard(app, state, issue, onDelete = { deleting = issue.id }, onLabels = { labelling = issue.id })
                    }
                    if (shown.size < column.size) {
                        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Board.moreDone(column.size - shown.size)) }
                    }
                }
            }
        }
    }
    DeleteIssues(app, listOfNotNull(deleting), deleting != null, onOpenChange = { if (!it) deleting = null })
    AddLabels(app, listOfNotNull(labelling), labelling != null, onOpenChange = { if (!it) labelling = null })
}

@Composable
private fun BoardCard(app: Cairn, state: TrackerState, issue: Issue, onDelete: () -> Unit, onLabels: () -> Unit) {
    val ids = listOf(issue.id)
    val assignee = state.person(issue.assigneeId)
    val moves = Status.entries.filter { it != issue.status }.map { status ->
        PMMenuEntry.Item(
            PMMenuItemEntry(label = Words.IssueMenu.moveTo(Words.status(status)), onSelect = {
                app.change(ids, Change.ToStatus(status), Words.Said.status(ids, Words.status(status)))
            }),
        )
    }
    PMContextMenu(
        entries = listOf(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Board.OPEN, icon = PMIconRole.Forward, onSelect = { app.router.open(Destination.IssueDetail(issue.id)) }))) +
            PMMenuEntry.Separator + moves + PMMenuEntry.Separator +
            issueMenu(app, ids, onLabels = onLabels, onDelete = onDelete).filterNot { it is PMMenuEntry.Submenu && it.value.label == Words.IssueMenu.STATUS },
    ) {
        PMCard(
            title = issue.title,
            headingLevel = PMCardHeadingLevel.HeadingLevel3,
            size = PMCardSize.Sm,
            href = issue.id,
            label = "${issue.id}: ${issue.title}",
            onNavigate = { app.router.open(Destination.IssueDetail(issue.id)) },
        ) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(issue.id) }
                    PriorityBadge(issue.priority)
                }
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    issue.due?.let { PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.due(it, app.today)) } }
                    PMAvatar(name = assignee?.name ?: Words.Person.UNASSIGNED, size = PMControlSize.Sm)
                }
            }
        }
    }
}

