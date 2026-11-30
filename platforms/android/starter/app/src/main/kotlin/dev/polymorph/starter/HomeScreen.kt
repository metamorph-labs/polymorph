// Emitted from a screen spec (`polymorph-screen/1`): `HomeScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.starter

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus

/** What `HomeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class HomeModel(
    val loadStatus: PMLoadStatus,
    val items: List<Item>,
) {
    /**
     * The app extends it with values of its own: `HomeModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `HomeScreen`, one function per action. */
interface HomeActions {
    /** Loads the items again after a failure. */
    fun onRetry()
}

/** The first destination: the app's items as a list. */
@Composable
fun HomeScreen(model: HomeModel, actions: HomeActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = "Home",
        emptyState = PMEmptyStateProps(title = "Nothing here yet", icon = PMIconRole.Inbox),
    ) {
        PMList(label = "Items") {
            model.items.forEach { item ->
                key(item.id) { PMListItem(title = item.title, description = item.detail) }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object HomeInert : HomeActions {
    override fun onRetry() {}
}
