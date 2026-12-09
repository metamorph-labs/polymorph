// Emitted from a screen spec (`polymorph-screen/1`): `MyWorkScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent

/** What `MyWorkScreen` shows. `loadStatus` says which of the four load states it is in. */
data class MyWorkModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    val newIssueLabel: String,
    /** Assigned, due this week, in review and done this cycle. */
    val stats: List<PMStatProps>,
    val mineTitle: String,
    /** The first of the person's open issues, most pressing first. */
    val mine: List<IssueRow>,
    val hasMine: Boolean,
    val mineEmptyTitle: String,
    val mineEmptyBody: String,
    val mineEmptyAction: String,
    /** Says how many more open issues Issues holds. */
    val seeAllLabel: String,
    val cycleTitle: String,
    val hasCycle: Boolean,
    val cycleName: String,
    val cycleProgress: Double,
    val cycleProgressLabel: String,
    val cycleSummary: String,
    val noCycle: String,
    val cycleLink: String,
    val activityTitle: String,
    /** Each event's href is its issue's key. */
    val activity: List<PMTimelineEvent>,
    val hasActivity: Boolean,
    val activityEmpty: String,
) {
    /**
     * The app extends it with values of its own: `MyWorkModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `MyWorkScreen`, one function per action. */
interface MyWorkActions {
    fun onRetry()
    /** Reads the workspace again, from a pull or TalkBack's action. */
    fun onRefresh()
    fun onNewIssue()
    fun onBrowseBacklog()
    /** Opens Issues filtered to the person's open issues. */
    fun onSeeAll()
    fun onOpenIssue(issueId: String)
    fun onOpenCycle()
    fun onOpenActivity(href: String)
}

/**
 * Home: the person's numbers, their open issues most pressing first, the cycle, and what changed on
 * their issues.
 */
@Composable
fun MyWorkScreen(model: MyWorkModel, actions: MyWorkActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        primary = {
            PMDashboardPanel(title = model.mineTitle) {
                if (model.hasMine) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMList(label = model.mineTitle) {
                            model.mine.forEach { row ->
                                key(row.id) {
                                    PMListItem(
                                        title = row.title,
                                        description = row.detail,
                                        meta = row.id,
                                        onSelect = { actions.onOpenIssue(row.id) },
                                        trailing = {
                                            PMBadge(
                                                variant = row.priorityVariant,
                                                tone = row.priorityTone,
                                                children = row.priority,
                                            )
                                        },
                                    )
                                }
                            }
                        }
                        PMButton(
                            label = model.seeAllLabel,
                            appearance = PMButtonAppearance.OutlineNeutral,
                            onClick = actions::onSeeAll,
                        )
                    }
                } else {
                    PMEmptyState(
                        title = model.mineEmptyTitle,
                        icon = PMIconRole.Success,
                        headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3,
                        description = model.mineEmptyBody,
                        action = {
                            PMButton(
                                label = model.mineEmptyAction,
                                appearance = PMButtonAppearance.OutlineNeutral,
                                onClick = actions::onBrowseBacklog,
                            )
                        },
                    )
                }
            }
        },
        description = model.description,
        actions = {
            PMButton(
                label = model.newIssueLabel,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onNewIssue,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        stats = model.stats,
        secondary = {
            PMDashboardPanel(title = model.cycleTitle) {
                if (model.hasCycle) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMHeading(level = PMHeadingLevel.Level3, children = model.cycleName)
                        PMProgress(value = model.cycleProgress, label = model.cycleProgressLabel)
                        PMText(tone = PMTextTone.Secondary) { Text(model.cycleSummary) }
                        PMButton(
                            label = model.cycleLink,
                            appearance = PMButtonAppearance.OutlineNeutral,
                            onClick = actions::onOpenCycle,
                        )
                    }
                } else {
                    PMText(tone = PMTextTone.Secondary) { Text(model.noCycle) }
                }
            }
            PMDashboardPanel(title = model.activityTitle) {
                if (model.hasActivity) {
                    PMTimeline(
                        events = model.activity,
                        label = model.activityTitle,
                        onNavigate = actions::onOpenActivity,
                    )
                } else {
                    PMText(tone = PMTextTone.Secondary) { Text(model.activityEmpty) }
                }
            }
        },
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object MyWorkInert : MyWorkActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNewIssue() {}
    override fun onBrowseBacklog() {}
    override fun onSeeAll() {}
    override fun onOpenIssue(issueId: String) {}
    override fun onOpenCycle() {}
    override fun onOpenActivity(href: String) {}
}
