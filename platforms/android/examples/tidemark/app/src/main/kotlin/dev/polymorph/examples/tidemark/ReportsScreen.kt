// Emitted from a screen spec (`polymorph-screen/1`): `ReportsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMTreeItem
import dev.polymorph.ui.PMTreeSelect

/** What `ReportsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ReportsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Library`. */
    val words: LibraryWords,
    val refreshing: Boolean,
    /** One entry for each kind of report, each opening a new one. */
    val newMenu: List<PMMenuEntry>,
    val query: String,
    val kindOptions: List<PMSelectOptionEntry>,
    val kind: String?,
    /** The folders as a tree, each level in name order. */
    val folders: List<PMTreeItem>,
    val folder: String?,
    /** The chosen folder's path, which the closed field shows. */
    val folderName: String?,
    val tagOptions: List<PMMultiSelectOption>,
    val tags: List<String>,
    val ownerOptions: List<PMSelectOptionEntry>,
    val owner: String?,
    val pinnedOnly: Boolean,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    /** No reports yet, or none that match, with the way out of each. */
    val emptyState: PMEmptyStateProps,
    /** The page of reports shown. */
    val rows: List<ReportRow>,
    val page: Double,
    val pageCount: Double,
    val hasPages: Boolean,
    val deleteOpen: Boolean,
    val deleteTitle: String,
) {
    /**
     * The app extends it with values of its own: `ReportsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ReportsScreen`, one function per action. */
interface ReportsActions {
    fun onRetry()
    fun onRefresh()
    fun onQueryChange(value: String)
    fun onKindChange(value: String?)
    fun onFolderChange(value: String?)
    fun onTagsChange(value: List<String>)
    fun onOwnerChange(value: String?)
    fun onPinnedOnlyChange(value: Boolean)
    fun onClear()
    fun onOpen(reportId: String)
    fun onPageChange(page: Double)
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The library: every saved report, found by name, kind, folder, tag or maker, and from each row
 * what can be done with it, a page at a time.
 */
@Composable
fun ReportsScreen(model: ReportsModel, actions: ReportsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.words.DESCRIPTION,
        actions = {
            PMMenu(
                trigger = {
                    PMButton(
                        label = model.words.NEW,
                        size = PMControlSize.Sm,
                        icon = PMIconRole.Add,
                        trailingIcon = PMIconRole.Down,
                    )
                },
                items = model.newMenu,
                align = PMMenuAlign.End,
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
                        placeholder = model.words.SEARCH_PLACEHOLDER,
                        size = PMControlSize.Sm,
                        ariaLabel = model.words.SEARCH,
                    )
                },
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Narrow,
                messages = model.filterMessages,
            ) {
                PMSelect(
                    options = model.kindOptions,
                    size = PMControlSize.Sm,
                    emptyOption = model.words.ANY_KIND,
                    value = model.kind,
                    onChange = actions::onKindChange,
                    ariaLabel = model.words.KIND,
                )
                PMTreeSelect(
                    label = model.words.FOLDER_LABEL,
                    items = model.folders,
                    value = model.folder,
                    onChange = actions::onFolderChange,
                    valueLabel = model.folderName,
                    emptyOption = model.words.ANY_FOLDER,
                    size = PMControlSize.Sm,
                    ariaLabel = model.words.FOLDER,
                )
                PMMultiSelect(
                    options = model.tagOptions,
                    value = model.tags,
                    onChange = actions::onTagsChange,
                    placeholder = model.words.ANY_TAG,
                    size = PMControlSize.Sm,
                    ariaLabel = model.words.TAGS,
                )
                PMSelect(
                    options = model.ownerOptions,
                    size = PMControlSize.Sm,
                    emptyOption = model.words.ANYONE,
                    value = model.owner,
                    onChange = actions::onOwnerChange,
                    ariaLabel = model.words.OWNER,
                )
                PMSwitch(
                    label = model.words.PINNED_ONLY,
                    checked = model.pinnedOnly,
                    onCheckedChange = actions::onPinnedOnlyChange,
                )
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = model.words.TABLE) {
                model.rows.forEach { row ->
                    key(row.id) {
                        PMListItem(
                            title = row.name,
                            description = row.description,
                            meta = row.meta,
                            onSelect = { actions.onOpen(row.id) },
                            leading = if (row.pinned) {
                                { PMIcon(name = PMIconRole.Pinned, label = model.words.PINNED) }
                            } else {
                                null
                            },
                            trailing = {
                                PMMenu(
                                    trigger = {
                                        PMButton(
                                            label = row.menuLabel,
                                            appearance = PMButtonAppearance.GhostNeutral,
                                            size = PMControlSize.Sm,
                                            icon = PMIconRole.Overflow,
                                            iconOnly = true,
                                        )
                                    },
                                    items = row.menu,
                                    align = PMMenuAlign.End,
                                )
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
        PMConfirmDialog(
            title = model.deleteTitle,
            confirmLabel = model.words.DELETE_CONFIRM,
            onConfirm = actions::onDelete,
            description = model.words.DELETE_BODY,
            tone = PMConfirmDialogTone.Danger,
            open = model.deleteOpen,
            onOpenChange = actions::onDeleteOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ReportsInert : ReportsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onQueryChange(value: String) {}
    override fun onKindChange(value: String?) {}
    override fun onFolderChange(value: String?) {}
    override fun onTagsChange(value: List<String>) {}
    override fun onOwnerChange(value: String?) {}
    override fun onPinnedOnlyChange(value: Boolean) {}
    override fun onClear() {}
    override fun onOpen(reportId: String) {}
    override fun onPageChange(page: Double) {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
