// Grid (`design/components/grid.md`): equal tracks for card fields, stat rows
// and form pairs. `columns` is a ceiling, not a guarantee: the width the Grid is
// offered decides how many it draws (all of them from 44rem, half rounded up
// from 28rem, one below), never the device, because a Grid in a sheet and a
// Grid on a page differ in width at the same moment. A custom layout
// (`PMGridLayout`) reads the offered width directly, which the web's container
// query approximates with twelve tracks and spans. Children fill tracks in
// order; every cell is as wide as its track, so content never overflows it.
//
// `minColumns` is the floor (`grid.md`, "The floor"): below 44rem the Grid
// draws at least that many columns, never more than `columns`, so a grid of
// thumbnails stays two or three across on a phone and its cells grow narrower
// to fit. It is the author's count of tiles, so it holds at every font scale.
// The root carries `min-columns`, the floor in use, when it is two or more.
// Every cell keeps its track in every band: a lone last cell is not widened.
//
// A Bespoke zone among the children is one cell, as on the web: the Grid tells
// what it holds that it is its cells (`LocalPMGridCell`), and the zone draws
// its several views one under another in that cell rather than over one
// another.
//
// `patch` is the instance patch, as on Stack.

package dev.polymorph.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Modifier

object PMGrid : PMGridRendering {
    @Composable
    override fun Render(props: PMGridProps) {
        val space = PM.theme.defaultDensity.spacing
        val columns = props.columns ?: PMGridColumns.Columns2
        val align = props.align ?: PMGridAlign.Stretch
        val spacing = PMSpacing(props.gap, props.p, props.px, props.py, props.patch)
        // The floor in use: a floor above the ceiling is the ceiling.
        val floor = minOf(props.minColumns?.value ?: 1, columns.value)
        val attributes = spacing.attributes + buildMap {
            put("align", align.value)
            put("as", (props.`as` ?: PMGridAs.Div).value)
            put("columns", columns.value.toString())
            if (floor > 1) put("min-columns", floor.toString())
        }

        PMGridLayout(
            ceiling = columns.value,
            floor = floor,
            gap = space[spacing.gap ?: PMSpaceStep.S0],
            align = when (align) {
                PMGridAlign.Stretch -> PMCrossAlign.Stretch
                PMGridAlign.Start -> PMCrossAlign.Start
                PMGridAlign.Center -> PMCrossAlign.Center
                PMGridAlign.End -> PMCrossAlign.End
            },
            modifier = Modifier
                .pmMember("Grid", attributes)
                .padding(horizontal = space[spacing.horizontal], vertical = space[spacing.vertical]),
        ) {
            CompositionLocalProvider(LocalPMGridCell provides true) { props.children?.invoke() }
        }
    }
}

/**
 * Whether what is composed is a Grid's cell: true for what a Grid holds. A
 * Bespoke zone reads it and draws its views as one column in the cell, as the
 * web's zone is a block box in a Grid (`grid.md`), and gives its own contents
 * false. Compose cannot reset it at every member, as SwiftUI's `pmMember` does,
 * so a zone inside another member in a Grid's cell reads it too, and draws its
 * views in one column there as well.
 */
internal val LocalPMGridCell = compositionLocalOf { false }

/**
 * Grid's states, from the spec's States table. The harness's canvas is
 * narrower than 28rem, where a Grid draws one column; each entry lays its Grid
 * out at the width that admits its ceiling and scales it to fit, so the ladder
 * shows. The entries with a floor are drawn at the canvas's own width, a
 * phone's, where the floor decides the count.
 */
object GridStates : PMStates {
    override val member = "Grid"

    @Composable
    private fun Cards(count: Int) {
        for (sample in PMSamples.statuses.take(count)) PMCard { PMBadge(children = sample) }
    }

    /** `count` square thumbnails, the tiles a floor is for. */
    @Composable
    private fun Thumbnails(count: Int) {
        PMFixturePictures {
            for (index in 1..count) {
                PMImage(alt = "Photograph $index", aspectRatio = 1.0, fit = PMImageFit.Cover, src = "https://example.com/photo-$index.png")
            }
        }
    }

    @Composable
    private fun Numbers() {
        for (number in 1..TWELVE) PMBadge(children = number.toString(), variant = PMBadgeVariant.Outline)
    }

    private const val TWELVE = 12

    override val entries: List<PMStateEntry>
        get() = listOf(PMGridColumns.Columns2, PMGridColumns.Columns3, PMGridColumns.Columns4).map { count ->
            PMStateEntry("${count.value} columns", expect = mapOf("columns" to count.value.toString())) {
                PMFixtureWidth(gridWideWidth) { PMGrid(columns = count, gap = PMSpaceStep.S3) { Cards(6) } }
            }
        } + listOf(
            PMStateEntry("gapped", expect = mapOf("gap" to "5", "columns" to "3")) {
                PMFixtureWidth(gridWideWidth) {
                    PMGrid(columns = PMGridColumns.Columns3, gap = PMSpaceStep.S5) { Cards(6) }
                }
            },
            PMStateEntry("patched", expect = mapOf("gap" to "2", "patched" to "true")) {
                PMFixtureWidth(gridWideWidth) {
                    PMGrid(
                        columns = PMGridColumns.Columns3,
                        gap = PMSpaceStep.S5,
                        patch = PMLayoutPatch(gap = PMSpaceStep.S2),
                    ) { Cards(6) }
                }
            },
            PMStateEntry("twelve columns", expect = mapOf("columns" to "12")) {
                PMFixtureWidth(gridWideWidth) {
                    PMGrid(columns = PMGridColumns.Columns12, gap = PMSpaceStep.S1) { Numbers() }
                }
            },
            PMStateEntry(
                "a floor of two — two across on a phone, the fifth cell in its track",
                expect = mapOf("columns" to "4", "min-columns" to "2"),
            ) {
                PMGrid(columns = PMGridColumns.Columns4, gap = PMSpaceStep.S2, minColumns = PMGridMinColumns.MinColumns2) { Thumbnails(5) }
            },
            PMStateEntry(
                "a floor of three — three across on a phone",
                expect = mapOf("columns" to "6", "min-columns" to "3"),
            ) {
                PMGrid(columns = PMGridColumns.Columns6, gap = PMSpaceStep.S2, minColumns = PMGridMinColumns.MinColumns3) { Thumbnails(6) }
            },
        )
}
