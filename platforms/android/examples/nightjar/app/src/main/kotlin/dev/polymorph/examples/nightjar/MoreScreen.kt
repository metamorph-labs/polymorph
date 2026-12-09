// Emitted from a screen spec (`polymorph-screen/1`): `MoreScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.nightjar

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus

/** What `MoreScreen` shows. `loadStatus` says which of the four load states it is in. */
data class MoreModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val placesLabel: String,
    /** Each place with what it holds. */
    val places: List<MoreRow>,
    val emptyState: PMEmptyStateProps,
) {
    /**
     * The app extends it with values of its own: `MoreModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `MoreScreen`, one function per action. */
interface MoreActions {
    fun onPlace(id: String)
}

/** Everything the bar has no room for: Logs, Alerts, Access, the audit trail and Settings. */
@Composable
fun MoreScreen(model: MoreModel, actions: MoreActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        body = PMListPageBody.Bare,
    ) {
        PMList(label = model.placesLabel) {
            model.places.forEach { row ->
                key(row.id) {
                    PMListItem(
                        title = row.title,
                        description = row.detail,
                        onSelect = { actions.onPlace(row.id) },
                        leading = { PMIcon(name = row.icon) },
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
object MoreInert : MoreActions {
    override fun onPlace(id: String) {}
}
