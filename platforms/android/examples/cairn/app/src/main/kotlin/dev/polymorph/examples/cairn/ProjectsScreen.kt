// Emitted from a screen spec (`polymorph-screen/1`): `ProjectsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `ProjectsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ProjectsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    /** Each project already written in words. */
    val projects: List<ProjectCard>,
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
    /** Opens a project's overview. */
    fun onOpen(projectId: String, href: String)
}

/** The projects Fernhill is building, each a card with its progress that opens its overview. */
@Composable
fun ProjectsScreen(model: ProjectsModel, actions: ProjectsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        emptyState = model.emptyState,
        description = model.description,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        body = PMListPageBody.Bare,
    ) {
        PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S4) {
            model.projects.forEach { project ->
                key(project.id) {
                    PMCard(
                        href = project.href,
                        label = project.label,
                        onNavigate = { href -> actions.onOpen(project.id, href) },
                    ) {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMInline(
                                gap = PMSpaceStep.S3,
                                align = PMInlineAlign.Start,
                                justify = PMInlineJustify.Between,
                            ) {
                                PMHeading(level = PMHeadingLevel.Level3, children = project.name)
                                PMBadge(
                                    variant = PMBadgeVariant.Outline,
                                    tone = PMBadgeTone.Neutral,
                                    children = project.key,
                                )
                            }
                            PMText(tone = PMTextTone.Secondary) { Text(project.summary) }
                            PMProgress(value = project.percent, label = project.progressLabel)
                            PMInline(
                                gap = PMSpaceStep.S3,
                                align = PMInlineAlign.Center,
                                justify = PMInlineJustify.Between,
                                wrap = true,
                            ) {
                                PMText(size = PMTextSize.Sm) { Text(project.counts) }
                                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                    PMAvatar(name = project.leadName, size = PMControlSize.Sm)
                                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                                        Text(project.lead)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ProjectsInert : ProjectsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onOpen(projectId: String, href: String) {}
}
