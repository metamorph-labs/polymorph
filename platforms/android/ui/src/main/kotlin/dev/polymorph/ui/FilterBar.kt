// FilterBar (`design/components/filter-bar.md`): the filter row of a records
// screen, and the vocabulary's toolbar. In order: the search, the filter
// controls, the clear button while something is filtered, and the result count
// at the end of its line. The row wraps, `space.3` on both axes; narrower than
// the recipe's breakpoint (36rem) each cluster takes a line of its own, as wide
// as the bar, because a search field, a filter and a count side by side in a
// phone's width are too narrow to use. The bar's own width decides, not the
// window's.
//
// The clear button is Button `ghost/neutral/sm` with the `clear` glyph, and
// fades in at the control duration when filtering starts; it goes at once when
// filtering ends, as the web's unmounts. The count is `text.sm`, muted, and
// secondary while filtered, because it then reports the reader's change; it is
// a polite live region, read when it changes, and the page announces nothing
// itself. Every string is in `messages`; a key the app leaves out is the
// spec's English default (`PMStrings`).
//
// With `fold`, the filters sit behind one control, an outline Button with the
// `filter` glyph, which opens them in Popover: a modal bottom sheet on a phone,
// anchored on a tablet. `Narrow` folds while
// the bar is narrower than the same 36rem, measured from the bar's own width
// (before the first measure, from the window's, which the bar is never wider
// than); `Always` folds at every width. The search, the clear button and the
// count stay in the row; folded and narrow, the search takes its own line and
// the rest share the next. The panel's open state belongs to the folded
// arrangement, so a bar that widens past the line closes it. While a bar that
// folds is wide, each filter in its row is a compact field of one width
// (`PMRecipe.filterBarFilterWidth` × `space.10`), or the width it needs when it
// cannot be that narrow, at the top of its line, so the labels of fields of
// different heights share a line.

package dev.polymorph.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.fadeIn
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import kotlin.math.max

object PMFilterBar : PMFilterBarRendering {
    /** The layout id of the result count, which the bar puts at the end of its line. */
    private object Count

    /** The layout id of the search, which keeps a line of its own while the bar is folded and narrow. */
    private object Search

    /** The layout id of the clear button, which is not a filter. */
    private object Clear

    @Composable
    override fun Render(props: PMFilterBarProps) {
        val theme = PM.theme
        val motion = theme.defaultMotion
        val strings = PMSpecDefault.strings
        val given = props.messages
        val clear = given?.clear ?: strings.clearFilters
        val resultCount = given?.resultCount ?: { count: PMFilterResultCount ->
            count.total?.let { strings.resultsOf(count.shown, it) } ?: strings.results(count.shown)
        }
        val filters = given?.filters ?: strings.filters
        val density = LocalDensity.current
        // The bar's own width once laid out; before that, the window's, which the bar is never
        // wider than, and the row while the window has no size yet.
        val window = with(density) { LocalWindowInfo.current.containerSize.width.toDp() }
            .takeIf { it > 0.dp } ?: PMRecipe.filterBarNarrowBelow
        var barWidth by remember { mutableStateOf<Dp?>(null) }
        var panelOpen by remember { mutableStateOf(false) }
        val folded = when (props.fold) {
            PMFilterBarFold.Always -> true
            PMFilterBarFold.Narrow -> (barWidth ?: window) < PMRecipe.filterBarNarrowBelow
            null -> false
        }
        val gap = theme.defaultDensity.spacing.s3
        val filterWidth = theme.defaultDensity.spacing.s10 * PMRecipe.filterBarFilterWidth

        Layout(
            content = {
                props.search?.let { search -> Box(Modifier.layoutId(Search)) { search() } }
                if (folded) {
                    // The clear button beside the fold control says that something is filtered.
                    PMPopover(
                        label = filters,
                        onOpenChange = { panelOpen = it },
                        open = panelOpen,
                        presentation = PMPopoverPresentation.Sheet,
                        trigger = {
                            PMButton(
                                icon = PMIconRole.Filter,
                                label = filters,
                                size = PMControlSize.Sm,
                                appearance = PMButtonAppearance.OutlineNeutral,
                            )
                        },
                    ) {
                        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s4)) {
                            props.children?.invoke()
                        }
                    }
                } else {
                    props.children?.invoke()
                }
                AnimatedVisibility(
                    visible = props.isFiltered,
                    modifier = Modifier.layoutId(Clear),
                    enter = fadeIn(motion.easing.enter.tween(motion.duration.control)),
                    exit = ExitTransition.None,
                ) {
                    PMButton(
                        icon = PMIconRole.Clear,
                        label = clear,
                        onClick = props.onClear,
                        size = PMControlSize.Sm,
                        appearance = PMButtonAppearance.GhostNeutral,
                    )
                }
                props.resultCount?.let { count ->
                    Text(
                        text = resultCount(count),
                        style = theme.text.sm.textStyle,
                        color = (if (props.isFiltered) theme.colors.textSecondary else theme.colors.textMuted).color,
                        maxLines = 1,
                        modifier = Modifier
                            .layoutId(Count)
                            .semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
            },
            modifier = Modifier
                .pmMember(
                    "FilterBar",
                    buildMap {
                        if (props.isFiltered) put("filtered", "true")
                        if (folded) put("folded", "true")
                    },
                )
                .semantics { isTraversalGroup = true }
                .onSizeChanged { size ->
                    val next = with(density) { size.width.toDp() }
                    barWidth = next
                    // The panel belongs to the folded arrangement: widening unmounts it, and
                    // narrowing again must not show it open when nobody pressed anything.
                    if (props.fold == PMFilterBarFold.Narrow && next >= PMRecipe.filterBarNarrowBelow) panelOpen = false
                },
        ) { measurables, constraints ->
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else PMRecipe.filterBarNarrowBelow.roundToPx()
            val stacked = width < PMRecipe.filterBarNarrowBelow.roundToPx()
            val between = gap.roundToPx()
            // Folded and narrow, only the search takes a line of its own.
            val ownLine = measurables.map { stacked && (!folded || it.layoutId == Search) }
            // A bar that folds keeps its filters, while they are in its row, as compact fields of
            // one width, each at the top of its line, so their labels share a line: a field that
            // fills what it is given would otherwise take the whole line. A filter that cannot be
            // that narrow, as a range of two dates cannot, keeps the width it needs.
            val compact = if (props.fold != null && !folded && !stacked) filterWidth.roundToPx() else null
            val isFilter = measurables.map { it.layoutId != Search && it.layoutId != Clear && it.layoutId != Count }
            val placeables = measurables.mapIndexed { index, it ->
                val fixed = compact?.takeIf { isFilter[index] }?.let { least ->
                    max(least, intrinsicOrNull { it.minIntrinsicWidth(constraints.maxHeight) } ?: 0).coerceAtMost(width)
                }
                it.measure(
                    when {
                        ownLine[index] -> Constraints.fixedWidth(width).copy(minHeight = 0, maxHeight = constraints.maxHeight)
                        fixed != null -> Constraints.fixedWidth(fixed).copy(minHeight = 0, maxHeight = constraints.maxHeight)
                        else -> Constraints(maxWidth = width, maxHeight = constraints.maxHeight)
                    },
                )
            }
            // The lines: one child each when stacked, otherwise as many as fit.
            val lines = mutableListOf<MutableList<Int>>()
            var used = 0
            placeables.forEachIndexed { index, placeable ->
                val line = lines.lastOrNull()
                val afterOwnLine = line?.lastOrNull()?.let { ownLine[it] } ?: false
                if (line == null || ownLine[index] || afterOwnLine || used + between + placeable.width > width) {
                    lines += mutableListOf(index)
                    used = placeable.width
                } else {
                    line += index
                    used += between + placeable.width
                }
            }
            val heights = lines.map { line -> line.maxOf { placeables[it].height } }
            val height = heights.sum() + between * max(0, lines.size - 1)
            layout(width, height) {
                var y = 0
                lines.forEachIndexed { row, line ->
                    var x = 0
                    for (index in line) {
                        val placeable = placeables[index]
                        if (measurables[index].layoutId == Count && (folded || !stacked)) x = width - placeable.width
                        val top = if (compact != null && isFilter[index]) 0 else (heights[row] - placeable.height) / 2
                        placeable.placeRelative(x, y + top)
                        x += placeable.width + between
                    }
                    y += heights[row] + between
                }
            }
        }
    }
}

/**
 * FilterBar's states, from the spec's States table: unfiltered (no clear),
 * filtered (the clear button), a count with and without a total, folded
 * while filtered and with nothing filtered, and the wide bar, laid out at a tablet's
 * width, where the clusters share a line.
 */
object FilterBarStates : PMStates {
    override val member = "FilterBar"

    private const val open = "Open"
    private const val priority = "High priority"
    private const val search = "Search tickets"

    @Composable
    private fun Controls() {
        PMButton(label = open, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral)
        PMButton(label = priority, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral)
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("unfiltered — no clear", expect = mapOf("contains" to "Button")) {
                PMFilterBar(isFiltered = false, onClear = {}) { Controls() }
            },
            PMStateEntry("filtered — the clear button", expect = mapOf("filtered" to "true")) {
                PMFilterBar(isFiltered = true, onClear = {}) { Controls() }
            },
            PMStateEntry("with a count", expect = mapOf("filtered" to "true")) {
                PMFilterBar(isFiltered = true, onClear = {}, resultCount = PMFilterResultCount(12.0, 48.0)) { Controls() }
            },
            PMStateEntry("a count without a total") {
                PMFilterBar(isFiltered = false, onClear = {}, resultCount = PMFilterResultCount(25.0)) { Controls() }
            },
            PMStateEntry("folded while filtered — the clear button beside the fold control", expect = mapOf("filtered" to "true", "folded" to "true")) {
                PMFilterBar(
                    fold = PMFilterBarFold.Always,
                    isFiltered = true,
                    onClear = {},
                    resultCount = PMFilterResultCount(12.0, 48.0),
                ) { Controls() }
            },
            PMStateEntry("folded with nothing filtered", expect = mapOf("folded" to "true")) {
                PMFilterBar(fold = PMFilterBarFold.Always, isFiltered = false, onClear = {}) { Controls() }
            },
            PMStateEntry("wide — the clusters share a line, the count at its end", expect = mapOf("filtered" to "true")) {
                PMFixtureWidth(PMGeometry.compactWidth) {
                    PMFilterBar(
                        isFiltered = true,
                        onClear = {},
                        resultCount = PMFilterResultCount(12.0, 48.0),
                        search = { PMInput(ariaLabel = search, icon = PMIconRole.Search, placeholder = search, size = PMControlSize.Sm) },
                    ) { Controls() }
                }
            },
        )
}
