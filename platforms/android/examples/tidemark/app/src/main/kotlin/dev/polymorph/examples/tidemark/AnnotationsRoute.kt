// Annotated dates (`screens/AnnotationsPage.tsx`): the store side of `AnnotationsScreen`. A row
// opens its annotation to change it; its menu also deletes it, with undo, or starts a daily trend
// of the sixty days around it.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One annotated date as the list shows it. */
data class AnnotationRow(
    val id: String,
    val label: String,
    /** Its kind and its date. */
    val date: String,
    /** Its kind, which the icon says. */
    val kind: String,
    val icon: PMIconRole,
    val menuLabel: String,
    val menu: List<PMMenuEntry>,
)

private const val KEY = "annotations"
private const val NEW = "new"

@Composable
fun AnnotationsRoute(store: TidemarkStore, session: Session) {
    val words = Words.Annotations
    val state = session.state
    val data = session.data
    val format = session.format
    val scope = rememberCoroutineScope()
    var kind by rememberSaveable { mutableStateOf<String?>(null) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    // The annotation being changed, `NEW` for a new one, or null with the dialog closed.
    var editing by rememberSaveable { mutableStateOf<String?>(null) }
    var deleting by rememberSaveable { mutableStateOf<String?>(null) }
    val filtered = state.annotations.filter { kind == null || it.kind.value == kind }.sortedByDescending { it.date }
    val status = loadStatus(store, session, KEY, empty = filtered.isEmpty())
    val doomed = state.annotations.firstOrNull { it.id == deleting }

    val around = { annotation: Annotation ->
        val day = Time.dayOfIso(annotation.date) ?: data.lastDay
        val blank = Reports.blank(ReportKind.Trend, data.lastDay)
        if (blank is TrendDef) {
            val def = blank.copy(
                grain = Grain.Day,
                compare = false,
                range = RangeChoice.Dates(Time.isoOfDay(maxOf(data.firstDay, day - 30)), Time.isoOfDay(minOf(data.lastDay, day + 30))),
            )
            store.dispatch(Action.Draft("new:trend", def))
            store.router.openOn(Tab.Reports, Destination.NewReport(ReportKind.Trend))
        }
    }

    AnnotationsScreen(
        model = AnnotationsModel(
            loadStatus = status,
            words = words,
            refreshing = refreshing,
            kindOptions = options(AnnotationKind.entries.map { it.value to Words.annotationKind(it) }),
            kind = kind,
            isFiltered = kind != null,
            resultCount = PMFilterResultCount(shown = filtered.size.toDouble(), total = state.annotations.size.toDouble()),
            filterMessages = PMFilterBarMessages(
                clear = words.CLEAR,
                filters = words.FILTERS,
                resultCount = { count -> words.results(count.shown.toInt(), (count.total ?: count.shown).toInt()) },
            ),
            emptyState = if (state.annotations.isEmpty()) {
                PMEmptyStateProps(
                    icon = PMIconRole.Comment,
                    title = Words.Annotations.Empty.TITLE,
                    description = Words.Annotations.Empty.BODY,
                    action = { PMButton(label = words.NEW, appearance = PMButtonAppearance.SoftAccent, onClick = { editing = NEW }) },
                )
            } else {
                PMEmptyStateProps(
                    icon = PMIconRole.Search,
                    title = Words.Annotations.Empty.FILTERED,
                    description = Words.Annotations.Empty.FILTERED_BODY,
                    action = { PMButton(label = words.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = { kind = null }) },
                )
            },
            rows = filtered.map { annotation ->
                AnnotationRow(
                    id = annotation.id,
                    label = annotation.label,
                    date = "${Words.annotationKind(annotation.kind)} · ${format.day(Time.dayOfIso(annotation.date) ?: 0)}",
                    kind = Words.annotationKind(annotation.kind),
                    icon = annotationIcon(annotation.kind),
                    menuLabel = words.actionsFor(annotation.label),
                    menu = listOf(
                        PMMenuEntry.Item(PMMenuItemEntry(label = words.EDIT, icon = PMIconRole.Edit) { editing = annotation.id }),
                        PMMenuEntry.Item(PMMenuItemEntry(label = words.SEE, icon = PMIconRole.Forward) { around(annotation) }),
                        PMMenuEntry.Separator,
                        PMMenuEntry.Item(PMMenuItemEntry(label = words.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { deleting = annotation.id }),
                    ),
                )
            },
            deleteOpen = doomed != null,
            deleteTitle = words.deleteTitle(doomed?.label ?: ""),
        ),
        actions = object : AnnotationsActions {
            override fun onRetry() = store.loads.retry(KEY)

            override fun onRefresh() {
                scope.launch {
                    refreshing = true
                    delay(maxOf(session.loadMillis, 400))
                    refreshing = false
                }
            }

            override fun onNew() {
                editing = NEW
            }

            override fun onKindChange(value: String?) {
                kind = value
            }

            override fun onClear() {
                kind = null
            }

            override fun onEdit(annotationId: String) {
                editing = annotationId
            }

            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }

            override fun onDelete() {
                val annotation = doomed ?: return
                deleting = null
                store.change(Action.DeleteAnnotation(annotation.id), words.deleted(annotation.label), Action.Restore(annotations = state.annotations))
            }
        },
    )

    editing?.let { id ->
        val annotation = state.annotations.firstOrNull { it.id == id }
        if (id == NEW || annotation != null) AnnotationDialog(store, session, annotation) { editing = null }
    }
}
