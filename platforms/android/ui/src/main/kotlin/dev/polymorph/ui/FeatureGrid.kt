// FeatureGrid (`design/components/feature-grid.md`): a grid of short points
// that says what a product offers, under a public page's Hero. Each point is
// an icon, a title and a sentence or two; a title with an `href` opens a page
// about the point.
//
// The columns are Grid's ladder on the grid's own width (`gridColumns`):
// `columns` across from 44rem, half of them rounded up from 28rem, one below,
// so a grid on a phone draws one column and on a tablet its count. A feature
// alone on the last row keeps its track. Each feature is two rows of the grid,
// the mark and then the title over its description, so the titles of one row
// start on one line when a feature in it has no mark; a row in which no
// feature has a mark has no mark row. The tracks are `space.6` apart and the
// rows `space.7`; narrower than 30rem, `space.5` and `space.6`.
//
// The mark is the icon at `lg` on a `space.8` tile of the accent's subtle
// fill, `radius.md`, `space.4` above the title, and says nothing to TalkBack:
// the title says what the point is. The title is `text.lg` in `text.primary`
// and a heading, so TalkBack's headings navigation moves through the
// features; Android's headings have no level, so `headingLevel` changes
// nothing here. The description is `text.md` in `text.secondary`, `space.2`
// under it. A linked title is Link's text run (`PMTextLink`) in the accent's
// text colour at the title's step, underlined under the pointer, while pressed
// and while focused, opened through `LocalUriHandler` or handed to
// `onNavigate` (`link.md` §Routing). Its hit area is the hit target tall and
// reaches past the title's edges without taking room, so a linked title sits
// as close to its description as a read one. An empty grid draws nothing: a section
// with no points is the page's to leave out. Nothing moves.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import kotlin.math.max

object PMFeatureGrid : PMFeatureGridRendering {
    @Composable
    override fun Render(props: PMFeatureGridProps) {
        if (props.features.isEmpty()) return
        val space = PM.theme.defaultDensity.spacing
        val columns = props.columns ?: PMFeatureGridColumns.Columns3
        val uri = LocalUriHandler.current
        val route = props.onNavigate
        val open = { href: String -> if (route != null) route(href) else uri.pmOpen(href) }

        FeatureGridLayout(
            ceiling = columns.value,
            gap = space.s6,
            rowGap = space.s7,
            narrowGap = space.s5,
            narrowRowGap = space.s6,
            modifier = Modifier.pmMember("FeatureGrid", mapOf("columns" to columns.value.toString())),
        ) {
            for (feature in props.features) {
                key(feature.id) {
                    Mark(feature.icon)
                    Copy(feature, open)
                }
            }
        }
    }

    /** The mark: the icon on the accent's subtle tile, with the room under it. No icon takes no room. */
    @Composable
    private fun Mark(icon: PMIconRole?) {
        if (icon == null) {
            Box(Modifier)
            return
        }
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        Box(Modifier.padding(bottom = space.s4).semantics { hideFromAccessibility() }) {
            Box(
                Modifier
                    .size(space.s8)
                    .background(theme.colors.accentSubtle.color, theme.rounded(theme.radius.md)),
                contentAlignment = Alignment.Center,
            ) {
                PMIconView(icon, PMControlSize.Lg, tint = theme.colors.accentText.color)
            }
        }
    }

    /** The title over its description. */
    @Composable
    private fun Copy(feature: PMFeatureGridItem, open: (String) -> Unit) {
        val theme = PM.theme
        val colors = theme.colors
        val href = feature.href
        Column(Modifier.fillMaxWidth()) {
            if (href != null) {
                // The title is a heading and the link inside it, one node for TalkBack.
                val part = Modifier.semantics { heading() }.pmMember("FeatureGrid", mapOf("part" to "link"))
                // The hit area reaches over the description's first pixels. Drawn above it, the
                // link takes a touch there and publishes its whole area to accessibility.
                Box(Modifier.zIndex(1f).hitAreaWithoutRoom(theme.text.lg.lineBox.dp)) {
                    PMTextLink(
                        text = feature.title,
                        step = theme.text.lg,
                        color = colors.accentText,
                        activeColor = colors.accentText,
                        underlined = false,
                        onClick = { open(href) },
                        modifier = part,
                    )
                }
            } else {
                Text(
                    feature.title,
                    style = theme.text.lg.textStyle,
                    color = colors.textPrimary.color,
                    modifier = Modifier.semantics { heading() },
                )
            }
            Text(
                feature.description,
                style = theme.text.md.textStyle,
                color = colors.textSecondary.color,
                modifier = Modifier.padding(top = theme.defaultDensity.spacing.s2),
            )
        }
    }
}

/**
 * A linked title's hit area, the hit target tall, without the room it takes:
 * the link reserves the hit target around a line of the title's step, and the
 * title is laid out as tall as its words, with the area reaching past its top
 * and bottom edges, so a linked title sits as close to its mark and its
 * description as a read one. A title of more lines is taller than the hit
 * target and keeps its height.
 */
@Composable
private fun Modifier.hitAreaWithoutRoom(line: Dp): Modifier {
    val target = PM.theme.defaultDensity.hitTarget.dp
    return layout { measurable, constraints ->
        val placeable = measurable.measure(constraints.copy(minHeight = 0))
        val reach = if (placeable.height <= target.roundToPx()) max(0, (placeable.height - line.roundToPx()) / 2) else 0
        layout(placeable.width, placeable.height - reach - reach) { placeable.placeRelative(0, -reach) }
    }
}

/**
 * The features in rows of the columns the width admits, each feature two
 * children in order, its mark and its copy. A row's marks share one row, as
 * tall as its tallest mark, so the titles of a row start on one line, and a
 * row without marks has none.
 */
@Composable
private fun FeatureGridLayout(
    ceiling: Int,
    gap: Dp,
    rowGap: Dp,
    narrowGap: Dp,
    narrowRowGap: Dp,
    modifier: Modifier,
    content: @Composable () -> Unit,
) {
    Layout(content, modifier) { measurables, constraints ->
        val width = constraints.maxWidth
        val bounded = constraints.hasBoundedWidth
        val narrow = !bounded || width < PMRecipe.featureGridNarrowBelow.roundToPx()
        val between = (if (narrow) narrowGap else gap).roundToPx()
        val betweenRows = (if (narrow) narrowRowGap else rowGap).roundToPx()
        val count = if (bounded) gridColumns(ceiling, width.toDp()) else 1
        val track = if (bounded) {
            max(0, (width - between * (count - 1)) / count)
        } else {
            measurables.maxOfOrNull { it.maxIntrinsicWidth(constraints.maxHeight) } ?: 0
        }
        val cell = Constraints(minWidth = track, maxWidth = track)
        val placeables = measurables.map { it.measure(cell) }
        val features = placeables.chunked(2)
        val rows = features.chunked(count)
        val marks = rows.map { row -> row.maxOf { it[0].height } }
        val copies = rows.map { row -> row.maxOf { it[1].height } }
        val height = marks.sum() + copies.sum() + betweenRows * max(0, rows.size - 1)
        layout(if (bounded) width else track, height.coerceIn(constraints.minHeight, constraints.maxHeight)) {
            var y = 0
            rows.forEachIndexed { index, row ->
                row.forEachIndexed { column, feature ->
                    val x = column * (track + between)
                    feature[0].placeRelative(x, y)
                    feature[1].placeRelative(x, y + marks[index])
                }
                y += marks[index] + copies[index] + betweenRows
            }
        }
    }
}

/**
 * FeatureGrid's states, from the spec's States table. The harness's canvas is
 * narrower than 28rem, where a grid draws one column, so the entries that show
 * a count across lay the grid out at a tablet's width, scaled to fit. An empty
 * grid draws nothing, so it has no entry: the harness holds every entry to
 * drawing.
 */
object FeatureGridStates : PMStates {
    override val member = "FeatureGrid"

    private val features = listOf(
        PMFeatureGridItem(
            id = "accessible",
            title = "Accessible",
            description = "Every component works from the keyboard and a screen reader.",
            icon = PMIconRole.Visible,
        ),
        PMFeatureGridItem(
            id = "languages",
            title = "Any language",
            description = "Every word can be replaced, and layouts flip for right-to-left languages.",
            icon = PMIconRole.Comment,
        ),
        PMFeatureGridItem(
            id = "responsive",
            title = "Responsive",
            description = "Components fit the space they are given, from a phone to a wide screen.",
            icon = PMIconRole.Device,
        ),
        PMFeatureGridItem(
            id = "themes",
            title = "Light and dark",
            description = "Every look comes in light and dark, and can follow the device.",
            icon = PMIconRole.ModeDark,
        ),
        PMFeatureGridItem(
            id = "no-build",
            title = "No build needed",
            description = "A plain HTML page can use the components from a script tag.",
            icon = PMIconRole.Code,
        ),
        PMFeatureGridItem(
            id = "bundles",
            title = "Small bundles",
            description = "What a product ships is measured against budgets.",
            icon = PMIconRole.Download,
        ),
    )

    /** The same features with no icons. */
    private val plain get() = features.map { it.copy(icon = null) }

    /** The first three features, the first and the last with a page of their own. */
    private val linked get() = features.take(3).mapIndexed { at, feature -> if (at == 1) feature else feature.copy(href = "#${feature.id}") }

    /** A long title, an unbroken word and a long description beside short ones, and one mark missing. */
    private val long = listOf(
        PMFeatureGridItem(
            id = "long",
            title = "Internationalisation, localisation and right-to-left layouts in every component",
            description = "Every word a component shows can be replaced with yours, every number and date is " +
                "written in the reader’s own convention, and every layout flips for Arabic, Hebrew and " +
                "Persian without a line of code from you.",
            icon = PMIconRole.Comment,
        ),
        PMFeatureGridItem(
            id = "unbroken",
            title = "Supercalifragilisticexpialidociously",
            description = "A word longer than its column breaks rather than widening it.",
        ),
        PMFeatureGridItem(id = "short", title = "Typed", description = "A wrong value shows as you write it.", icon = PMIconRole.CodeBlock),
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("three across — six features with marks", expect = mapOf("columns" to "3")) {
                PMFixtureWidth(gridWideWidth) { PMFeatureGrid(features = features) }
            },
            PMStateEntry("two across", expect = mapOf("columns" to "2")) {
                PMFixtureWidth(gridWideWidth) { PMFeatureGrid(features = features.take(4), columns = PMFeatureGridColumns.Columns2) }
            },
            PMStateEntry("four across", expect = mapOf("columns" to "4")) {
                PMFixtureWidth(gridWideWidth) { PMFeatureGrid(features = features, columns = PMFeatureGridColumns.Columns4) }
            },
            PMStateEntry("no marks — no row is drawn for them", expect = mapOf("columns" to "3")) {
                PMFixtureWidth(gridWideWidth) { PMFeatureGrid(features = plain) }
            },
            PMStateEntry(
                "features that link — a read one between them",
                expect = mapOf("columns" to "3", "contains" to "FeatureGrid[part=link]"),
            ) {
                PMFeatureGrid(features = linked)
            },
            PMStateEntry("long copy and a missing mark", expect = mapOf("columns" to "3")) {
                PMFixtureWidth(gridWideWidth) { PMFeatureGrid(features = long) }
            },
            PMStateEntry("titles at level 3", expect = mapOf("columns" to "3")) {
                PMFeatureGrid(features = features.take(3), headingLevel = PMFeatureGridHeadingLevel.HeadingLevel3)
            },
        )
}
