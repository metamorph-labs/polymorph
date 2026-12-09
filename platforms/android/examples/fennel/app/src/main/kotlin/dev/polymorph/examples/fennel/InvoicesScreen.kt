// Emitted from a screen spec (`polymorph-screen/1`): `InvoicesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fennel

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

/** What `InvoicesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class InvoicesModel(
    val loadStatus: PMLoadStatus,
    val words: InvoicesWords,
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
    val status: String?,
    val statusOptions: List<PMSelectOptionEntry>,
    val client: String?,
    val clientOptions: List<PMSelectOptionEntry>,
    val invoices: List<InvoiceRow>,
) {
    /**
     * The app extends it with values of its own: `InvoicesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `InvoicesScreen`, one function per action. */
interface InvoicesActions {
    fun onRetry()
    fun onRefresh()
    /** Clears the search and every filter. */
    fun onClear()
    fun onQueryChange(value: String)
    fun onPageChange(page: Double)
    /** Opens a new invoice, or says the month's allowance is used. */
    fun onNew()
    fun onStatusChange(value: String?)
    fun onClientChange(value: String?)
    fun onOpen(invoiceId: String)
}

/**
 * Every invoice, the newest first, searched by number, client or line and filtered by status and
 * client, fifteen to a page.
 */
@Composable
fun InvoicesScreen(model: InvoicesModel, actions: InvoicesActions) {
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
            ) {
                PMSelect(
                    options = model.statusOptions,
                    value = model.status,
                    onChange = actions::onStatusChange,
                    ariaLabel = model.words.status,
                )
                PMSelect(
                    options = model.clientOptions,
                    value = model.client,
                    onChange = actions::onClientChange,
                    ariaLabel = model.words.client,
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.list) {
                model.invoices.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.client,
                            description = row.detail,
                            meta = row.total,
                            onSelect = { actions.onOpen(row.id) },
                            trailing = { PMBadge(tone = row.statusTone, children = row.status) },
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
object InvoicesInert : InvoicesActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClear() {}
    override fun onQueryChange(value: String) {}
    override fun onPageChange(page: Double) {}
    override fun onNew() {}
    override fun onStatusChange(value: String?) {}
    override fun onClientChange(value: String?) {}
    override fun onOpen(invoiceId: String) {}
}
