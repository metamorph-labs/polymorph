// Table (`design/components/table.md`), adapted: a list on phones, a table on
// tablets. A composition: `PMTable` around `PMTableRow`s of `PMTableHeader` or
// `PMTableCell`s. Sorting logic, selection and pagination are DataTable's;
// Table draws the sort control and the states.
//
// - **The table** (a medium or expanded window): each row's cells share the
//   width equally and are as tall as the row's tallest, header cells in
//   `text.xs`, secondary, over a `border.default` rule, body cells in `text.sm`
//   over a `border.subtle` one, `space.3` and `space.4` inside; numeric cells
//   take tabular figures, at the side of the column the system chooses
//   (`theme.numericAlign`, the end unless the system file says start).
// - **The list** (a compact window, or a table whose own width is narrower than
//   `PMGeometry.compactWidth`, as in a narrow column of a tablet's window):
//   a body row's cells stack, the first as the row's title, `space.1` apart and
//   `space.2` above and below, so a narrow screen drops no column. Each later
//   value is named by its column: the header's content, `text.xs` secondary,
//   drawn before it in one aligned column of terms, as DataTable's list does,
//   and on the value's first baseline. A numeric value sits at its line's end
//   (the system's side of the column), and a cell that draws nothing takes no
//   line. The terms are drawn only: the row is read cell by cell. The header
//   row becomes a wrapping row of its headers, where the sortable ones stay
//   buttons.
//
// A sortable header is pressable, with its sort glyph after its label: the
// neutral `sort` in `text.muted` at rest, `sort-asc` or `sort-desc` in
// `accent.text` when it is the sorted column, whose label turns `text.primary`.
// Its state says the direction, as `aria-sort` does. Touch has no hover, so
// the glyph shows at rest, where the web's appears on approach. An interactive
// row (`interactive` with `onClick`) is pressable, at least the hit target
// tall with its cells centred in it: the subtle wash under the pointer, a
// ripple in it on a press, and its click; a selected row takes the
// selection's fill (its hover step under the pointer), and its cells the
// selection's text colour, the pair the contrast law checks. Each row is one
// node, read cell by cell, and a selected row is selected.
//
// The caption names the table (`label` when there is none); `captionVisible`
// draws it above in `text.sm`, secondary. A header's label is the app's
// content, drawn in the overline's step and colour: a composable cannot change
// the case of the text inside it, so the overline case (`theme.overlineCase`)
// is the app's to write.
// `grid` and `multiselectable` set the web's keyboard grid model and
// `aria-multiselectable`; Compose moves focus between the rows' own controls,
// so they change nothing here. `stickyHeader` pins a header row only inside a
// lazy list, which the table does not own, so it is recorded and not drawn.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.max

/** Which form a Table takes. */
enum class PMTableLayout(val value: String) { List("list"), Table("table") }

/**
 * The Table form to draw regardless of the window, for a fixture or a
 * preview; null follows the window's width class.
 */
val LocalPMTableLayout = compositionLocalOf<PMTableLayout?> { null }

/** The form the enclosing Table draws in, for its rows and cells. */
private val LocalTableForm = compositionLocalOf { PMTableLayout.Table }

/**
 * A column's header as the list names a value with it: the header's content,
 * which the header keeps current. The header row's layout writes the terms in
 * column order to the table's `TableTerms`.
 */
private class HeaderTerm {
    var content: (@Composable () -> Unit)? by mutableStateOf(null)
}

/** The layout id of a header cell, which the list lays out as a header, with its term. */
private class HeaderCell(val term: HeaderTerm)

/** The layout id of a body cell: whether its figures sit at the end of their line in the list. */
private class BodyCell(val numeric: Boolean)

/** The layout id of a column's term, drawn before the value of the `column`th cell of a body row in the list. */
private class TermSlot(val column: Int)

/** The columns' terms of the enclosing Table, in column order, as its header row lays them out. */
private class TableTerms {
    var columns: List<HeaderTerm> by mutableStateOf(emptyList())
}

private val LocalTableTerms = compositionLocalOf<TableTerms?> { null }

object PMTable : PMTableRendering {
    @Composable
    override fun Render(props: PMTableProps) {
        val theme = PM.theme
        val density = LocalDensity.current
        val window = with(density) { LocalWindowInfo.current.containerSize.width.toDp() }
        // The table's own width once it is laid out: a narrow region of a wide window (a
        // Dashboard's second column on a tablet) draws the list, where equal columns would break
        // every header inside a word. Until it is measured, the window decides.
        var own by remember { mutableStateOf<Dp?>(null) }
        val narrow = window < PMGeometry.compactWidth || (own?.let { it < PMGeometry.compactWidth } ?: false)
        val form = LocalPMTableLayout.current ?: if (narrow) PMTableLayout.List else PMTableLayout.Table
        val name = props.caption ?: props.label
        val attributes = buildMap {
            put("layout", form.value)
            if (props.stickyHeader == true) put("sticky-header", "true")
            props.caption?.let { put("caption", if (props.captionVisible == true) "visible" else "announced") }
        }

        Column(
            Modifier
                .pmMember("Table", attributes)
                .semantics {
                    name?.let { contentDescription = it }
                    isTraversalGroup = true
                }
                .fillMaxWidth()
                .onSizeChanged { own = with(density) { it.width.toDp() } },
        ) {
            val caption = props.caption
            if (caption != null && props.captionVisible == true) {
                Text(
                    text = caption,
                    style = theme.text.sm.textStyle,
                    color = theme.colors.textSecondary.color,
                    // The table is named by it already.
                    modifier = Modifier.padding(bottom = theme.defaultDensity.spacing.s3).semantics { hideFromAccessibility() },
                )
            }
            val terms = remember { TableTerms() }
            CompositionLocalProvider(LocalTableForm provides form, LocalTableTerms provides terms) { props.children?.invoke() }
        }
    }

    /** The header rows: they draw as rows of headers, so the group adds nothing. */
    @Composable
    override fun RenderHead(props: PMTableHeadProps) {
        props.children?.invoke()
    }

    /** The body rows, drawn as they are. */
    @Composable
    override fun RenderBody(props: PMTableBodyProps) {
        props.children?.invoke()
    }

    /** The totals rows, drawn as they are, after the body. */
    @Composable
    override fun RenderFoot(props: PMTableFootProps) {
        props.children?.invoke()
    }

    /** One row: header cells or body cells, pressable when interactive. */
    @Composable
    override fun RenderRow(props: PMTableRowProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val motion = theme.defaultMotion
        val form = LocalTableForm.current
        val list = form == PMTableLayout.List
        val selected = props.selected ?: false
        val open = props.onClick?.takeIf { props.interactive == true }
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val fill by animateColorAsState(
            when {
                selected && hovered && open != null -> theme.colors.selectionSurfaceHover.color
                selected -> theme.colors.selectionSurface.color
                hovered && open != null -> theme.colors.bgSubtle.color
                else -> Color.Transparent
            },
            motion.easing.standard.tween(motion.duration.control),
            label = "row",
        )
        val rule = theme.colors.borderSubtle.color
        val attributes = buildMap {
            put("part", "row")
            if (selected) put("selected", "true")
            if (open != null) put("interactive", "true")
        }

        Box(
            Modifier
                .pmMember("Table", attributes)
                .then(
                    if (open != null) {
                        Modifier
                            .clickable(interactionSource = interaction, indication = null, onClick = open)
                            .semantics { role = Role.Button }
                            .pmFocusRing(focused, 0.dp)
                    } else {
                        Modifier.semantics(mergeDescendants = true) {}
                    },
                )
                .semantics { if (selected) this.selected = true }
                .fillMaxWidth()
                // A row that opens is a target: never shorter than the hit target.
                .then(if (open != null) Modifier.heightIn(min = theme.defaultDensity.hitTarget.dp) else Modifier)
                .background(fill)
                .drawBehind {
                    val line = PMGeometry.hairline.toPx()
                    drawRect(rule, Offset(0f, size.height - line), Size(size.width, line))
                },
            contentAlignment = Alignment.CenterStart,
        ) {
            if (open != null) {
                PMPressLayer(interaction, (if (selected) theme.colors.selectionSurfaceHover else theme.colors.bgSubtle).color, Modifier.matchParentSize())
            }
            val terms = LocalTableTerms.current
            Cells(list, terms, Modifier.padding(vertical = if (list) space.s2 else 0.dp)) {
                props.children?.invoke()
                // In the list, each column's term, which names the value of a body row's cell.
                if (list && terms != null) {
                    terms.columns.forEachIndexed { column, term ->
                        val content = term.content ?: return@forEachIndexed
                        // Drawn only: the row is read cell by cell, as the table's rows are.
                        Box(Modifier.layoutId(TermSlot(column)).clearAndSetSemantics {}.padding(start = space.s4)) {
                            CompositionLocalProvider(
                                LocalTextStyle provides theme.text.xs.textStyle,
                                LocalContentColor provides theme.colors.textSecondary.color,
                            ) { content() }
                        }
                    }
                }
            }
        }
    }

    /**
     * A row's cells. In the table, equal columns as tall as the tallest cell;
     * in the list, a header row wraps its headers, and a body row stacks its
     * cells: the first as the row's title, each other on a line of its own
     * after its column's term, the terms in one aligned column, a numeric
     * value at the line's end unless the system puts figures at the start. A cell that draws nothing takes no line. A
     * header row writes its columns' terms to the table, in order.
     */
    @Composable
    private fun Cells(list: Boolean, terms: TableTerms?, modifier: Modifier, content: @Composable () -> Unit) {
        val gap = PM.theme.defaultDensity.spacing.s1
        // Figures sit at the side of the column the system chooses, in the list as in the table.
        val atEnd = PM.theme.numericAtEnd
        Layout(content, modifier.fillMaxWidth()) { all, constraints ->
            val measurables = all.filter { it.layoutId !is TermSlot }
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else measurables.sumOf { it.maxIntrinsicWidth(Constraints.Infinity) }
            val between = gap.roundToPx()
            if (measurables.isEmpty()) return@Layout layout(width, 0) {}
            val headers = measurables.mapNotNull { (it.layoutId as? HeaderCell)?.term }
            if (terms != null && headers.size == measurables.size && terms.columns != headers) terms.columns = headers
            if (!list) {
                val column = width / measurables.size
                val tallest = measurables.maxOf { it.maxIntrinsicHeight(column) }
                val placeables = measurables.map { it.measure(Constraints.fixed(column, tallest)) }
                return@Layout layout(width, tallest) {
                    placeables.forEachIndexed { index, placeable -> placeable.placeRelative(index * column, 0) }
                }
            }
            if (headers.size == measurables.size) {
                val placeables = measurables.map { it.measure(Constraints(maxWidth = width)) }
                var x = 0
                var y = 0
                var line = 0
                val spots = placeables.map { placeable ->
                    if (x > 0 && x + placeable.width > width) {
                        x = 0
                        y += line + between
                        line = 0
                    }
                    val spot = x to y
                    x += placeable.width + between
                    line = max(line, placeable.height)
                    spot
                }
                return@Layout layout(width, y + line) {
                    placeables.forEachIndexed { index, placeable -> placeable.placeRelative(spots[index].first, spots[index].second) }
                }
            }
            // The terms of the columns after the first, at most half the row wide.
            val termsAt = all.mapNotNull { measurable -> (measurable.layoutId as? TermSlot)?.let { it.column to measurable } }
                .filter { it.first in 1 until measurables.size }
                .associate { (column, measurable) -> column to measurable.measure(Constraints(maxWidth = width / 2)) }
            val termWidth = termsAt.values.maxOfOrNull { it.width } ?: 0
            val title = measurables.first().measure(Constraints(minWidth = width, maxWidth = width))
            // Each later cell beside its term's column, as wide as what is left: the cell's own
            // start padding is the gap after the term.
            val rest = measurables.drop(1).mapIndexed { at, measurable ->
                val column = at + 1
                val numeric = atEnd && (measurable.layoutId as? BodyCell)?.numeric == true
                val room = width - termWidth
                val value = measurable.measure(Constraints(minWidth = if (numeric) 0 else room, maxWidth = room))
                Triple(termsAt[column], value, numeric)
            }.filter { (_, value, _) -> value.height > 0 }
            // A term sits on its value's first baseline, or centred on a value with no text.
            val drops = rest.map { (term, value, _) ->
                if (term == null) return@map 0 to 0
                val termLine = term[FirstBaseline]
                val valueLine = value[FirstBaseline]
                val shift = if (termLine != AlignmentLine.Unspecified && valueLine != AlignmentLine.Unspecified) {
                    valueLine - termLine
                } else {
                    (value.height - term.height) / 2
                }
                max(0, shift) to max(0, -shift)
            }
            val heights = rest.mapIndexed { index, (term, value, _) ->
                max((term?.height ?: 0) + drops[index].first, value.height + drops[index].second)
            }
            val lines = (if (title.height > 0) 1 else 0) + rest.size
            val height = title.height + heights.sum() + between * max(0, lines - 1)
            layout(width, height) {
                title.placeRelative(0, 0)
                var y = if (title.height > 0) title.height + between else 0
                rest.forEachIndexed { index, (term, value, numeric) ->
                    term?.placeRelative(0, y + drops[index].first)
                    value.placeRelative(if (numeric) width - value.width else termWidth, y + drops[index].second)
                    y += heights[index] + between
                }
            }
        }
    }

    /** A column's header: the overline step and colour, and a pressable label with the sort glyph when the column sorts. */
    @Composable
    override fun RenderHeader(props: PMTableHeaderProps) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val list = LocalTableForm.current == PMTableLayout.List
        val numeric = props.numeric == true
        val end = numeric && !list && theme.numericAtEnd
        val direction = props.sortDirection
        val rule = colors.borderDefault.color
        val sort = props.onSort
        val style = theme.text.xs.textStyle.tabular(theme, numeric).copy(textAlign = if (end) TextAlign.End else TextAlign.Start)
        // The header's content names its column's values in the list.
        val term = remember { HeaderTerm() }
        val content = props.children
        SideEffect { term.content = content }

        Box(
            Modifier
                .layoutId(HeaderCell(term))
                .semantics { heading() }
                .then(if (list) Modifier.heightIn(min = theme.defaultDensity.hitTarget.dp) else Modifier)
                .drawBehind {
                    if (!list) {
                        val line = PMGeometry.hairline.toPx()
                        drawRect(rule, Offset(0f, size.height - line), Size(size.width, line))
                    }
                }
                .padding(horizontal = space.s4, vertical = if (list) 0.dp else space.s3),
            contentAlignment = if (end) Alignment.CenterEnd else Alignment.CenterStart,
        ) {
            if (props.sortable == true) {
                val interaction = remember { MutableInteractionSource() }
                val focused by interaction.collectIsFocusedAsState()
                val spoken = direction?.let { PMSort.spoken(it) }
                Row(
                    Modifier
                        // The click first, so the merged node carries the header's action.
                        .clickable(interactionSource = interaction, indication = null) { sort?.invoke() }
                        .semantics(mergeDescendants = true) {
                            role = Role.Button
                            spoken?.let { stateDescription = it }
                        }
                        .pmHitTarget()
                        // Around the header's label, which reaches its edge.
                        .pmFocusRing(focused, theme.radius.sm.dp, around = true),
                    horizontalArrangement = Arrangement.spacedBy(space.s1),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    CompositionLocalProvider(
                        LocalTextStyle provides style,
                        LocalContentColor provides (if (direction == null) colors.textSecondary else colors.textPrimary).color,
                    ) { props.children?.invoke() }
                    PMIconView(
                        PMSort.glyph(direction),
                        PMControlSize.Sm,
                        tint = (if (direction == null) colors.textMuted else colors.accentText).color,
                    )
                }
            } else {
                CompositionLocalProvider(LocalTextStyle provides style, LocalContentColor provides colors.textSecondary.color) {
                    props.children?.invoke()
                }
            }
        }
    }

    /** A body cell: the app's content in `text.sm`, with tabular figures at the system's side of the column when numeric. */
    @Composable
    override fun RenderCell(props: PMTableCellProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val list = LocalTableForm.current == PMTableLayout.List
        val end = props.numeric == true && !list && theme.numericAtEnd
        val style = theme.text.sm.textStyle.tabular(theme, props.numeric == true).copy(textAlign = if (end) TextAlign.End else TextAlign.Start)
        Box(
            Modifier
                .layoutId(BodyCell(props.numeric == true))
                .padding(horizontal = space.s4, vertical = if (list) 0.dp else space.s3),
            contentAlignment = if (end) Alignment.TopEnd else Alignment.TopStart,
        ) {
            CompositionLocalProvider(
                LocalTextStyle provides style,
                LocalContentColor provides theme.colors.textPrimary.color,
            ) { props.children?.invoke() }
        }
    }
}

/**
 * Table's states, from the spec's States table: the basic table and its list,
 * a numeric column, sortable unsorted and sorted both ways, interactive and
 * selected rows, and the visible caption. The table form is laid out at a
 * tablet's width and scaled to the canvas.
 */
object TableStates : PMStates {
    override val member = "Table"

    private const val caption = "Open tickets"
    private val headers = listOf("Subject", "Status", "Replies")
    private val rows = listOf(
        Triple("Refund for a duplicate charge", "Open", "4"),
        Triple("Cannot sign in", "Waiting", "2"),
        Triple("Wrong invoice address", "Closed", "7"),
    )

    @Composable
    private fun Ticket(
        visible: Boolean = false,
        sort: PMSortDirection? = null,
        sortable: Boolean = false,
        interactive: Boolean = false,
        selected: Int? = null,
    ) {
        PMTable(caption = caption, captionVisible = visible) {
            PMTableRow {
                headers.forEachIndexed { index, header ->
                    PMTableHeader(
                        numeric = index == 2,
                        onSort = {},
                        sortable = sortable && index != 1,
                        sortDirection = if (index == 2) sort else null,
                    ) { Text(header) }
                }
            }
            rows.forEachIndexed { index, row ->
                PMTableRow(interactive = interactive, onClick = {}, selected = selected == index) {
                    PMTableCell { Text(row.first) }
                    PMTableCell { PMBadge(children = row.second) }
                    PMTableCell(numeric = true) { Text(row.third) }
                }
            }
        }
    }

    @Composable
    private fun Wide(content: @Composable () -> Unit) {
        PMFixtureWidth(PMGeometry.compactWidth) {
            CompositionLocalProvider(LocalPMTableLayout provides PMTableLayout.Table) { content() }
        }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("basic", expect = mapOf("layout" to "table", "caption" to "announced", "label" to caption)) {
                Wide { Ticket() }
            },
            PMStateEntry("as a list — on a phone", expect = mapOf("layout" to "list")) { Ticket(sort = PMSortDirection.Asc, sortable = true) },
            PMStateEntry("sortable, unsorted", expect = mapOf("layout" to "table")) { Wide { Ticket(sortable = true) } },
            PMStateEntry("sorted ascending", expect = mapOf("layout" to "table")) { Wide { Ticket(sort = PMSortDirection.Asc, sortable = true) } },
            PMStateEntry("sorted descending", expect = mapOf("layout" to "table")) { Wide { Ticket(sort = PMSortDirection.Desc, sortable = true) } },
            PMStateEntry("interactive rows", expect = mapOf("layout" to "table")) { Wide { Ticket(interactive = true) } },
            PMStateEntry("selected row", expect = mapOf("layout" to "table")) { Wide { Ticket(interactive = true, selected = 1) } },
            PMStateEntry("visible caption", expect = mapOf("caption" to "visible")) { Wide { Ticket(visible = true) } },
        )
}
