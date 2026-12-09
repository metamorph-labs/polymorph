// Emitted from a screen spec (`polymorph-screen/1`): `HomeScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `HomeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class HomeModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val refreshing: Boolean,
    val newPageLabel: String,
    /** Pages, changes this week, open threads and pages to check. */
    val stats: List<PMStatProps>,
    /** Whether the account is new and has not hidden the suggestions. */
    val showWelcome: Boolean,
    val welcomeTitle: String,
    val welcomeBody: String,
    val welcome: List<PageRow>,
    val welcomeHide: String,
    val changedTitle: String,
    /** The pages that changed last, each with who changed it and how. */
    val changed: List<PageRow>,
    val hasChanged: Boolean,
    /** What the panel says when nothing changed. */
    val changedEmpty: String,
    val allChangesLabel: String,
    val hasDrafts: Boolean,
    val draftsTitle: String,
    /** Each row's id is the draft's key. */
    val drafts: List<PageRow>,
    val followingTitle: String,
    val hasFollowing: Boolean,
    val following: List<PageRow>,
    val followingEmptyTitle: String,
    val followingEmptyBody: String,
    val followingEmptyAction: String,
    val starredTitle: String,
    val hasStarred: Boolean,
    val starred: List<PageRow>,
    val starredEmptyTitle: String,
    val starredEmptyBody: String,
    val spacesTitle: String,
    val spaces: List<SpaceRow>,
) {
    /**
     * The app extends it with values of its own: `HomeModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `HomeScreen`, one function per action. */
interface HomeActions {
    fun onRetry()
    /** Reads the wiki again, from a pull or TalkBack's action. */
    fun onRefresh()
    fun onNewPage()
    fun onHideWelcome()
    fun onAllChanges()
    fun onOpenDraft(key: String)
    fun onBrowseHandbook()
    fun onOpenSpace(spaceId: String)
    fun onOpenPage(pageId: String)
}

/**
 * Home: the wiki's numbers, what changed lately, the person's drafts, what they follow and star,
 * and the spaces.
 */
@Composable
fun HomeScreen(model: HomeModel, actions: HomeActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        primary = {
            if (model.showWelcome) {
                PMDashboardPanel(title = model.welcomeTitle) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMText(tone = PMTextTone.Secondary) { Text(model.welcomeBody) }
                        PMList(label = model.welcomeTitle) {
                            model.welcome.forEach { row ->
                                key(row.id) {
                                    PMListItem(
                                        title = row.title,
                                        description = row.detail,
                                        onSelect = { actions.onOpenPage(row.id) },
                                    )
                                }
                            }
                        }
                        PMButton(
                            label = model.welcomeHide,
                            appearance = PMButtonAppearance.GhostNeutral,
                            onClick = actions::onHideWelcome,
                        )
                    }
                }
            }
            PMDashboardPanel(title = model.changedTitle) {
                PMStack(gap = PMSpaceStep.S3) {
                    if (model.hasChanged) {
                        PMList(label = model.changedTitle) {
                            model.changed.forEach { row ->
                                key(row.id) {
                                    PMListItem(
                                        title = row.title,
                                        description = row.detail,
                                        meta = row.meta,
                                        onSelect = { actions.onOpenPage(row.id) },
                                    )
                                }
                            }
                        }
                    } else {
                        PMText(tone = PMTextTone.Secondary) { Text(model.changedEmpty) }
                    }
                    PMButton(
                        label = model.allChangesLabel,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onAllChanges,
                    )
                }
            }
            if (model.hasDrafts) {
                PMDashboardPanel(title = model.draftsTitle) {
                    PMList(label = model.draftsTitle) {
                        model.drafts.forEach { row ->
                            key(row.id) {
                                PMListItem(
                                    title = row.title,
                                    description = row.detail,
                                    onSelect = { actions.onOpenDraft(row.id) },
                                )
                            }
                        }
                    }
                }
            }
        },
        description = model.description,
        actions = {
            PMButton(
                label = model.newPageLabel,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onNewPage,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
        stats = model.stats,
        secondary = {
            PMDashboardPanel(title = model.followingTitle) {
                if (model.hasFollowing) {
                    PMList(label = model.followingTitle) {
                        model.following.forEach { row ->
                            key(row.id) {
                                PMListItem(
                                    title = row.title,
                                    description = row.detail,
                                    onSelect = { actions.onOpenPage(row.id) },
                                )
                            }
                        }
                    }
                } else {
                    PMEmptyState(
                        title = model.followingEmptyTitle,
                        icon = PMIconRole.Watch,
                        headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3,
                        description = model.followingEmptyBody,
                        action = {
                            PMButton(
                                label = model.followingEmptyAction,
                                appearance = PMButtonAppearance.SoftAccent,
                                onClick = actions::onBrowseHandbook,
                            )
                        },
                    )
                }
            }
            PMDashboardPanel(title = model.starredTitle) {
                if (model.hasStarred) {
                    PMList(label = model.starredTitle) {
                        model.starred.forEach { row ->
                            key(row.id) {
                                PMListItem(
                                    title = row.title,
                                    description = row.detail,
                                    onSelect = { actions.onOpenPage(row.id) },
                                )
                            }
                        }
                    }
                } else {
                    PMEmptyState(
                        title = model.starredEmptyTitle,
                        icon = PMIconRole.Favorite,
                        headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3,
                        description = model.starredEmptyBody,
                    )
                }
            }
            PMDashboardPanel(title = model.spacesTitle) {
                PMList(label = model.spacesTitle) {
                    model.spaces.forEach { space ->
                        key(space.id) {
                            PMListItem(
                                title = space.name,
                                description = space.detail,
                                onSelect = { actions.onOpenSpace(space.id) },
                                leading = { PMIcon(name = space.icon) },
                            )
                        }
                    }
                }
            }
        },
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object HomeInert : HomeActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNewPage() {}
    override fun onHideWelcome() {}
    override fun onAllChanges() {}
    override fun onOpenDraft(key: String) {}
    override fun onBrowseHandbook() {}
    override fun onOpenSpace(spaceId: String) {}
    override fun onOpenPage(pageId: String) {}
}
