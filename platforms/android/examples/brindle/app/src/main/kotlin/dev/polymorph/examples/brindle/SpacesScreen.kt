// Emitted from a screen spec (`polymorph-screen/1`): `SpacesScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus

/** What `SpacesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SpacesModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val listLabel: String,
    /** Each space with its summary and its count of pages. */
    val spaces: List<SpaceRow>,
) {
    /**
     * The app extends it with values of its own: `SpacesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SpacesScreen`, one function per action. */
interface SpacesActions {
    fun onRetry()
    fun onRefresh()
    fun onOpenSpace(spaceId: String)
}

/** The six spaces of the wiki, each with what it holds and how many pages, opening its tree. */
@Composable
fun SpacesScreen(model: SpacesModel, actions: SpacesActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
    ) {
        PMList(label = model.listLabel) {
            model.spaces.forEach { space ->
                key(space.id) {
                    PMListItem(
                        title = space.name,
                        description = space.detail,
                        meta = space.meta,
                        onSelect = { actions.onOpenSpace(space.id) },
                        leading = { PMIcon(name = space.icon) },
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
object SpacesInert : SpacesActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onOpenSpace(spaceId: String) {}
}
