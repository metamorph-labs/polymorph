// The report library: the store side of `ReportsScreen` (`screens/ReportsPage.tsx`). The web's
// table becomes a list on a phone: a row names the report, its kind and its folder, and the day it
// changed; its menu does what the table's row menu does. What a report answers is on its own page.
// The list is newest first, which is the web's default sort.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMultiSelectOption
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One saved report as the library lists it. */
data class ReportRow(
    val id: String,
    val name: String,
    /** Its kind, its folder, whether it is pinned and whether it has unsaved changes. */
    val description: String,
    /** The day it last changed. */
    val meta: String,
    /** Its kind, which the icon says. Every row has one, so the names line up. */
    val kind: String,
    val icon: PMIconRole,
    val menuLabel: String,
    val menu: List<PMMenuEntry>,
)

private const val KEY = "reports"
private const val PAGE_SIZE = 10

@Composable
fun ReportsRoute(store: TidemarkStore, session: Session) {
    val words = Words.Library
    val state = session.state
    val format = session.format
    val scope = rememberCoroutineScope()
    var query by rememberSaveable { mutableStateOf("") }
    var kind by rememberSaveable { mutableStateOf<String?>(null) }
    var folderId by rememberSaveable { mutableStateOf<String?>(null) }
    var tags by rememberSaveable { mutableStateOf(emptyList<String>()) }
    var owner by rememberSaveable { mutableStateOf<String?>(null) }
    var pinnedOnly by rememberSaveable { mutableStateOf(false) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf<String?>(null) }
    var editing by rememberSaveable { mutableStateOf<String?>(null) }

    val pinned = state.pins.map { it.reportId }.toSet()
    val allTags = state.reports.flatMap { it.tags }.toSortedSet().toList()
    val text = query.trim().lowercase()
    val folders = folderId?.let { folderWithin(state.folders, it) }
    val filtered = state.reports.filter { report ->
        (kind == null || report.def.kind.value == kind) &&
            (folders == null || (report.folderId != null && report.folderId in folders)) &&
            (owner == null || report.ownerId == owner) &&
            (!pinnedOnly || report.id in pinned) &&
            tags.all { it in report.tags } &&
            (text.isEmpty() || (listOf(report.name, report.description) + report.tags).any { it.lowercase().contains(text) })
    }.sortedByDescending { it.updatedAt }
    val pageCount = maxOf(1, (filtered.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val at = page.coerceIn(1, pageCount)
    val isFiltered = query.isNotEmpty() || kind != null || folderId != null || tags.isNotEmpty() || owner != null || pinnedOnly
    val clear = {
        query = ""
        kind = null
        folderId = null
        tags = emptyList()
        owner = null
        pinnedOnly = false
        page = 1
    }
    val status = loadStatus(store, session, KEY, empty = filtered.isEmpty())

    val duplicate = { report: SavedReport ->
        var name = words.copyOf(report.name)
        while (state.reports.any { it.name == name }) name = words.copyOf(name)
        store.dispatch(Action.DuplicateReport(report.id, store.nextId("r"), name, store.now()))
        store.notify(words.duplicated(name))
    }
    val togglePin = { report: SavedReport ->
        if (report.id in pinned) {
            store.dispatch(Action.Unpin(report.id))
            store.notify(words.unpinnedToast(report.name))
        } else {
            store.dispatch(Action.PinReport(report.id))
            store.notify(words.pinnedToast(report.name))
        }
    }
    val open = { id: String -> store.router.open(Destination.Report(id)) }
    val turn = { next: Double -> page = next.toInt() }

    val rows = filtered.drop((at - 1) * PAGE_SIZE).take(PAGE_SIZE).map { report ->
        val folder = report.folderId?.let { folderPath(state.folders, it) } ?: Words.Details.NO_FOLDER
        ReportRow(
            id = report.id,
            name = report.name,
            description = listOfNotNull(
                Words.kindLabel(report.def.kind),
                folder,
                words.PINNED_ONLY.takeIf { report.id in pinned },
                words.UNSAVED.takeIf { report.id in state.drafts },
            ).joinToString(" · "),
            meta = format.shortDay(Time.dayOfMs(report.updatedAt)),
            kind = Words.kindLabel(report.def.kind),
            icon = kindIcon(report.def.kind),
            menuLabel = words.actionsFor(report.name),
            menu = listOf(
                PMMenuEntry.Item(PMMenuItemEntry(label = words.OPEN, icon = PMIconRole.Forward) { open(report.id) }),
                PMMenuEntry.Item(PMMenuItemEntry(label = words.DETAILS, icon = PMIconRole.Edit) { editing = report.id }),
                PMMenuEntry.Item(PMMenuItemEntry(label = words.DUPLICATE, icon = PMIconRole.Duplicate) { duplicate(report) }),
                PMMenuEntry.Item(PMMenuItemEntry(label = if (report.id in pinned) words.UNPIN else words.PIN, icon = PMIconRole.Pinned) { togglePin(report) }),
                PMMenuEntry.Separator,
                PMMenuEntry.Item(PMMenuItemEntry(label = words.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { deleting = report.id }),
            ),
        )
    }
    val doomed = deleting?.let(state::report)

    ReportsScreen(
        model = ReportsModel(
            loadStatus = status,
            words = words,
            refreshing = refreshing,
            newMenu = ReportKind.entries.map { option ->
                PMMenuEntry.Item(PMMenuItemEntry(label = Words.kindLabel(option), icon = kindIcon(option)) { store.router.open(Destination.NewReport(option)) })
            },
            query = query,
            kindOptions = options(ReportKind.entries.map { it.value to Words.kindLabel(it) }),
            kind = kind,
            folders = treeItems(folderTree(state.folders)),
            folder = folderId,
            folderName = folderId?.let { folderPath(state.folders, it) },
            tagOptions = allTags.map { PMMultiSelectOption(value = it, label = it) },
            tags = tags,
            ownerOptions = options(Catalog.PEOPLE.map { it.id to it.name }),
            owner = owner,
            pinnedOnly = pinnedOnly,
            isFiltered = isFiltered,
            resultCount = PMFilterResultCount(shown = if (status == PMLoadStatus.Empty) 0.0 else filtered.size.toDouble(), total = state.reports.size.toDouble()),
            filterMessages = PMFilterBarMessages(
                clear = words.CLEAR,
                filters = words.FILTERS,
                resultCount = { count -> words.results(count.shown.toInt(), (count.total ?: count.shown).toInt()) },
            ),
            emptyState = if (state.reports.isEmpty()) {
                PMEmptyStateProps(
                    icon = PMIconRole.Document,
                    title = Words.Library.Empty.NONE,
                    description = Words.Library.Empty.NONE_BODY,
                    action = { PMButton(label = words.NEW, appearance = PMButtonAppearance.SoftAccent, onClick = { store.router.open(Destination.NewReport(ReportKind.Trend)) }) },
                )
            } else {
                PMEmptyStateProps(
                    icon = PMIconRole.Search,
                    title = Words.Library.Empty.TITLE,
                    description = Words.Library.Empty.BODY,
                    action = { PMButton(label = words.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) },
                )
            },
            rows = rows,
            page = at.toDouble(),
            pageCount = pageCount.toDouble(),
            hasPages = pageCount > 1,
            deleteOpen = doomed != null,
            deleteTitle = words.deleteTitle(doomed?.name ?: ""),
        ),
        actions = object : ReportsActions {
            override fun onRetry() = store.loads.retry(KEY)

            override fun onRefresh() {
                scope.launch {
                    refreshing = true
                    delay(maxOf(session.loadMillis, 400))
                    refreshing = false
                }
            }

            override fun onQueryChange(value: String) {
                query = value
                page = 1
            }

            override fun onKindChange(value: String?) {
                kind = value
                page = 1
            }

            override fun onFolderChange(value: String?) {
                folderId = value
                page = 1
            }

            override fun onTagsChange(value: List<String>) {
                tags = value
                page = 1
            }

            override fun onOwnerChange(value: String?) {
                owner = value
                page = 1
            }

            override fun onPinnedOnlyChange(value: Boolean) {
                pinnedOnly = value
                page = 1
            }

            override fun onClear() = clear()

            override fun onOpen(reportId: String) = open(reportId)

            override fun onPageChange(page: Double) = turn(page)

            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }

            override fun onDelete() {
                val report = doomed ?: return
                deleting = null
                store.change(
                    Action.DeleteReports(listOf(report.id)),
                    words.deleted(1, report.name),
                    Action.Restore(reports = state.reports, pins = state.pins, drafts = state.drafts),
                )
            }
        },
    )

    editing?.let(state::report)?.let { report ->
        DetailsDialog(
            store = store,
            session = session,
            title = Words.Details.EDIT_TITLE,
            submitLabel = Words.Details.SAVE_CHANGES,
            reportId = report.id,
            initial = ReportDetails(report.name, report.description, report.folderId, report.tags),
            onSave = { details ->
                store.dispatch(
                    Action.DescribeReport(
                        report.id,
                        name = details.name,
                        description = details.description,
                        folderId = details.folderId,
                        moveFolder = true,
                        tags = details.tags,
                        at = store.now(),
                    ),
                )
                store.notify(words.DETAILS_SAVED)
                editing = null
            },
            onClose = { editing = null },
        )
    }
}
