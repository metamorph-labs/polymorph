// Emitted from a screen spec (`polymorph-screen/1`): `ArtifactsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry

/** What `ArtifactsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ArtifactsModel(
    val loadStatus: PMLoadStatus,
    val words: ArtifactsWords,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val isFiltered: Boolean,
    val resultCount: PMFilterResultCount,
    val filterMessages: PMFilterBarMessages,
    val kindOptions: List<PMSelectOptionEntry>,
    val kind: String,
    val projectOptions: List<PMSelectOptionEntry>,
    val project: String,
    val orderOptions: List<PMSelectOptionEntry>,
    val order: String,
    /** Each artifact with its kind, its project and its versions. */
    val artifacts: List<ArtifactRow>,
) {
    /**
     * The app extends it with values of its own: `ArtifactsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ArtifactsScreen`, one function per action. */
interface ArtifactsActions {
    fun onRetry()
    fun onRefresh()
    fun onClearFilters()
    fun onKindChange(value: String?)
    fun onProjectChange(value: String?)
    fun onOrderChange(value: String?)
    fun onOpen(artifactId: String)
}

/**
 * Everything Fern or the person wrote, from every project, filtered by kind and project and put in
 * an order, each opening its versions.
 */
@Composable
fun ArtifactsScreen(model: ArtifactsModel, actions: ArtifactsActions) {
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
                resultCount = model.resultCount,
                fold = PMFilterBarFold.Narrow,
                messages = model.filterMessages,
            ) {
                PMSelect(
                    options = model.kindOptions,
                    value = model.kind,
                    onChange = actions::onKindChange,
                    ariaLabel = model.words.kind,
                )
                PMSelect(
                    options = model.projectOptions,
                    value = model.project,
                    onChange = actions::onProjectChange,
                    ariaLabel = model.words.project,
                )
                PMSelect(
                    options = model.orderOptions,
                    value = model.order,
                    onChange = actions::onOrderChange,
                    ariaLabel = model.words.order,
                )
            }
        },
    ) {
        PMList(label = model.words.list) {
            model.artifacts.forEach { artifact ->
                key(artifact.id) {
                    PMListItem(
                        title = artifact.title,
                        description = artifact.detail,
                        meta = artifact.meta,
                        onSelect = { actions.onOpen(artifact.id) },
                        leading = { PMIcon(name = artifact.icon) },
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
object ArtifactsInert : ArtifactsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onClearFilters() {}
    override fun onKindChange(value: String?) {}
    override fun onProjectChange(value: String?) {}
    override fun onOrderChange(value: String?) {}
    override fun onOpen(artifactId: String) {}
}
