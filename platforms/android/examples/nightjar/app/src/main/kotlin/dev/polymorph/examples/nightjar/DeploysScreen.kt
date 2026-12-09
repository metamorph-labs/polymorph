// Emitted from a screen spec (`polymorph-screen/1`): `DeploysScreen`, for Android. The screen is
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
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `DeploysScreen` shows. `loadStatus` says which of the four load states it is in. */
data class DeploysModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    /** No record matches the filters, or none exists. */
    val emptyState: PMEmptyStateProps,
    val words: DeploysWords,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val query: String,
    val service: String?,
    val serviceOptions: List<PMSelectOptionEntry>,
    val status: String?,
    val statusOptions: List<PMSelectOptionEntry>,
    /** The page of deploys, each already written in words. */
    val deploys: List<DeployRow>,
    val page: Double,
    val pageCount: Double,
    /** Whether there is more than one page. */
    val paged: Boolean,
) {
    /**
     * The app extends it with values of its own: `DeploysModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `DeploysScreen`, one function per action. */
interface DeploysActions {
    fun onRetry()
    fun onRefresh()
    /** Opens the form that starts a deploy. */
    fun onStart()
    /** Clears the search and every filter. */
    fun onClear()
    fun onQueryChange(value: String)
    fun onServiceChange(value: String?)
    fun onStatusChange(value: String?)
    /** Opens a deploy. */
    fun onOpen(deployId: String)
    fun onPageChange(page: Double)
}

/**
 * Every deploy to the chosen environment, newest first, filtered and paged by fifteen, a running
 * one with its progress.
 */
@Composable
fun DeploysScreen(model: DeploysModel, actions: DeploysActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        actions = {
            PMButton(
                label = model.words.start,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onStart,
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
                PMSelect(
                    options = model.serviceOptions,
                    value = model.service,
                    onChange = actions::onServiceChange,
                    ariaLabel = model.words.service,
                )
                PMSelect(
                    options = model.statusOptions,
                    value = model.status,
                    onChange = actions::onStatusChange,
                    ariaLabel = model.words.status,
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.list) {
                model.deploys.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.title,
                            description = row.detail,
                            meta = row.id,
                            onSelect = { actions.onOpen(row.id) },
                            trailing = {
                                PMBadge(
                                    variant = row.statusVariant,
                                    tone = row.statusTone,
                                    children = row.status,
                                )
                            },
                        )
                    }
                }
            }
            if (model.paged) {
                PMPagination(
                    page = model.page,
                    pageCount = model.pageCount,
                    onPageChange = actions::onPageChange,
                    label = model.words.pages,
                )
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object DeploysInert : DeploysActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onStart() {}
    override fun onClear() {}
    override fun onQueryChange(value: String) {}
    override fun onServiceChange(value: String?) {}
    override fun onStatusChange(value: String?) {}
    override fun onOpen(deployId: String) {}
    override fun onPageChange(page: Double) {}
}
