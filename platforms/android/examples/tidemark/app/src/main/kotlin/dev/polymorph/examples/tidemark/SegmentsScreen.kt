// Emitted from a screen spec (`polymorph-screen/1`): `SegmentsScreen`, for Android. The screen is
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
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign

/** What `SegmentsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SegmentsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Segments`. */
    val words: SegmentsWords,
    val refreshing: Boolean,
    /** No segments yet, with the way to make one. */
    val emptyState: PMEmptyStateProps,
    val rows: List<SegmentRow>,
    val deleteOpen: Boolean,
    val deleteTitle: String,
    /** Whether saved reports use it, and what they count once it is gone. */
    val deleteBody: String,
) {
    /**
     * The app extends it with values of its own: `SegmentsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SegmentsScreen`, one function per action. */
interface SegmentsActions {
    fun onRetry()
    fun onRefresh()
    fun onNew()
    fun onOpen(segmentId: String)
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * Every segment, how many accounts each holds now, and from each one its rules, its accounts, a
 * trend over it and deleting it after a question.
 */
@Composable
fun SegmentsScreen(model: SegmentsModel, actions: SegmentsActions) {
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
        body = PMListPageBody.Bare,
    ) {
        PMList(label = model.words.TABLE) {
            model.rows.forEach { row ->
                key(row.id) {
                    PMListItem(
                        title = row.name,
                        description = row.detail,
                        meta = row.size,
                        onSelect = { actions.onOpen(row.id) },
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
            description = model.deleteBody,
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
object SegmentsInert : SegmentsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNew() {}
    override fun onOpen(segmentId: String) {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
