// ListPage (`design/archetypes/list-page.md`): the records screen. The page
// header, the summary band, the filter row and the body panel, in that order,
// in a scroll container. The order is the archetype's, so a screen cannot
// assemble it another way.
//
// The body is a panel in Card's surface recipe, and the load status decides
// what is in it (`design/native/screen-contract.md`, "The four load states"):
// `ready` draws `children`, `loading` rows of Skeletons, `empty` the
// `emptyState` the page cannot be built without, and `failed` a danger Alert
// with the message, offering `onRetry` when it is set. The header, the summary
// and the filters render in every state, so the page's own numbers outlive a
// filter that matches nothing. The body crossfades at the surface's duration;
// nothing moves focus.
//
// `body` says what the body region is. `Panel`, the default, is that panel.
// `Bare` draws no surface and no inset, so the region is the page's content
// box and a Grid of Cards sits on the page background, as a list of cards
// does in the platform's own apps. Cards do not nest (`card.md`), and the
// panel is Card's surface. Every load state of a bare body is drawn on the
// page too: the Skeletons, the empty state and the failed Alert.
//
// The header draws the way back above the title with `backLabel` and `onBack`.
// With `onRefresh` the page's scroll container takes Material's pull to
// refresh, its indicator shown while `refreshing`, and TalkBack reaches it
// through an action on the page's title named `refreshLabel`
// (`design/archetypes/list-page.md`, "Refreshing"). A refresh never replaces
// the body, which is what the load status draws, and a loading page offers
// none.
//
// The page column, the panel, the failed Alert and the skeleton rows are what
// the page archetypes share (`PolymorphUIPages.kt`).

package dev.polymorph.ui

import androidx.compose.animation.Crossfade
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier

object PMListPage : PMListPageRendering {
    @Composable
    override fun Render(props: PMListPageProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val motion = theme.defaultMotion
        val status = props.loadStatus
        val refresh = pmPageRefresh(props.onRefresh, props.refreshing, props.refreshLabel, status)
        PMRefreshablePage(PMRecipe.listPageMeasure, "ListPage", status, refresh) {
            // The title carries TalkBack's action for the refresh.
            CompositionLocalProvider(LocalPMPageRefresh provides refresh) {
                PMPageHeader(
                    actions = props.actions,
                    backLabel = props.backLabel,
                    description = props.description,
                    onBack = props.onBack,
                    title = props.title,
                )
            }
            props.summary?.invoke()
            props.filters?.let { filters -> PMInline(gap = PMSpaceStep.S3, wrap = true) { filters() } }
            val bare = props.body == PMListPageBody.Bare
            // The room the panel gives the Skeletons and the Alert, which a bare body does not have.
            val inset = if (bare) space.s0 else space.s4
            val region = @Composable {
                Crossfade(status, animationSpec = motion.easing.standard.tween(motion.duration.surface), label = "body") { shown ->
                    when (shown) {
                        PMLoadStatus.Ready -> props.children()
                        PMLoadStatus.Loading -> Box(Modifier.padding(inset)) { PMPageSkeletonRows() }
                        PMLoadStatus.Empty -> PMEmptyState(
                            action = props.emptyState.action,
                            description = props.emptyState.description,
                            icon = props.emptyState.icon,
                            secondaryAction = props.emptyState.secondaryAction,
                            title = props.emptyState.title,
                        )
                        is PMLoadStatus.Failed -> Box(Modifier.padding(inset)) { PMPageFailure(shown.message, props.onRetry) }
                    }
                }
            }
            // No surface: a bare body's region is the page's content box.
            if (bare) Box(Modifier.fillMaxWidth()) { region() } else PMPagePanel { region() }
        }
    }
}

/**
 * ListPage's states: the four load states the screen contract names, the
 * summary band, the filtered-dry empty state with its secondary action, and a
 * page reached from another that refreshes. Each names what its body holds
 * (`contains`): the table, the Skeletons, the empty state or the Alert, and
 * the Cards of a bare body.
 */
object ListPageStates : PMStates {
    override val member = "ListPage"

    private const val title = "Tickets"
    private const val description = "Everything customers have asked, newest first."
    private const val create = "New ticket"
    private const val clear = "Clear filters"
    private const val atlas = "Billing migration"
    private const val beacon = "Status page"
    private const val failure = "The tickets could not be loaded. Check your connection."
    private const val back = "Back to projects"

    @Composable
    private fun Page(
        status: PMLoadStatus,
        summary: Boolean = false,
        filtered: Boolean = false,
        cards: Boolean = false,
        wayBack: Boolean = false,
        refresh: Boolean = false,
        refreshing: Boolean = false,
    ) {
        val empty = if (filtered) {
            PMEmptyStateProps(
                icon = PMIconRole.Search,
                secondaryAction = { PMButton(label = clear, appearance = PMButtonAppearance.GhostNeutral) },
                title = "No tickets match these filters",
            )
        } else {
            PMEmptyStateProps(title = "No tickets yet")
        }
        PMListPage(
            loadStatus = status,
            onRetry = {},
            actions = { PMButton(icon = PMIconRole.Add, label = create) },
            backLabel = if (wayBack) back else null,
            body = if (cards) PMListPageBody.Bare else null,
            description = description,
            emptyState = empty,
            filters = {
                PMBadge(children = "Open", variant = PMBadgeVariant.Outline)
                PMBadge(children = "High", variant = PMBadgeVariant.Outline)
            },
            onBack = if (wayBack) ({}) else null,
            onRefresh = if (refresh || refreshing) ({}) else null,
            refreshing = refreshing,
            summary = if (summary) ({ Summary() }) else null,
            title = title,
        ) {
            if (cards) Cards() else PMDataTable(
                columns = listOf(
                    PMDataTableColumn("subject", "Subject", { it.subject }),
                    PMDataTableColumn("status", "Status", { it.status }),
                ),
                data = DataTableStates.tickets,
                emptyState = PMEmptyStateProps(title = "No tickets yet"),
                getRowId = { it.id },
                label = title,
            )
        }
    }

    @Composable
    private fun Summary() {
        PMGrid(columns = PMGridColumns.Columns4, gap = PMSpaceStep.S6) {
            PMCard { PMStat(label = "Open", value = "128") }
            PMCard { PMStat(label = "Waiting", value = "36") }
        }
    }

    /** A collection of cards, the records of a bare body. */
    @Composable
    private fun Cards() {
        PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S6) {
            PMCard(title = "Atlas") { PMText { Text(atlas) } }
            PMCard(title = "Beacon") { PMText { Text(beacon) } }
        }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("ready", expect = mapOf("status" to "ready", "contains" to "DataTable")) { Page(PMLoadStatus.Ready) },
            PMStateEntry("loading", expect = mapOf("status" to "loading", "contains" to "Skeleton")) {
                Page(PMLoadStatus.Loading)
            },
            PMStateEntry("empty", expect = mapOf("status" to "empty", "contains" to "EmptyState")) {
                Page(PMLoadStatus.Empty)
            },
            PMStateEntry("failed", expect = mapOf("status" to "failed", "contains" to "Alert,Button")) {
                Page(PMLoadStatus.Failed(failure))
            },
            PMStateEntry("with a summary", expect = mapOf("status" to "ready", "contains" to "Stat,DataTable")) {
                Page(PMLoadStatus.Ready, summary = true)
            },
            PMStateEntry("empty with a summary", expect = mapOf("status" to "empty", "contains" to "Stat,EmptyState")) {
                Page(PMLoadStatus.Empty, summary = true)
            },
            PMStateEntry("filtered dry", expect = mapOf("status" to "empty", "contains" to "EmptyState")) {
                Page(PMLoadStatus.Empty, filtered = true)
            },
            PMStateEntry("a collection of cards", expect = mapOf("status" to "ready", "contains" to "Card")) {
                Page(PMLoadStatus.Ready, cards = true)
            },
            PMStateEntry("a collection of cards, empty", expect = mapOf("status" to "empty", "contains" to "EmptyState")) {
                Page(PMLoadStatus.Empty, cards = true)
            },
            // A page reached from another: the header draws the way back above the title, and
            // the page offers a refresh. Native draws no Refresh control: the scroll takes the pull.
            PMStateEntry(
                "a way back and a refresh — back above the title, Refresh after the actions",
                expect = mapOf(
                    "status" to "ready",
                    "refresh" to "ready",
                    "contains" to "Button[variant=ghost tone=neutral size=sm icon-only=],DataTable",
                ),
            ) { Page(PMLoadStatus.Ready, wayBack = true, refresh = true) },
            // A refresh is not the first load: the rows stay, and the indicator shows over them.
            PMStateEntry(
                "refreshing — the rows stay while the Refresh control is busy",
                expect = mapOf("status" to "ready", "refresh" to "running", "contains" to "DataTable"),
            ) { Page(PMLoadStatus.Ready, refreshing = true) },
        )
}
