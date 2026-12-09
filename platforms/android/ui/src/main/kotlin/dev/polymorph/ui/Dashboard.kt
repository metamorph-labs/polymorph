// Dashboard (`design/archetypes/dashboard.md`): the overview screen. The page
// header, the stat row, and the body's two weighted regions, in that order, in
// the page column at ListPage's thirteen of the largest space step
// (`PMRecipe.dashboardMeasure`), so the two overview archetypes match. It is
// not a widget canvas: the regions are named and fixed.
//
// The stat row takes data, not composables: each `PMStatProps` is a Stat in a
// Card, in equal tracks, all of them from 44rem and two below it, because a
// stat's figure steps down to fit a half-width card, with the page gutter
// between them rather than a space step. Where a half-width card is narrower
// than a stat's longest word at the reader's font scale, one to a row. The body is the primary region and
// the secondary one at 2 to 1 from a 44rem body, stacked below it with the
// secondary second (`PMPageRegions`); with no secondary the primary takes the
// width. Each region is a column of the app's panels at the page gutter.
//
// The load status (`design/native/screen-contract.md`): the header renders in
// every state. `loading` draws Skeleton stats, as many as the row holds (two,
// the spec's least, while the app passes an empty row), and a panel of
// Skeleton rows in the primary region; `failed` a danger Alert in place of the
// stats and the regions, with `onRetry` when it is set; `empty` is `ready`,
// because each panel's members carry their own empty states.
//
// The header draws the way back above the title with `backLabel` and `onBack`.
// With `onRefresh` the page's scroll container takes the pull to refresh, as
// ListPage's does (`design/archetypes/list-page.md`, "Refreshing"), with
// TalkBack's action on the title: the stats and the panels stay while
// `refreshing`, and a loading page offers none.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.toUpperCase
import androidx.compose.ui.unit.dp

object PMDashboard : PMDashboardRendering {
    /** The stat row's least count, the spec's, drawn while loading an empty row. */
    private const val LEAST_STATS = 2

    @Composable
    override fun Render(props: PMDashboardProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val status = props.loadStatus
        val stats = props.stats ?: emptyList()
        val refresh = pmPageRefresh(props.onRefresh, props.refreshing, props.refreshLabel, status)
        PMRefreshablePage(PMRecipe.dashboardMeasure, "Dashboard", status, refresh) {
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
            when (status) {
                PMLoadStatus.Ready, PMLoadStatus.Empty -> {
                    if (stats.isNotEmpty()) {
                        PMGridLayout(
                            ceiling = stats.size,
                            gap = space.s6,
                            align = PMCrossAlign.Stretch,
                            floor = 2,
                            least = leastTrack(stats),
                        ) {
                            for (stat in stats) PMCard { PMStat.Render(stat) }
                        }
                    }
                    Regions(props.primary, props.secondary)
                }
                PMLoadStatus.Loading -> {
                    val count = maxOf(stats.size, LEAST_STATS)
                    PMGridLayout(ceiling = count, gap = space.s6, align = PMCrossAlign.Stretch, floor = 2) {
                        repeat(count) {
                            PMCard {
                                Column(verticalArrangement = Arrangement.spacedBy(space.s2)) {
                                    PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.Width8)
                                    PMSkeleton(textStep = PMSkeletonTextStep.TextStep2xl, width = PMSkeletonWidth.Width9)
                                }
                            }
                        }
                    }
                    PMPagePanel { Box(Modifier.padding(space.s4)) { PMPageSkeletonRows() } }
                }
                is PMLoadStatus.Failed -> PMPageFailure(status.message, props.onRetry)
            }
        }
    }

    /**
     * The narrowest card a stat's words fit, in pixels: its label's longest word in the
     * overline and its description's in `text.xs`, at the reader's font scale, inside the
     * card's inset. Two stats to a row hold only while each card is that wide, so at a large
     * font scale the row drops to one column rather than break a word inside itself.
     */
    @Composable
    private fun leastTrack(stats: List<PMStatProps>): Int {
        val theme = PM.theme
        val measurer = rememberTextMeasurer()
        val style = theme.text.xs.textStyle
        val inset = with(LocalDensity.current) { theme.defaultDensity.inset.surface.dp.roundToPx() }
        val locale = LocaleList.current
        val words = stats.flatMap { stat ->
            stat.label.toUpperCase(locale).split(' ') + (stat.description?.split(' ') ?: emptyList())
        }
        val widest = words.filter { it.isNotEmpty() }.maxOfOrNull { measurer.measure(it, style, maxLines = 1).size.width } ?: 0
        return widest + inset * 2
    }

    /** A named region: a Card whose `title` is the panel's, drawn in the section-heading recipe as a level-2 heading. */
    @Composable
    override fun RenderPanel(props: PMDashboardPanelProps) {
        PMCard(title = props.title) { props.children() }
    }

    /** The primary region and the secondary one at 2 to 1, or the primary alone. */
    @Composable
    private fun Regions(primary: PMContent, secondary: PMContent?) {
        val space = PM.theme.defaultDensity.spacing
        val column: @Composable (PMContent) -> Unit = { content ->
            Column(verticalArrangement = Arrangement.spacedBy(space.s6)) { content() }
        }
        if (secondary == null) {
            column(primary)
        } else {
            PMPageRegions(gap = space.s6, main = { column(primary) }, side = { column(secondary) }, weights = PRIMARY to SECONDARY)
        }
    }

    /** The body's weights, the recipe's `2fr 1fr`. */
    private const val PRIMARY = 2f
    private const val SECONDARY = 1f
}

/**
 * Dashboard's states: the four load states over three stats, a primary table
 * panel and a secondary panel, the spec's entries with four stats and with no
 * secondary, and one project's overview reached from another page, which
 * refreshes. Each names what its body holds (`contains`).
 */
object DashboardStates : PMStates {
    override val member = "Dashboard"

    private const val title = "Support"
    private const val description = "How the queue is doing this week."
    private const val failure = "The dashboard could not be loaded."
    private const val project = "Atlas"
    private const val overview = "Overview"
    private const val back = "Back to projects"

    private val three = listOf(
        PMStatProps(label = "Open", value = "128"),
        PMStatProps(label = "Waiting", value = "36"),
        PMStatProps(label = "Solved today", value = "54"),
    )
    private val four = three + PMStatProps(label = "First reply", value = "2h 10m")

    @Composable
    private fun Primary() {
        PMCard {
            PMDataTable(
                columns = listOf(
                    PMDataTableColumn("subject", "Subject", { it.subject }),
                    PMDataTableColumn("status", "Status", { it.status }),
                ),
                data = DataTableStates.tickets,
                emptyState = PMEmptyStateProps(title = "No tickets yet"),
                getRowId = { it.id },
                label = "Tickets",
            )
        }
    }

    @Composable
    private fun Secondary() {
        PMCard { PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(PMSamples.note) } }
    }

    @Composable
    private fun Page(
        status: PMLoadStatus,
        stats: List<PMStatProps> = three,
        secondary: Boolean = true,
        heading: String = title,
        wayBack: Boolean = false,
        refresh: Boolean = false,
        refreshing: Boolean = false,
    ) {
        PMDashboard(
            loadStatus = status,
            onRetry = {},
            backLabel = if (wayBack) back else null,
            description = description,
            onBack = if (wayBack) ({}) else null,
            onRefresh = if (refresh || refreshing) ({}) else null,
            primary = { Primary() },
            refreshing = refreshing,
            secondary = if (secondary) ({ Secondary() }) else null,
            stats = stats,
            title = heading,
        )
    }

    /** The wide entry's height, in multiples of `space.10`: the page scrolls, so its frame is bounded. */
    private const val TABLET = 12

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("ready — three stats and two regions", expect = mapOf("status" to "ready", "contains" to "Stat,DataTable,Text")) {
                Page(PMLoadStatus.Ready)
            },
            PMStateEntry("loading", expect = mapOf("status" to "loading", "contains" to "Skeleton")) { Page(PMLoadStatus.Loading) },
            PMStateEntry("empty — as ready", expect = mapOf("status" to "empty", "contains" to "Stat")) { Page(PMLoadStatus.Empty) },
            PMStateEntry("failed", expect = mapOf("status" to "failed", "contains" to "Alert")) { Page(PMLoadStatus.Failed(failure)) },
            PMStateEntry("four stats", expect = mapOf("status" to "ready", "contains" to "Stat")) { Page(PMLoadStatus.Ready, stats = four) },
            PMStateEntry("no secondary", expect = mapOf("status" to "ready", "contains" to "DataTable")) {
                Page(PMLoadStatus.Ready, secondary = false)
            },
            PMStateEntry("wide — the regions side by side", expect = mapOf("status" to "ready")) {
                PMFixtureWidth(PMGeometry.compactWidth * 2) {
                    Box(Modifier.fillMaxWidth().height(PM.theme.defaultDensity.spacing.s10 * TABLET)) { Page(PMLoadStatus.Ready, stats = four) }
                }
            },
            // One project's overview, reached from the list of projects. Native draws no Refresh
            // control: the scroll takes the pull.
            PMStateEntry(
                "a way back and a refresh — back above the title, Refresh after the actions",
                expect = mapOf(
                    "status" to "ready",
                    "refresh" to "ready",
                    "contains" to "Button[variant=ghost tone=neutral size=sm icon-only=],Stat,DataTable",
                ),
            ) { Page(PMLoadStatus.Ready, secondary = false, heading = project, wayBack = true, refresh = true) },
            // A refresh is not the first load: the numbers and the panels stay.
            PMStateEntry(
                "refreshing — the numbers stay while the Refresh control is busy",
                expect = mapOf("status" to "ready", "refresh" to "running", "contains" to "Stat,DataTable"),
            ) { Page(PMLoadStatus.Ready, secondary = false, heading = overview, refreshing = true) },
        )
}
