// Emitted from a screen spec (`polymorph-screen/1`): `PatientsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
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
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `PatientsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class PatientsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Patients`. */
    val words: PatientsWords,
    /** How many people are registered. */
    val description: String,
    val refreshing: Boolean,
    /** The role may register a patient. */
    val canRegister: Boolean,
    val query: String,
    /** Every clinic, after all of them. */
    val clinicOptions: List<PMSelectOptionEntry>,
    val clinic: String?,
    val showOptions: List<PMSelectOptionEntry>,
    val show: String?,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    /** Nobody matches, with a way to clear the search. */
    val emptyState: PMEmptyStateProps,
    /** The page of patients shown. */
    val rows: List<PatientRow>,
    val page: Double,
    val pageCount: Double,
    val hasPages: Boolean,
) {
    /**
     * The app extends it with values of its own: `PatientsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `PatientsScreen`, one function per action. */
interface PatientsActions {
    fun onRetry()
    fun onRefresh()
    fun onRegister()
    fun onQueryChange(value: String)
    fun onClinicChange(value: String?)
    fun onShowChange(value: String?)
    fun onClear()
    fun onOpen(patientId: String)
    fun onPageChange(page: Double)
}

/**
 * Every registered patient, found by name, phone or number and narrowed by home clinic or by what
 * is on their record, a page at a time.
 */
@Composable
fun PatientsScreen(model: PatientsModel, actions: PatientsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.description,
        actions = if (model.canRegister) {
            {
                PMButton(
                    label = model.words.REGISTER,
                    appearance = PMButtonAppearance.SolidAccent,
                    size = PMControlSize.Sm,
                    icon = PMIconRole.Add,
                    onClick = actions::onRegister,
                    ariaLabel = model.words.REGISTER_LABEL,
                )
            }
        } else {
            null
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
                        placeholder = model.words.SEARCH_PLACEHOLDER,
                        ariaLabel = model.words.SEARCH,
                    )
                },
                resultCount = model.resultCount,
            ) {
                PMSelect(
                    options = model.clinicOptions,
                    size = PMControlSize.Sm,
                    value = model.clinic,
                    onChange = actions::onClinicChange,
                    ariaLabel = model.words.CLINIC,
                )
                PMSelect(
                    options = model.showOptions,
                    size = PMControlSize.Sm,
                    value = model.show,
                    onChange = actions::onShowChange,
                    ariaLabel = model.words.SHOW,
                )
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.LIST) {
                model.rows.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.name,
                            description = row.detail,
                            meta = row.number,
                            onSelect = { actions.onOpen(row.id) },
                            trailing = if (row.allergy) {
                                {
                                    PMBadge(
                                        tone = PMBadgeTone.Warning,
                                        icon = PMIconRole.Warning,
                                        children = model.words.ALLERGY,
                                    )
                                }
                            } else {
                                null
                            },
                        )
                    }
                }
            }
            if (model.hasPages) {
                PMPagination(
                    page = model.page,
                    pageCount = model.pageCount,
                    onPageChange = actions::onPageChange,
                    label = model.words.PAGES,
                )
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object PatientsInert : PatientsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onRegister() {}
    override fun onQueryChange(value: String) {}
    override fun onClinicChange(value: String?) {}
    override fun onShowChange(value: String?) {}
    override fun onClear() {}
    override fun onOpen(patientId: String) {}
    override fun onPageChange(page: Double) {}
}
