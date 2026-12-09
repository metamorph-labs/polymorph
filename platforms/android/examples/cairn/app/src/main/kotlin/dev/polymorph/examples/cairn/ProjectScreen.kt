// Emitted from a screen spec (`polymorph-screen/1`): `ProjectScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartOrientation
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDonutCenter
import dev.polymorph.ui.PMDonutChart
import dev.polymorph.ui.PMDonutSegment
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `ProjectScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ProjectModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val backLabel: String,
    val refreshing: Boolean,
    val boardLabel: String,
    val issuesLabel: String,
    val stats: List<PMStatProps>,
    val flowTitle: String,
    val flowData: List<Map<String, PMChartValue?>>,
    val flowSeries: List<PMChartSeries>,
    val flowX: PMChartXAxis,
    val flowY: PMChartYAxis,
    val hasShares: Boolean,
    val statusTitle: String,
    val statusSegments: List<PMDonutSegment>,
    val statusCenter: PMDonutCenter,
    val hasLoad: Boolean,
    val loadTitle: String,
    val loadData: List<Map<String, PMChartValue?>>,
    val loadSeries: List<PMChartSeries>,
    val loadX: PMChartXAxis,
    val loadY: PMChartYAxis,
    val recentTitle: String,
    /** The issues changed last. */
    val recent: List<IssueRow>,
    val hasRecent: Boolean,
    val recentEmpty: String,
    val aboutTitle: String,
    /** The key, the lead, when it started and its people. */
    val about: List<PMDescriptionListItem>,
    /** False for a project with no issues yet, whose charts would be empty. */
    val hasIssues: Boolean,
    val emptyTitle: String,
    val emptyBody: String,
    val emptyAction: String,
) {
    /**
     * The app extends it with values of its own: `ProjectModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ProjectScreen`, one function per action. */
interface ProjectActions {
    fun onBack()
    fun onRetry()
    fun onRefresh()
    fun onBoard()
    /** Opens Issues filtered to the project. */
    fun onIssues()
    fun onOpenIssue(issueId: String)
    /** Starts the project's first issue. */
    fun onWriteFirst()
}

/**
 * One project's overview: its numbers, how work flows, where the open work sits, who carries it and
 * what changed last.
 */
@Composable
fun ProjectScreen(model: ProjectModel, actions: ProjectActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        primary = {
            if (model.hasIssues) {
                PMStack(gap = PMSpaceStep.S5) {
                    PMDashboardPanel(title = model.flowTitle) {
                        PMBarChart(
                            data = model.flowData,
                            series = model.flowSeries,
                            x = model.flowX,
                            label = model.flowTitle,
                            y = model.flowY,
                        )
                    }
                    if (model.hasShares) {
                        PMDashboardPanel(title = model.statusTitle) {
                            PMDonutChart(
                                segments = model.statusSegments,
                                label = model.statusTitle,
                                center = model.statusCenter,
                                size = PMControlSize.Sm,
                            )
                        }
                    }
                    if (model.hasLoad) {
                        PMDashboardPanel(title = model.loadTitle) {
                            PMBarChart(
                                data = model.loadData,
                                series = model.loadSeries,
                                x = model.loadX,
                                label = model.loadTitle,
                                y = model.loadY,
                                orientation = PMBarChartOrientation.Horizontal,
                            )
                        }
                    }
                }
            } else {
                PMEmptyState(
                    title = model.emptyTitle,
                    icon = PMIconRole.Document,
                    description = model.emptyBody,
                    action = {
                        PMButton(
                            label = model.emptyAction,
                            appearance = PMButtonAppearance.SolidAccent,
                            icon = PMIconRole.Add,
                            onClick = actions::onWriteFirst,
                        )
                    },
                )
            }
        },
        description = model.description,
        actions = {
            PMButton(
                label = model.boardLabel,
                appearance = PMButtonAppearance.OutlineNeutral,
                icon = PMIconRole.Table,
                onClick = actions::onBoard,
            )
            PMButton(
                label = model.issuesLabel,
                appearance = PMButtonAppearance.OutlineNeutral,
                icon = PMIconRole.ListBulleted,
                onClick = actions::onIssues,
            )
        },
        backLabel = model.backLabel,
        onBack = actions::onBack,
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        stats = model.stats,
        secondary = {
            PMDashboardPanel(title = model.recentTitle) {
                if (model.hasRecent) {
                    PMList(label = model.recentTitle) {
                        model.recent.forEach { row ->
                            key(row.id) {
                                PMListItem(
                                    title = row.title,
                                    description = row.detail,
                                    meta = row.id,
                                    onSelect = { actions.onOpenIssue(row.id) },
                                    trailing = {
                                        PMBadge(
                                            variant = row.statusVariant,
                                            tone = row.statusTone,
                                            children = row.status,
                                        )
                                    },
                                )
                            }
                        }
                    }
                } else {
                    PMText(tone = PMTextTone.Secondary) { Text(model.recentEmpty) }
                }
            }
            PMDashboardPanel(title = model.aboutTitle) { PMDescriptionList(items = model.about) }
        },
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ProjectInert : ProjectActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onBoard() {}
    override fun onIssues() {}
    override fun onOpenIssue(issueId: String) {}
    override fun onWriteFirst() {}
}
