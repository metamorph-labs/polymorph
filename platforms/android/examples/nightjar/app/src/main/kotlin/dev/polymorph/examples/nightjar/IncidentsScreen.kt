// Emitted from a screen spec (`polymorph-screen/1`): `IncidentsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `IncidentsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class IncidentsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    /** No record matches the filters, or none exists. */
    val emptyState: PMEmptyStateProps,
    val words: IncidentsWords,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val query: String,
    val severity: String?,
    val severityOptions: List<PMSelectOptionEntry>,
    /** All, open or resolved. */
    val show: String,
    val showOptions: List<PMSegmentedControlOption>,
    /** Each incident already written in words. */
    val incidents: List<IncidentRow>,
) {
    /**
     * The app extends it with values of its own: `IncidentsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `IncidentsScreen`, one function per action. */
interface IncidentsActions {
    fun onRetry()
    fun onRefresh()
    /** Opens the form that declares an incident. */
    fun onDeclare()
    /** Clears the search and every filter. */
    fun onClear()
    fun onQueryChange(value: String)
    fun onSeverityChange(value: String?)
    fun onShowChange(value: String)
    /** Opens an incident. */
    fun onOpen(incidentId: String)
}

/**
 * Open and past incidents, the open ones first, searched and filtered by state and severity, each
 * opening its timeline.
 */
@Composable
fun IncidentsScreen(model: IncidentsModel, actions: IncidentsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        actions = {
            PMButton(
                label = model.words.declare,
                appearance = PMButtonAppearance.SolidDanger,
                icon = PMIconRole.Warning,
                onClick = actions::onDeclare,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClear,
                search = {
                    PMSearchInput(
                        value = model.query,
                        onChange = actions::onQueryChange,
                        placeholder = model.words.searchPlaceholder,
                        ariaLabel = model.words.search,
                    )
                },
                resultCount = model.resultCount,
            ) {
                PMSegmentedControl(
                    options = model.showOptions,
                    label = model.words.show,
                    value = model.show,
                    onChange = actions::onShowChange,
                )
                PMSelect(
                    options = model.severityOptions,
                    value = model.severity,
                    onChange = actions::onSeverityChange,
                    ariaLabel = model.words.severity,
                )
            }
        },
    ) {
        PMList(label = model.words.list) {
            model.incidents.forEach { row ->
                key(row.id) {
                    PMListItem(
                        title = row.title,
                        description = row.detail,
                        meta = row.status,
                        onSelect = { actions.onOpen(row.id) },
                        trailing = {
                            PMBadge(
                                variant = row.severityVariant,
                                tone = row.severityTone,
                                children = row.severity,
                            )
                        },
                    )
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object IncidentsInert : IncidentsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onDeclare() {}
    override fun onClear() {}
    override fun onQueryChange(value: String) {}
    override fun onSeverityChange(value: String?) {}
    override fun onShowChange(value: String) {}
    override fun onOpen(incidentId: String) {}
}
