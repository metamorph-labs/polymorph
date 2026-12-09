// Issues: every issue in a table that a phone draws as a list, with search,
// filters, a sort, saved views, pages, and changes to several issues at once.
// It is written by hand because its filter bar, its view menu and its bulk
// actions read the store in ways a screen spec does not describe.

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableColumnWidth
import dev.polymorph.ui.PMDataTableMessages
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMenuLeafEntry
import dev.polymorph.ui.PMMenuSubmenuEntry
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMPaginationMessages
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSortDirection
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSplitButton
import dev.polymorph.ui.PMSplitButtonAppearance
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** A menu of one level, from the entries a submenu would hold. */
fun PMMenuLeafEntry.entry(): PMMenuEntry = when (this) {
    is PMMenuLeafEntry.Item -> PMMenuEntry.Item(value)
    is PMMenuLeafEntry.Checkbox -> PMMenuEntry.Checkbox(value)
    is PMMenuLeafEntry.Label -> PMMenuEntry.Label(value)
    PMMenuLeafEntry.Separator -> PMMenuEntry.Separator
}

/** The New issue button: blank, or from the bug or feature outline. */
@Composable
fun NewIssueButton(app: Cairn, projectId: String? = null) {
    PMSplitButton(
        label = Words.Create.BUTTON,
        icon = PMIconRole.Add,
        appearance = PMSplitButtonAppearance.SolidAccent,
        menuLabel = Words.Create.MENU_LABEL,
        onClick = { startIssue(app, projectId = projectId) },
        entries = listOf(
            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Create.BUG, icon = PMIconRole.Warning, onSelect = { startIssue(app, Logic.Template.Bug, projectId) })),
            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Create.FEATURE, icon = PMIconRole.Favorite, onSelect = { startIssue(app, Logic.Template.Feature, projectId) })),
        ),
    )
}

private sealed interface ViewDialog {
    data object Save : ViewDialog
    data class Rename(val view: View) : ViewDialog
    data class Delete(val view: View) : ViewDialog
}

@Composable
fun IssuesRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val me = state.me ?: return
    val list = state.list
    val filters = list.filters
    val today = app.today
    val matching = Logic.sort(Logic.filter(state.issues, filters, me.id, today), list.sort, state.people)
    val page = Logic.page(matching, list.page, state.prefs.perPage)
    val selection = list.selection.filter { id -> state.issues.any { it.id == id } }
    val view = state.views.firstOrNull { it.id == list.viewId }
    var deleteOpen by remember { mutableStateOf(false) }
    var labelsOpen by remember { mutableStateOf(false) }
    var viewDialog by remember { mutableStateOf<ViewDialog?>(null) }
    val project = app.seed.project(filters.projectId)

    fun filtersTo(next: Filters) = app.tracker.setFilters(next)

    val clearAction: @Composable () -> Unit = {
        PMButton(label = Words.Issues.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = { filtersTo(Filters()) })
    }

    val status = loadStatus(app, "issues", empty = state.issues.isEmpty())
    PMListPage(
        loadStatus = status,
        onRetry = { app.loads.retry("issues") },
        title = view?.name ?: Words.Issues.TITLE,
        description = Words.Issues.description(project?.name),
        emptyState = PMEmptyStateProps(
            title = Words.Issues.NONE_TITLE,
            description = Words.Issues.NONE_BODY,
            icon = PMIconRole.ListBulleted,
            action = { NewIssueButton(app) },
        ),
        onRefresh = app::refresh,
        refreshing = refreshing,
        actions = { NewIssueButton(app, filters.projectId) },
        summary = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMSelect(
                    options = listOf(option(NO_VIEW, Words.Views.NONE)) + state.views.map { option(it.id, it.name) },
                    value = list.viewId ?: NO_VIEW,
                    onChange = { id -> app.tracker.applyView(id?.takeIf { it != NO_VIEW }) },
                    ariaLabel = Words.Views.LABEL,
                    size = PMControlSize.Sm,
                )
                if (state.viewChanged) PMBadge(children = Words.Views.CHANGED, tone = PMBadgeTone.Warning, variant = PMBadgeVariant.Soft)
                PMMenu(
                    trigger = { PMButton(label = Words.Views.MENU, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm) },
                    items = buildList {
                        add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Views.SAVE, icon = PMIconRole.Add, onSelect = { viewDialog = ViewDialog.Save })))
                        if (view != null) {
                            add(
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(
                                        label = Words.Views.update(view.name),
                                        icon = PMIconRole.Refresh,
                                        disabled = !state.viewChanged,
                                        onSelect = {
                                            app.tracker.updateView(view.id)
                                            app.notify(Words.Said.viewUpdated(view.name))
                                        },
                                    ),
                                ),
                            )
                            add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Views.RENAME, icon = PMIconRole.Edit, onSelect = { viewDialog = ViewDialog.Rename(view) })))
                            add(PMMenuEntry.Separator)
                            add(
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(label = Words.Views.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { viewDialog = ViewDialog.Delete(view) }),
                                ),
                            )
                        }
                    },
                )
            }
        },
        filters = {
            IssueFilters(app, state, filters, shown = matching.size, total = state.issues.size, ready = status == PMLoadStatus.Ready, onChange = ::filtersTo)
        },
    ) {
        PMDataTable(
            columns = columns(state, today),
            data = page.rows,
            getRowId = { it.id },
            label = Words.Issues.TABLE,
            emptyState = PMEmptyStateProps(title = Words.Issues.EMPTY_TITLE, description = Words.Issues.EMPTY_BODY, icon = PMIconRole.Filter, action = clearAction),
            sort = PMDataTableSort(key = list.sort.key.key, direction = if (list.sort.ascending) PMSortDirection.Asc else PMSortDirection.Desc),
            onSortChange = { sort ->
                SortKey.of(sort.key)?.let { key -> app.tracker.setSort(Sort(key, sort.direction == PMSortDirection.Asc)) }
            },
            selection = selection.toSet(),
            onSelectionChange = { app.tracker.select(it) },
            getRowLabel = { "${it.id}: ${it.title}" },
            getRowName = { it.id },
            onRowClick = { app.router.open(Destination.IssueDetail(it.id)) },
            messages = PMDataTableMessages(
                selected = { Words.Issues.selected(it.toInt()) },
                selectAll = Words.Issues.SELECT_ALL,
                selectRow = Words.Issues.SELECT_ONE,
            ),
            bulkActions = {
                BulkActions(app, selection, onLabels = { labelsOpen = true }, onDelete = { deleteOpen = true })
            },
            pagination = if (page.pageCount <= 1) {
                null
            } else {
                {
                    PMStack(gap = PMSpaceStep.S2) {
                        val from = (page.page - 1) * state.prefs.perPage + 1
                        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                            Text(Words.Issues.range(from, from + page.rows.size - 1, matching.size))
                        }
                        PMPagination(
                            page = page.page.toDouble(),
                            pageCount = page.pageCount.toDouble(),
                            onPageChange = { app.tracker.setPage(it.toInt()) },
                            label = Words.Issues.PAGES,
                            messages = PMPaginationMessages(previous = Words.Issues.PREVIOUS, next = Words.Issues.NEXT, page = { Words.Issues.page(it.toInt()) }),
                        )
                    }
                }
            },
        )
    }

    DeleteIssues(app, selection, deleteOpen, onOpenChange = { deleteOpen = it }, onDeleted = { app.tracker.select(emptySet()) })
    AddLabels(app, selection, labelsOpen, onOpenChange = { labelsOpen = it })
    ViewDialogs(app, viewDialog, onClose = { viewDialog = null })
}

private const val NO_VIEW = "all"

private fun columns(state: TrackerState, today: java.time.LocalDate): List<PMDataTableColumn<Issue>> = listOf(
    PMDataTableColumn(key = SortKey.Title.key, header = Words.Issues.COL_TITLE, value = { it.title }, sortable = true, width = PMDataTableColumnWidth.Fill),
    PMDataTableColumn(key = SortKey.Id.key, header = Words.Issues.COL_ID, value = { it.id }, width = PMDataTableColumnWidth.Sm),
    PMDataTableColumn(key = SortKey.Status.key, header = Words.Issues.COL_STATUS, value = { Words.status(it.status) }, cell = { StatusBadge(it.status) }),
    PMDataTableColumn(key = SortKey.Priority.key, header = Words.Issues.COL_PRIORITY, value = { Words.priority(it.priority) }, cell = { PriorityBadge(it.priority) }, sortable = true, hideOrder = 2.0),
    PMDataTableColumn(
        key = SortKey.Assignee.key,
        header = Words.Issues.COL_ASSIGNEE,
        value = { state.person(it.assigneeId)?.name ?: Words.Person.UNASSIGNED },
        hideOrder = 1.0,
    ),
    PMDataTableColumn(
        key = SortKey.Due.key,
        header = Words.Issues.COL_DUE,
        value = { issue -> issue.due?.let { Words.day(it, today) } ?: Words.Issues.NO_DATE },
        sortable = true,
        hideOrder = 3.0,
    ),
)

/** The filter bar: search, and one choice for each field an issue is filtered by. */
@Composable
private fun IssueFilters(app: Cairn, state: TrackerState, filters: Filters, shown: Int, total: Int, ready: Boolean, onChange: (Filters) -> Unit) {
    PMFilterBar(
        isFiltered = Logic.isFiltered(filters),
        onClear = { onChange(Filters()) },
        fold = PMFilterBarFold.Narrow,
        // The count is only true once the list is: not over a skeleton, an empty state or a failure.
        resultCount = if (ready) PMFilterResultCount(shown = shown.toDouble(), total = total.toDouble()) else null,
        messages = PMFilterBarMessages(
            clear = Words.Issues.CLEAR,
            filters = Words.Issues.FOLD,
            resultCount = { Words.Issues.count(it.shown.toInt(), it.total?.toInt() ?: it.shown.toInt()) },
        ),
        search = {
            PMSearchInput(
                value = filters.query,
                onChange = { onChange(filters.copy(query = it)) },
                placeholder = Words.Issues.SEARCH,
                ariaLabel = Words.Issues.SEARCH,
                clearLabel = Words.Issues.CLEAR,
            )
        },
    ) {
        FilterSelect(Words.Issues.PROJECT, Words.Issues.ANY_PROJECT, Options.projects(app.seed), filters.projectId) { onChange(filters.copy(projectId = it)) }
        FilterSelect(
            Words.Issues.STATUS,
            Words.Issues.ANY_STATUS,
            listOf(option(OPEN, Words.Issues.OPEN)) + Options.statuses(),
            filters.status,
        ) { onChange(filters.copy(status = it)) }
        FilterSelect(Words.Issues.PRIORITY, Words.Issues.ANY_PRIORITY, Options.priorities(), filters.priority?.key) {
            onChange(filters.copy(priority = it?.let(Priority::of)))
        }
        FilterSelect(
            Words.Issues.ASSIGNEE,
            Words.Issues.ANYONE,
            listOf(option(Assignee.ME, Words.Issues.ME), option(Assignee.UNASSIGNED, Words.Issues.UNASSIGNED)) +
                state.people.filter { it.id != state.accountId }.map { option(it.id, it.name) },
            filters.assigneeId,
        ) { onChange(filters.copy(assigneeId = it)) }
        FilterSelect(Words.Issues.LABEL, Words.Issues.ANY_LABEL, Logic.labelsInUse(state.issues).map { option(it, it) }, filters.label) {
            onChange(filters.copy(label = it))
        }
        FilterSelect(Words.Issues.CYCLE, Words.Issues.ANY_CYCLE, app.seed.cycles.reversed().map { option(it.id, it.name) }, filters.cycleId) {
            onChange(filters.copy(cycleId = it))
        }
        FilterSelect(
            Words.Issues.DUE,
            Words.Issues.ANY_DUE,
            listOf(
                option(DueFilter.Overdue.key, Words.Issues.OVERDUE),
                option(DueFilter.Week.key, Words.Issues.WEEK),
                option(DueFilter.None.key, Words.Issues.NO_DUE),
            ),
            filters.due?.key,
        ) { onChange(filters.copy(due = DueFilter.of(it))) }
        SortSelect(app, state.list.sort)
    }
}

@Composable
private fun FilterSelect(label: String, any: String, options: List<PMSelectOptionEntry>, value: String?, onChange: (String?) -> Unit) {
    PMSelect(options = options, value = value, emptyOption = any, onChange = onChange, ariaLabel = label, placeholder = any)
}

@Composable
private fun SortSelect(app: Cairn, sort: Sort) {
    val options = SortKey.entries.flatMap { key ->
        listOf(
            option("${key.key}:asc", "${Words.Issues.sortBy(key)}, ${Words.Issues.ASCENDING.lowercase()}"),
            option("${key.key}:desc", "${Words.Issues.sortBy(key)}, ${Words.Issues.DESCENDING.lowercase()}"),
        )
    }
    PMSelect(
        options = options,
        value = "${sort.key.key}:${if (sort.ascending) "asc" else "desc"}",
        onChange = { value ->
            val (key, direction) = (value ?: return@PMSelect).split(':')
            SortKey.of(key)?.let { app.tracker.setSort(Sort(it, direction == "asc")) }
        },
        ariaLabel = Words.Issues.SORT,
    )
}

/** What a person can do to the ticked rows. */
@Composable
private fun BulkActions(app: Cairn, ids: List<String>, onLabels: () -> Unit, onDelete: () -> Unit) {
    PMInline(gap = PMSpaceStep.S2, wrap = true, justify = PMInlineJustify.Start) {
        PMMenu(
            trigger = { PMButton(label = Words.Issues.BULK_STATUS, trailingIcon = PMIconRole.Down, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm) },
            items = statusEntries(app, ids).map { it.entry() },
        )
        PMMenu(
            trigger = { PMButton(label = Words.Issues.BULK_ASSIGN, trailingIcon = PMIconRole.Down, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm) },
            items = assignEntries(app, ids).map { it.entry() },
        )
        PMMenu(
            trigger = { PMButton(label = Words.Issues.BULK_MORE, trailingIcon = PMIconRole.Down, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm) },
            items = listOf(
                PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.Issues.BULK_PRIORITY, icon = PMIconRole.Up, items = priorityEntries(app, ids))),
                PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.Issues.BULK_CYCLE, icon = PMIconRole.Calendar, items = cycleEntries(app, ids))),
                PMMenuEntry.Item(PMMenuItemEntry(label = Words.Issues.BULK_LABELS, icon = PMIconRole.Tag, onSelect = onLabels)),
                PMMenuEntry.Separator,
                PMMenuEntry.Item(PMMenuItemEntry(label = Words.Issues.BULK_DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = onDelete)),
            ),
        )
    }
}

/** Saving the list as a view, renaming one, and deleting one. */
@Composable
private fun ViewDialogs(app: Cairn, dialog: ViewDialog?, onClose: () -> Unit) {
    var name by remember(dialog) { mutableStateOf((dialog as? ViewDialog.Rename)?.view?.name ?: "") }
    var error by remember(dialog) { mutableStateOf<String?>(null) }
    val naming = dialog is ViewDialog.Save || dialog is ViewDialog.Rename
    fun submit() {
        val renaming = dialog as? ViewDialog.Rename
        val fault = app.tracker.viewNameFault(name, except = renaming?.view?.id)
        if (fault != null) {
            error = fault
            return
        }
        onClose()
        if (renaming != null) {
            app.tracker.renameView(renaming.view.id, name.trim())
            app.notify(Words.Said.viewRenamed(name.trim()))
        } else {
            app.tracker.saveView(name.trim())
            app.notify(Words.Said.viewSaved(name.trim()))
        }
    }
    PMDialog(
        title = if (dialog is ViewDialog.Rename) Words.Views.RENAME_TITLE else Words.Views.SAVE_TITLE,
        description = if (dialog is ViewDialog.Rename) null else Words.Views.SAVE_BODY,
        open = naming,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Views.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = onClose)
                PMButton(
                    label = if (dialog is ViewDialog.Rename) Words.Views.RENAME_ACTION else Words.Views.SAVE_ACTION,
                    appearance = PMButtonAppearance.SolidAccent,
                    type = PMButtonType.Submit,
                    onClick = ::submit,
                )
            }
        },
    ) {
        PMFormField(label = Words.Views.NAME, error = error, required = true) {
            PMInput(
                value = name,
                onChange = {
                    name = it
                    error = null
                },
                placeholder = Words.Views.NAME_PLACEHOLDER,
                maxLength = 60.0,
                autoFocus = true,
            )
        }
    }
    val deleting = (dialog as? ViewDialog.Delete)?.view
    PMConfirmDialog(
        title = Words.Views.deleteTitle(deleting?.name ?: ""),
        description = Words.Views.DELETE_BODY,
        confirmLabel = Words.Views.DELETE_CONFIRM,
        cancelLabel = Words.Views.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = deleting != null,
        onOpenChange = { if (!it) onClose() },
        onConfirm = {
            onClose()
            if (deleting != null) {
                val label = Words.Said.viewDeleted(deleting.name)
                app.tracker.deleteView(deleting.id, label)
                app.changed(label)
            }
        },
    )
}
