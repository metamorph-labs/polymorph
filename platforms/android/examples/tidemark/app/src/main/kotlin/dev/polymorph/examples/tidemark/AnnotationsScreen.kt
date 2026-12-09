// Emitted from a screen spec (`polymorph-screen/1`): `AnnotationsScreen`, for Android. The screen
// is the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere.
// The app renders it from a store that owns the model, its coroutines and its router, and
// implements the actions (`design/native/screen-contract.md`).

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
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `AnnotationsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class AnnotationsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Annotations`. */
    val words: AnnotationsWords,
    val refreshing: Boolean,
    val kindOptions: List<PMSelectOptionEntry>,
    val kind: String?,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    /** No dates annotated, or none of this kind. */
    val emptyState: PMEmptyStateProps,
    val rows: List<AnnotationRow>,
    val deleteOpen: Boolean,
    val deleteTitle: String,
) {
    /**
     * The app extends it with values of its own: `AnnotationsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `AnnotationsScreen`, one function per action. */
interface AnnotationsActions {
    fun onRetry()
    fun onRefresh()
    fun onNew()
    fun onKindChange(value: String?)
    fun onClear()
    fun onEdit(annotationId: String)
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The dates the team has annotated, newest first and narrowed by kind, each one changed, deleted
 * after a question or opened as a trend around it.
 */
@Composable
fun AnnotationsScreen(model: AnnotationsModel, actions: AnnotationsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.words.DESCRIPTION,
        actions = {
            PMButton(
                label = model.words.NEW,
                size = PMControlSize.Sm,
                icon = PMIconRole.Add,
                onClick = actions::onNew,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        filters = {
            PMFilterBar(
                isFiltered = model.isFiltered,
                onClear = actions::onClear,
                resultCount = model.resultCount,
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
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMList(label = model.words.TABLE) {
            model.rows.forEach { row ->
                key(row.id) {
                    PMListItem(
                        title = row.label,
                        description = row.date,
                        onSelect = { actions.onEdit(row.id) },
                        leading = { PMIcon(name = row.icon, label = row.kind) },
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
object AnnotationsInert : AnnotationsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNew() {}
    override fun onKindChange(value: String?) {}
    override fun onClear() {}
    override fun onEdit(annotationId: String) {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
