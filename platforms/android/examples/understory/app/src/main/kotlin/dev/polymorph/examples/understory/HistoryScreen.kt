// Emitted from a screen spec (`polymorph-screen/1`): `HistoryScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep

/** What `HistoryScreen` shows. `loadStatus` says which of the four load states it is in. */
data class HistoryModel(
    val loadStatus: PMLoadStatus,
    val words: HistoryWords,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    val query: String,
    val showOptions: List<PMSegmentedControlOption>,
    val show: String,
    val projectOptions: List<PMSelectOptionEntry>,
    val project: String,
    /** Each conversation with its project, its count of messages and the line that matched. */
    val conversations: List<ConversationRow>,
    val renameOpen: Boolean,
    val renameValue: String,
    val renameError: String?,
    val deleteOpen: Boolean,
    val deleteTitle: String,
) {
    /**
     * The app extends it with values of its own: `HistoryModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `HistoryScreen`, one function per action. */
interface HistoryActions {
    fun onRetry()
    fun onRefresh()
    fun onClearFilters()
    fun onQueryChange(value: String)
    fun onShowChange(value: String)
    fun onProjectChange(value: String?)
    fun onOpen(conversationId: String)
    fun onRenameOpenChange(open: Boolean)
    fun onRenameValueChange(value: String)
    fun onRename()
    fun onRenameCancel()
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * Every conversation, newest first: a search over everything said, the active, pinned or archived
 * ones, one project's, and each conversation's acts on its menu.
 */
@Composable
fun HistoryScreen(model: HistoryModel, actions: HistoryActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClearFilters,
                search = {
                    PMSearchInput(
                        value = model.query,
                        onChange = actions::onQueryChange,
                        placeholder = model.words.searchPlaceholder,
                        ariaLabel = model.words.search,
                    )
                },
                resultCount = model.resultCount,
                messages = model.filterMessages,
            ) {
                PMSegmentedControl(
                    options = model.showOptions,
                    label = model.words.show,
                    value = model.show,
                    onChange = actions::onShowChange,
                )
                PMSelect(
                    options = model.projectOptions,
                    value = model.project,
                    onChange = actions::onProjectChange,
                    ariaLabel = model.words.project,
                )
            }
        },
    ) {
        PMList(label = model.words.list) {
            model.conversations.forEach { conversation ->
                key(conversation.id) {
                    PMListItem(
                        title = conversation.title,
                        description = conversation.detail,
                        meta = conversation.meta,
                        onSelect = { actions.onOpen(conversation.id) },
                        leading = { PMIcon(name = conversation.icon) },
                        trailing = {
                            PMMenu(
                                trigger = {
                                    PMButton(
                                        label = conversation.menuLabel,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        icon = PMIconRole.Overflow,
                                        iconOnly = true,
                                    )
                                },
                                items = conversation.menu,
                            )
                        },
                    )
                }
            }
        }
        PMDialog(
            title = model.words.renameTitle,
            open = model.renameOpen,
            onOpenChange = actions::onRenameOpenChange,
            footer = {
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                    PMButton(
                        label = model.words.cancel,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onRenameCancel,
                    )
                    PMButton(
                        label = model.words.save,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = actions::onRename,
                    )
                }
            },
        ) {
            PMFormField(
                label = model.words.renameLabel,
                error = model.renameError,
                required = true,
            ) {
                PMInput(value = model.renameValue, onChange = actions::onRenameValueChange)
            }
        }
        PMConfirmDialog(
            title = model.deleteTitle,
            confirmLabel = model.words.deleteConfirm,
            onConfirm = actions::onDelete,
            description = model.words.deleteBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.keep,
            open = model.deleteOpen,
            onOpenChange = actions::onDeleteOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object HistoryInert : HistoryActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClearFilters() {}
    override fun onQueryChange(value: String) {}
    override fun onShowChange(value: String) {}
    override fun onProjectChange(value: String?) {}
    override fun onOpen(conversationId: String) {}
    override fun onRenameOpenChange(open: Boolean) {}
    override fun onRenameValueChange(value: String) {}
    override fun onRename() {}
    override fun onRenameCancel() {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
