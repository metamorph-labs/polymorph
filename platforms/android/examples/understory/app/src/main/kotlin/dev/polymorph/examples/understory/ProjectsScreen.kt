// Emitted from a screen spec (`polymorph-screen/1`): `ProjectsScreen`, for Android. The screen is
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
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu

/** What `ProjectsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ProjectsModel(
    val loadStatus: PMLoadStatus,
    val words: ProjectsWords,
    val description: String,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    /** Each project with its summary, its counts and its last conversation. */
    val projects: List<ProjectRow>,
    val deleteOpen: Boolean,
    val deleteTitle: String,
) {
    /**
     * The app extends it with values of its own: `ProjectsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ProjectsScreen`, one function per action. */
interface ProjectsActions {
    fun onRetry()
    fun onRefresh()
    fun onOpen(projectId: String)
    fun onCreate()
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The projects, each with what it holds and when it was last talked about, opening its page; a new
 * project, and each project's acts on its menu.
 */
@Composable
fun ProjectsScreen(model: ProjectsModel, actions: ProjectsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.description,
        actions = {
            PMButton(label = model.words.create, icon = PMIconRole.Add, onClick = actions::onCreate)
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
    ) {
        PMList(label = model.words.list) {
            model.projects.forEach { project ->
                key(project.id) {
                    PMListItem(
                        title = project.name,
                        description = project.detail,
                        meta = project.meta,
                        onSelect = { actions.onOpen(project.id) },
                        leading = { PMIcon(name = project.icon) },
                        trailing = {
                            PMMenu(
                                trigger = {
                                    PMButton(
                                        label = project.menuLabel,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        icon = PMIconRole.Overflow,
                                        iconOnly = true,
                                    )
                                },
                                items = project.menu,
                            )
                        },
                    )
                }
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
object ProjectsInert : ProjectsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onOpen(projectId: String) {}
    override fun onCreate() {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
