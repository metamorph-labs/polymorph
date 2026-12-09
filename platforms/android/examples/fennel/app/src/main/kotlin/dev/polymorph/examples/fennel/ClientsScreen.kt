// Emitted from a screen spec (`polymorph-screen/1`): `ClientsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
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
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSparkline
import dev.polymorph.ui.PMStack

/** What `ClientsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ClientsModel(
    val loadStatus: PMLoadStatus,
    val words: ClientsWords,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    /** No record matches the filters, or none exists. */
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val query: String,
    val page: Double,
    val pageCount: Double,
    val paged: Boolean,
    val clients: List<ClientRow>,
) {
    /**
     * The app extends it with values of its own: `ClientsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ClientsScreen`, one function per action. */
interface ClientsActions {
    fun onRetry()
    fun onRefresh()
    /** Clears the search and every filter. */
    fun onClear()
    fun onQueryChange(value: String)
    fun onPageChange(page: Double)
    /** Opens a new client, or says Starter's three are used. */
    fun onNew()
    fun onOpen(clientId: String)
}

/**
 * Every client by name, each with what is owed and six months of invoicing, searched by name,
 * contact or city, fifteen to a page.
 */
@Composable
fun ClientsScreen(model: ClientsModel, actions: ClientsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        actions = {
            PMButton(
                label = model.words.new,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onNew,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        refreshLabel = model.words.refresh,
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
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.list) {
                model.clients.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.name,
                            description = row.detail,
                            meta = row.outstanding,
                            onSelect = { actions.onOpen(row.id) },
                            leading = { PMAvatar(name = row.name, size = PMControlSize.Sm) },
                            trailing = { PMSparkline(data = row.trend, label = row.trendLabel) },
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
object ClientsInert : ClientsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClear() {}
    override fun onQueryChange(value: String) {}
    override fun onPageChange(page: Double) {}
    override fun onNew() {}
    override fun onOpen(clientId: String) {}
}
