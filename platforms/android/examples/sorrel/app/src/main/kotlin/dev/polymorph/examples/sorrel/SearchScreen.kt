// Emitted from a screen spec (`polymorph-screen/1`): `SearchScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSearchPage
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `SearchScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SearchModel(
    val loadStatus: PMLoadStatus,
    val words: FindWords,
    val query: String,
    val from: String?,
    val fromOptions: List<PMSelectOptionEntry>,
    val label: String?,
    val labelOptions: List<PMSelectOptionEntry>,
    val attachment: PMCheckedState,
    val filtered: Boolean,
    val emptyState: PMEmptyStateProps,
    val found: String,
    /** Whether a query or a filter is set; before one, the recent searches show. */
    val searching: Boolean,
    val hits: List<HitRow>,
    val recent: List<RecentRow>,
) {
    /**
     * The app extends it with values of its own: `SearchModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SearchScreen`, one function per action. */
interface SearchActions {
    fun onBack()
    fun onRetry()
    fun onQueryChange(value: String)
    /** Keeps the query among the recent searches. */
    fun onSearch()
    fun onFromChange(value: String?)
    fun onLabelChange(value: String?)
    fun onAttachmentChange(checked: PMCheckedState)
    fun onClear()
    fun onOpen(id: String)
    fun onRecent(query: String)
}

/**
 * Searching the mail: a query, three filters, then the conversations found, or the recent searches
 * before a query.
 */
@Composable
fun SearchScreen(model: SearchModel, actions: SearchActions) {
    PMSearchPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        search = {
            PMSearchInput(
                value = model.query,
                onChange = actions::onQueryChange,
                placeholder = model.words.PLACEHOLDER,
                clearLabel = model.words.CLEAR,
                ariaLabel = model.words.LABEL,
            )
        },
        searchLabel = model.words.LABEL,
        emptyState = model.emptyState,
        description = model.words.DESCRIPTION,
        backLabel = model.words.BACK,
        onBack = actions::onBack,
        onSubmit = actions::onSearch,
        filters = {
            PMStack(gap = PMSpaceStep.S3) {
                PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.End, wrap = true) {
                    PMFormField(label = model.words.FROM) {
                        PMSelect(
                            options = model.fromOptions,
                            size = PMControlSize.Sm,
                            emptyOption = model.words.FROM_PLACEHOLDER,
                            value = model.from,
                            onChange = actions::onFromChange,
                        )
                    }
                    PMFormField(label = model.words.LABEL_FILTER) {
                        PMSelect(
                            options = model.labelOptions,
                            size = PMControlSize.Sm,
                            emptyOption = model.words.ANY_LABEL,
                            value = model.label,
                            onChange = actions::onLabelChange,
                        )
                    }
                }
                PMInline(
                    gap = PMSpaceStep.S3,
                    align = PMInlineAlign.Center,
                    justify = PMInlineJustify.Between,
                    wrap = true,
                ) {
                    PMCheckbox(
                        label = model.words.ATTACHMENT,
                        checked = model.attachment,
                        onCheckedChange = actions::onAttachmentChange,
                    )
                    if (model.filtered) {
                        PMButton(
                            label = model.words.RESET,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            onClick = actions::onClear,
                        )
                    }
                }
            }
        },
        stickySearch = true,
        children = if (model.searching) {
            {
                PMStack(gap = PMSpaceStep.S3) {
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.found) }
                    PMList(label = model.words.RESULTS) {
                        model.hits.forEach { hit ->
                            key(hit.id) {
                                PMListItem(
                                    title = hit.people,
                                    description = hit.text,
                                    meta = hit.at,
                                    onSelect = { actions.onOpen(hit.id) },
                                    leading = { PMAvatar(name = hit.face) },
                                )
                            }
                        }
                    }
                }
            }
        } else if (!model.searching) {
            {
                PMList(label = model.words.RECENT) {
                    model.recent.forEach { search ->
                        key(search.query) {
                            PMListItem(
                                title = search.query,
                                description = search.description,
                                onSelect = { actions.onRecent(search.query) },
                                leading = { PMIcon(name = PMIconRole.Time) },
                            )
                        }
                    }
                }
            }
        } else {
            null
        },
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SearchInert : SearchActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onQueryChange(value: String) {}
    override fun onSearch() {}
    override fun onFromChange(value: String?) {}
    override fun onLabelChange(value: String?) {}
    override fun onAttachmentChange(checked: PMCheckedState) {}
    override fun onClear() {}
    override fun onOpen(id: String) {}
    override fun onRecent(query: String) {}
}
