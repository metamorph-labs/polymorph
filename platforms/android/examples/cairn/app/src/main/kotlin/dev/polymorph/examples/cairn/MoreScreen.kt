// Emitted from a screen spec (`polymorph-screen/1`): `MoreScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `MoreScreen` shows. `loadStatus` says which of the four load states it is in. */
data class MoreModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val placesLabel: String,
    /** Cycles, Team and Settings, each with what it holds. */
    val places: List<MoreRow>,
    val viewsTitle: String,
    /** The saved views, each with what it filters. */
    val views: List<MoreRow>,
    val hasViews: Boolean,
    val noViews: String,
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
    /** Opens Issues with the view's filters and sort. */
    fun onView(id: String)
}

/** Everything the bar has no room for: Cycles, Team, Settings and the saved views. */
@Composable
fun MoreScreen(model: MoreModel, actions: MoreActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S6) {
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
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(level = PMHeadingLevel.Level2, children = model.viewsTitle)
                if (model.hasViews) {
                    PMList(label = model.viewsTitle) {
                        model.views.forEach { row ->
                            key(row.id) {
                                PMListItem(
                                    title = row.title,
                                    description = row.detail,
                                    onSelect = { actions.onView(row.id) },
                                    leading = { PMIcon(name = row.icon) },
                                )
                            }
                        }
                    }
                } else {
                    PMText(tone = PMTextTone.Secondary) { Text(model.noViews) }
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
    override fun onView(id: String) {}
}
