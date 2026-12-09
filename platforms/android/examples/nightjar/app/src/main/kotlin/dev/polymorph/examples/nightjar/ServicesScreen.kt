// Emitted from a screen spec (`polymorph-screen/1`): `ServicesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `ServicesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ServicesModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    /** No record matches the filters, or none exists. */
    val emptyState: PMEmptyStateProps,
    val words: ServicesWords,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val query: String,
    val team: String?,
    val teamOptions: List<PMSelectOptionEntry>,
    val health: String?,
    val healthOptions: List<PMSelectOptionEntry>,
    val tier: String?,
    val tierOptions: List<PMSelectOptionEntry>,
    /** Each service already written in words, the least healthy first. */
    val services: List<ServiceRow>,
) {
    /**
     * The app extends it with values of its own: `ServicesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ServicesScreen`, one function per action. */
interface ServicesActions {
    fun onRetry()
    fun onRefresh()
    /** Clears the search and every filter. */
    fun onClear()
    fun onQueryChange(value: String)
    fun onTeamChange(value: String?)
    fun onHealthChange(value: String?)
    fun onTierChange(value: String?)
    /** Opens a service. */
    fun onOpen(serviceId: String)
}

/**
 * The services of the chosen environment, searched and filtered, each with its health, version and
 * numbers, which opens it.
 */
@Composable
fun ServicesScreen(model: ServicesModel, actions: ServicesActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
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
                    options = model.teamOptions,
                    value = model.team,
                    onChange = actions::onTeamChange,
                    ariaLabel = model.words.team,
                )
                PMSelect(
                    options = model.healthOptions,
                    value = model.health,
                    onChange = actions::onHealthChange,
                    ariaLabel = model.words.health,
                )
                PMSelect(
                    options = model.tierOptions,
                    value = model.tier,
                    onChange = actions::onTierChange,
                    ariaLabel = model.words.tier,
                )
            }
        },
    ) {
        PMList(label = model.words.list) {
            model.services.forEach { row ->
                key(row.id) {
                    PMListItem(
                        title = row.name,
                        description = row.detail,
                        meta = row.team,
                        onSelect = { actions.onOpen(row.id) },
                        trailing = {
                            PMBadge(
                                variant = row.healthVariant,
                                tone = row.healthTone,
                                children = row.health,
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
object ServicesInert : ServicesActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClear() {}
    override fun onQueryChange(value: String) {}
    override fun onTeamChange(value: String?) {}
    override fun onHealthChange(value: String?) {}
    override fun onTierChange(value: String?) {}
    override fun onOpen(serviceId: String) {}
}
