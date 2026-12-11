// Board (`design/components/board.md`): named columns of cards a person moves
// within a column and from one column to another. Compose has no list that
// reorders, so the member draws the cards itself and moves them with Compose's
// own pointer input, as SortableList does.
//
// Two forms, by the window and the board's own width:
//
// - **Sections** (a compact or medium window, a `vertical` board, or a board
//   narrower than `boardStackBelow`, 36rem): one `LazyColumn` in which each
//   column is a section, a fixed header row and then its cards, on one
//   `bg.subtle` panel at `radius.lg`, `space.3` inside and between its rows,
//   the sections `space.5` apart. A column with no card shows
//   `messages.empty` in a dashed `border.default` box where a card can land.
//   The list fills the box it is given and scrolls inside it; in a column with
//   no height of its own it is as tall as its rows, and never taller than the
//   window, as VirtualList is.
// - **Columns** (an expanded window, a `horizontal` board at least 36rem
//   wide): the columns side by side, each `space.10` × 2 + `space.7` at least
//   and `space.10` × 4 at most, sharing the board's width, `space.5` apart and
//   as tall as the tallest, each on its panel as a section is, in a row that
//   scrolls sideways when they do not fit, with `space.2` below it for the
//   held card's shadow. The board scrolls up and down as a whole; a column
//   does not scroll on its own, so a card that leaves it is never cut off by
//   it.
//
// A column's header is its title in the overline style (`text.xs`, uppercase
// drawn, spoken as written, `text.secondary`) and its count in `text.xs`
// `text.muted` with tabular figures, `space.2` apart, then the column's
// `trailing` at its end; TalkBack reads the title and the count as one
// heading. A card is a `bg.surface` box with a `border.subtle` hairline at
// `radius.md`, `space.3` above and below its text, `space.2` at its start and
// `space.4` at its end: the handle, the `leading` mark, the text (the title in
// `text.sm` `text.primary`, the description in `text.xs` `text.secondary`, two
// lines at most), then the end, the `meta` in `text.xs` `text.secondary` and
// the `trailing` part. The handle and the leading mark sit on the title's
// first line. The end takes a line of its own under the text, at the card's
// end, when it holds a trailing part or when the text would be narrower than
// `boardTextMeasure`; on a stacked board at least `boardRowFrom` (30rem) wide
// it stands beside the text where they fit.
//
// The handle is the `drag` glyph in `text.muted` on a square the small control
// height wide, centred in the hit target: under a pointer `text.primary` on
// `bg.subtle`, while its card is dragged `accent.text` on `accent.subtle`, and
// on a card that cannot move `text.disabled`. A press on the handle that moves
// past the platform's touch slop lifts the card: the board takes the gesture
// from where the handle is, so the drag goes on when the card moves to another
// column. The lifted card is drawn at the finger on `bg.raised` with no border
// and the `overlay` shadow, over a dashed `border.strong` slot where it will
// land, and the cards it passes make room on the `default` spring
// (`sortablelist.reflow`). The section or the column under the card takes it,
// at the place among its cards whose middles lie above the card's middle; a
// column no card enters is passed over, and in the side by side form a card
// held over one goes back to where it started. Within `dragEdge` of an edge of
// what scrolls the board, the board scrolls, faster the nearer the edge, up to
// `dragScrollMost` a frame, and the page around it scrolls on where the board
// cannot. Releasing the pointer drops the card, and the board reports where
// every card is once through `onChange`, only when the card moved; the card
// springs from the finger to its place on `bg.raised`. Android scales the
// spring by the system's animation setting, so "Remove animations" lands each
// card at once. The lift, each new place and the drop are felt as the
// platform's drag ticks.
//
// Every move has a way without a drag. A tap on the handle, and a long press
// anywhere on the card, open the card's moves as Menu's anchored panel: Move
// up, Move down, and Move to each column a card enters by its title, each only
// where the card can go. TalkBack offers the same moves as the card's custom
// actions, and its long press, named `messages.handle`, opens the menu. A move
// from the menu or an action keeps the card's place in another column, or
// goes to the end of a column that has fewer cards, as the web's keys do.
// Every move says `messages.moved` in a polite live region; in the sections
// form the list scrolls to the card when it lands out of view.
//
// A card with an `href` or an `onSelect` opens, as a List item does: a tap on
// the card calls `onSelect`, and with an `href` routes it through `onNavigate`,
// else the composition's URI handler. The tap covers the card but its handle,
// which keeps its own press, and a trailing control, which keeps its own. A
// pointer over a card that opens draws its border in `border.default`. A card
// that only reads takes no tap; one that can move takes keyboard focus for its
// menu, which the keyboard's context menu key opens.
//
// The board is one node named by `label`. A card is one node read as its title,
// description, meta and the words of a trailing mark, whose click is its open
// and whose custom actions are its moves; the handle is hidden from TalkBack,
// whose actions do what it does. The handle's instructions and the words for a
// lift, a drop and a put-back are the web's keyboard words, which have no
// phone form, and the columns' headings have no level. A board with no column
// draws nothing: an EmptyState stands in its place.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector2D
import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.withInfiniteAnimationFrameNanos
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollDispatcher
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.toUpperCase
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.round
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** The card whose moves a states fixture shows as it draws: no prop opens them, because a person does. */
private val LocalBoardMenuShown = compositionLocalOf<String?> { null }

object PMBoard : PMBoardRendering {
    @Composable
    override fun Render(props: PMBoardProps) {
        if (props.columns.isEmpty()) return
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val strings = PMSpecDefault.strings
        val scope = rememberCoroutineScope()
        val haptics = LocalHapticFeedback.current
        val density = LocalDensity.current
        val window = with(density) { LocalWindowInfo.current.containerSize.width.toDp() }
        val board = remember { PMBoardState(scope) }

        val placed = pmBoardArrange(props.columns, props.value ?: board.own)
        val held = board.held
        // A board whose cards change while one is held puts the card back and keeps the new cards.
        if (held != null && held.basis != placed) SideEffect { board.cancel() }
        val shown = held?.draft ?: placed

        // The board's own width once laid out; the window's before.
        var width by remember { mutableStateOf<Dp?>(null) }
        val own = width ?: window
        val side = props.orientation != PMBoardOrientation.Vertical &&
            window >= PMGeometry.expandedWidth &&
            own >= PMRecipe.boardStackBelow
        val rowCards = !side && own >= PMRecipe.boardRowFrom
        val disabled = props.disabled == true

        val ltr = LocalLayoutDirection.current == LayoutDirection.Ltr
        val spring = theme.defaultMotion.spring.base.spec<Offset>()
        // Read by the gestures and the placement between compositions.
        board.props = props
        board.placed = placed
        board.side = side
        board.strings = strings
        SideEffect {
            board.haptics = haptics
            board.spec = spring
            board.ltr = ltr
            board.density = density
        }

        val attributes = buildMap {
            put("orientation", (props.orientation ?: PMBoardOrientation.Horizontal).value)
            put("layout", if (side) "columns" else "sections")
            put("order", placed.entries.joinToString(";") { (column, ids) -> "$column:${ids.joinToString(",")}" })
            if (disabled) put("disabled", "true")
            held?.let { put("held", it.id) }
        }

        Box(
            Modifier
                .pmMember("Board", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                }
                .fillMaxWidth()
                .onSizeChanged { width = with(density) { it.width.toDp() } }
                .onPlaced { board.root = it }
                .nestedScroll(board.connection, board.dispatcher)
                .pointerInput(board) { board.gestures(this) },
            propagateMinConstraints = true,
        ) {
            if (side) {
                Columns(board, props, shown, space.s5)
            } else {
                Sections(board, props, shown, rowCards)
            }
            PMAnnouncement(board.said)
        }
    }

    /** The sections form: one lazy column of each column's header, cards and empty line. */
    @Composable
    private fun Sections(board: PMBoardState, props: PMBoardProps, shown: Map<String, List<String>>, rowCards: Boolean) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val state = rememberLazyListState()
        val height = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() }
        val rows = pmBoardRows(props.columns, shown)
        val radius = theme.radius.lg.dp
        val placement = theme.defaultMotion.spring.base.spec<IntOffset>()
        board.list = state

        // A card moved by its menu or an action that lands out of view is scrolled to.
        val reveal = board.reveal
        LaunchedEffect(reveal) {
            val id = reveal ?: return@LaunchedEffect
            val index = rows.indexOfFirst { it.key == pmBoardCardKey(id) }
            if (index >= 0 && state.layoutInfo.visibleItemsInfo.none { it.index == index && it.offset >= 0 && it.offset + it.size <= state.layoutInfo.viewportEndOffset }) {
                state.scrollToItem(index)
            }
            board.reveal = null
        }

        LazyColumn(
            state = state,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = height)
                .onPlaced { board.viewport = it },
        ) {
            items(rows, key = { it.key }, contentType = { it.kind }) { row ->
                val column = props.columns.first { it.id == row.column }
                val top = if (row.first) radius else 0.dp
                val bottom = if (row.last) radius else 0.dp
                val slice = RoundedCornerShape(topStart = top, topEnd = top, bottomEnd = bottom, bottomStart = bottom)
                val heldHere = row.id != null && board.held?.id == row.id
                val landingHere = row.id != null && board.landing == row.id
                Box(
                    Modifier
                        // A held or landing card's row takes its new place at once, and the card springs there
                        // from the finger by its own offset. A placement animation of the row would hold the card
                        // at the finger until the row arrived, then put it down at once.
                        .animateItem(fadeInSpec = null, placementSpec = if (heldHere || landingHere) null else placement, fadeOutSpec = null)
                        .zIndex(if (heldHere || landingHere) 1f else 0f)
                        .fillMaxWidth()
                        // The sections stand apart, outside their panels.
                        .padding(top = if (row.first && row.section > 0) space.s5 else 0.dp)
                        .background(colors.bgSubtle.color, slice)
                        .padding(start = space.s3, end = space.s3, top = if (row.first) space.s3 else 0.dp, bottom = space.s3),
                ) {
                    when (row.kind) {
                        PMBoardRowKind.Header -> Header(board, column, shown[column.id].orEmpty().size, Modifier.pmMember("Board", board.columnAttributes(column)))
                        PMBoardRowKind.Empty -> Empty(props)
                        PMBoardRowKind.Card -> {
                            val id = row.id.orEmpty()
                            val item = props.columns.firstNotNullOfOrNull { c -> c.items.firstOrNull { it.id == id } }
                            if (item != null) Slot(board, item, column, rowCards)
                        }
                    }
                }
            }
        }
    }

    /** The columns form: the columns side by side in a row that scrolls sideways, the board scrolling up and down. */
    @Composable
    private fun Columns(board: PMBoardState, props: PMBoardProps, shown: Map<String, List<String>>, gap: Dp) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val vertical = rememberScrollState()
        val sideways = rememberScrollState()
        val height = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() }
        board.vertical = vertical
        board.sideways = sideways
        val least = space.s10 * PMRecipe.boardColumnMeasure + space.s7
        val most = space.s10 * PMRecipe.boardColumnMostMeasure
        val count = props.columns.size
        // The column of a held or landing card is drawn over the others, so the card is not hidden under them.
        val raisedCard = board.held?.id ?: board.landing
        val heldColumn = raisedCard?.let { id -> shown.entries.firstOrNull { id in it.value }?.key }

        BoxWithConstraints(
            Modifier
                .fillMaxWidth()
                .heightIn(max = height)
                .onPlaced { board.viewport = it }
                .verticalScroll(vertical),
        ) {
            val share = (maxWidth - gap * (count - 1)) / count
            val columnWidth = share.coerceIn(least, maxOf(least, most))
            Layout(
                content = {
                    for (column in props.columns) {
                        key(column.id) {
                            Box(Modifier.layoutId(PMBoardPart.Panel).background(colors.bgSubtle.color, theme.rounded(theme.radius.lg)))
                            Column(
                                Modifier
                                    .layoutId(PMBoardPart.Column)
                                    .width(columnWidth)
                                    .pmMember("Board", board.columnAttributes(column))
                                    .onPlaced { board.columns[column.id] = it }
                                    .padding(space.s3),
                                verticalArrangement = Arrangement.spacedBy(space.s3),
                            ) {
                                Header(board, column, shown[column.id].orEmpty().size)
                                val ids = shown[column.id].orEmpty()
                                for (id in ids) {
                                    key(id) {
                                        val item = props.columns.firstNotNullOfOrNull { c -> c.items.firstOrNull { it.id == id } }
                                        if (item != null) Slot(board, item, column, rowCards = false)
                                    }
                                }
                                if (ids.isEmpty()) Empty(props)
                            }
                        }
                    }
                },
                modifier = Modifier
                    .horizontalScroll(sideways)
                    .onPlaced { board.content = it }
                    // The recipe's room under the columns for the held card's shadow.
                    .padding(bottom = space.s2),
            ) { measurables, constraints ->
                val columns = measurables.filter { it.layoutId == PMBoardPart.Column }.map { it.measure(Constraints()) }
                val tallest = columns.maxOfOrNull { it.height } ?: 0
                val panels = measurables.filter { it.layoutId == PMBoardPart.Panel }.mapIndexed { index, panel ->
                    panel.measure(Constraints.fixed(columns[index].width, tallest))
                }
                val between = gap.roundToPx()
                val total = columns.sumOf { it.width } + between * max(0, columns.size - 1)
                layout(max(total, constraints.minWidth), tallest) {
                    var x = 0
                    columns.forEachIndexed { index, placeable ->
                        val raised = props.columns[index].id == heldColumn
                        panels[index].placeRelative(x, 0)
                        placeable.placeRelative(x, 0, zIndex = if (raised) 1f else 0f)
                        x += placeable.width + between
                    }
                }
            }
        }
    }

    /** A column's header: its title and its count, read as one heading, then its trailing part. */
    @Composable
    private fun Header(board: PMBoardState, column: PMBoardColumn, count: Int, modifier: Modifier = Modifier) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val messages = board.props.messages
        Row(
            modifier
                .fillMaxWidth()
                .heightIn(min = density.controlHeight.sm.dp)
                .padding(start = space.s2),
            horizontalArrangement = Arrangement.spacedBy(space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                Modifier
                    .weight(1f)
                    .semantics(mergeDescendants = true) { heading() },
                horizontalArrangement = Arrangement.spacedBy(space.s2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // The uppercase is drawn only: the title is spoken as written.
                Text(
                    text = column.title.toUpperCase(LocaleList.current),
                    style = theme.text.xs.textStyle,
                    color = colors.textSecondary.color,
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .semantics { contentDescription = column.title },
                )
                Text(
                    text = messages?.count?.invoke(count.toDouble()) ?: count.toString(),
                    style = theme.text.xs.textStyle.tabular(theme),
                    color = colors.textMuted.color,
                    maxLines = 1,
                    softWrap = false,
                )
            }
            column.trailing?.let { trailing -> Box(contentAlignment = Alignment.Center) { trailing() } }
        }
    }

    /** A column with no card: `messages.empty` in a dashed box where a card can land. */
    @Composable
    private fun Empty(props: PMBoardProps) {
        val theme = PM.theme
        val density = theme.defaultDensity
        Box(
            Modifier
                .fillMaxWidth()
                .heightIn(min = density.controlHeight.lg.dp)
                .pmDashedOutline(theme.colors.borderDefault.color, theme.radius.md.dp)
                .padding(density.spacing.s3),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                props.messages?.empty ?: PMSpecDefault.strings.boardEmpty,
                style = theme.text.sm.textStyle,
                color = theme.colors.textMuted.color,
                textAlign = TextAlign.Center,
            )
        }
    }

    /**
     * A card's place in its column: the slot a dragged card leaves, drawn as a
     * dashed band, and the card, which the board draws at the finger while it
     * is held and springs to its place.
     */
    @Composable
    private fun Slot(board: PMBoardState, item: PMBoardItem, column: PMBoardColumn, rowCards: Boolean) {
        val theme = PM.theme
        val held = board.held?.id == item.id
        val shownByFixture = LocalBoardMenuShown.current == item.id
        LaunchedEffect(Unit) { if (shownByFixture) board.menu = PMBoardMenu(item.id, null) }
        var placed by remember { mutableStateOf<LayoutCoordinates?>(null) }
        DisposableEffect(item.id) {
            onDispose { placed?.let { board.forget(item.id, it) } }
        }
        Box(
            Modifier.onPlaced {
                placed = it
                board.slots[item.id] = it
            },
        ) {
            if (held) Box(Modifier.matchParentSize().pmDashedOutline(theme.colors.borderStrong.color, theme.radius.md.dp))
            Card(board, item, column, held, rowCards)
        }
    }

    /** A card: its handle, its leading mark, its text and its end, its press, its moves and its menu. */
    @Composable
    private fun Card(board: PMBoardState, item: PMBoardItem, column: PMBoardColumn, held: Boolean, rowCards: Boolean) {
        val theme = PM.theme
        val props: PMBoardProps = board.props
        val uri = LocalUriHandler.current
        val href = item.href
        val select = item.onSelect
        val route = props.onNavigate
        val open: (() -> Unit)? = when {
            href != null -> {
                {
                    select?.invoke()
                    if (route != null) route(href) else uri.pmOpen(href)
                }
            }
            else -> select
        }
        val movable = board.movable(item.id)
        val moves = board.moves(item.id)
        val landing = board.landing == item.id
        val interaction = remember { MutableInteractionSource() }
        val shape = theme.rounded(theme.radius.md)
        val menu = board.menu?.takeIf { it.id == item.id }
        val showMenu: (IntOffset?) -> Unit = { at -> if (moves.isNotEmpty()) board.menu = PMBoardMenu(item.id, at) }
        val attributes = buildMap {
            put("part", "item")
            put("id", item.id)
            put("column", column.id)
            if (open != null) put("interactive", "true")
            if (!movable) put("disabled", "true")
            if (held) {
                put("lifted", "true")
                put("dragging", "true")
            }
            if (landing) put("settling", "held")
            if (menu != null) put("menu", "true")
        }
        val menuAttributes = mapOf("part" to "menu", "id" to item.id)
        val messages = props.messages
        val spoken = moves.map { move -> CustomAccessibilityAction(move.label) { board.move(item.id, move.to); true } }
        val handleName = messages?.handle?.invoke(item.title) ?: PMSpecDefault.strings.boardHandle(item.title)

        // The identity is a node of its own around the card's merged node, so a
        // leading or trailing member inside keeps its own identity.
        Box(
            Modifier
                .pmBoardPlacement(board, item.id)
                .pmMember("Board", attributes)
                .semantics { isTraversalGroup = true }
                .fillMaxWidth(),
        ) {
            Face(board, item, held, rowCards, open, href, interaction, shape, spoken, handleName, showMenu)
            if (menu != null) {
                PMMenuPresentation(
                    open = true,
                    entries = moves.map { move ->
                        PMMenuEntry.Item(PMMenuItemEntry(label = move.label, onSelect = { board.move(item.id, move.to) }))
                    },
                    anchored = true,
                    member = "Board",
                    attributes = menuAttributes,
                    close = { if (board.menu?.id == item.id) board.menu = null },
                    // From a long press, the panel opens from the finger; from the handle, under the card.
                    align = PMAnchorAlign.Start,
                    at = menu.at,
                    offset = if (menu.at != null) 0.dp else PMGeometry.anchorOffset,
                )
            }
        }
    }

    /** The card's surface: its fill, its border, its press, its TalkBack actions and its parts. */
    @Composable
    private fun Face(
        board: PMBoardState,
        item: PMBoardItem,
        held: Boolean,
        rowCards: Boolean,
        open: (() -> Unit)?,
        href: String?,
        interaction: MutableInteractionSource,
        shape: RoundedCornerShape,
        spoken: List<CustomAccessibilityAction>,
        handleName: String,
        showMenu: (IntOffset?) -> Unit,
    ) {
        val theme = PM.theme
        val colors = theme.colors
        val motion = theme.defaultMotion
        val movable = board.movable(item.id)
        val raised = held || board.landing == item.id
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val edge by animateColorAsState(
            when {
                raised -> Color.Transparent
                hovered && open != null -> colors.borderDefault.color
                else -> colors.borderSubtle.color
            },
            motion.easing.standard.tween(motion.duration.control),
            label = "card",
        )
        Box(
            Modifier
                .fillMaxWidth()
                .then(if (held) Modifier.pmShadow(theme.shadows.overlay, shape) else Modifier)
                .background((if (raised) colors.bgRaised else colors.bgSurface).color, shape)
                .border(PMGeometry.hairline, edge, shape)
                .pmFocusRing(focused, theme.radius.md.dp)
                .then(
                    if (open != null) {
                        // The click first, so the merged node carries the card's open. A trailing
                        // control is a clickable of its own, so it is not merged.
                        Modifier.clickable(
                            interactionSource = interaction,
                            indication = null,
                            role = if (href == null) Role.Button else null,
                            onClick = open,
                        )
                    } else if (movable) {
                        // A card that only reads takes keyboard focus for its menu.
                        Modifier.focusable(interactionSource = interaction).semantics(mergeDescendants = true) {}
                    } else {
                        Modifier.semantics(mergeDescendants = true) {}
                    },
                )
                .then(if (open == null) Modifier.hoverable(interaction) else Modifier)
                .semantics {
                    customActions = spoken
                    if (spoken.isNotEmpty()) {
                        onLongClick(label = handleName) {
                            showMenu(null)
                            true
                        }
                    }
                }
                .then(if (spoken.isNotEmpty()) Modifier.pmBoardCardPresses(showMenu) else Modifier),
        ) {
            if (open != null) PMPressLayer(interaction, colors.bgSubtle.color, Modifier.matchParentSize().clip(shape))
            CardFace(board, item, movable, held, rowCards)
        }
    }

    /**
     * A card's parts, laid out as the recipe has them: the handle and the
     * leading mark on the title's first line, the text taking the free width,
     * and the end beside the text or on a line of its own at the card's end.
     */
    @Composable
    private fun CardFace(board: PMBoardState, item: PMBoardItem, movable: Boolean, held: Boolean, rowCards: Boolean) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val line = with(LocalDensity.current) { theme.text.sm.lineBox.sp.toDp() }
        val hasEnd = item.meta != null || item.trailing != null
        Layout(
            content = {
                Box(Modifier.layoutId(PMBoardPart.Handle)) { Handle(board, item.id, movable, held) }
                item.leading?.let { leading ->
                    Box(Modifier.layoutId(PMBoardPart.Leading), contentAlignment = Alignment.Center) { leading() }
                }
                Column(Modifier.layoutId(PMBoardPart.Text), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                    Text(item.title, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                    item.description?.let {
                        Text(
                            it,
                            style = theme.text.xs.textStyle,
                            color = colors.textSecondary.color,
                            maxLines = PMRecipe.boardDescriptionLines,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                if (hasEnd) {
                    FlowRow(
                        Modifier.layoutId(PMBoardPart.End),
                        horizontalArrangement = Arrangement.spacedBy(space.s3, Alignment.End),
                        verticalArrangement = Arrangement.spacedBy(space.s2),
                        itemVerticalAlignment = Alignment.CenterVertically,
                    ) {
                        item.meta?.let {
                            Text(it, style = theme.text.xs.textStyle, color = colors.textSecondary.color, maxLines = 1, softWrap = false)
                        }
                        item.trailing?.let { trailing -> Box(contentAlignment = Alignment.Center) { trailing() } }
                    }
                }
            },
            modifier = Modifier.heightIn(min = maxOf(density.controlHeight.lg, density.hitTarget).dp),
        ) { measurables, constraints ->
            val gap = space.s3.roundToPx()
            val start = space.s2.roundToPx()
            val end = space.s4.roundToPx()
            val above = space.s3.roundToPx()
            val first = line.roundToPx()
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else (space.s10 * PMRecipe.boardColumnMostMeasure).roundToPx()
            val inner = max(0, width - start - end)
            val handle = measurables.first { it.layoutId == PMBoardPart.Handle }.measure(Constraints())
            val leading = measurables.firstOrNull { it.layoutId == PMBoardPart.Leading }?.measure(Constraints(maxWidth = inner))
            // The glyph's square stands at the recipe's inset and the parts follow it; the
            // handle's target is centred on the square, into the inset and the gap.
            val square = density.controlHeight.sm.dp.roundToPx()
            val handleX = max(0, start + square / 2 - handle.width / 2)
            val leadingX = start + square + gap
            val textStart = leadingX + (leading?.let { it.width + gap } ?: 0)
            val endMeasurable = measurables.firstOrNull { it.layoutId == PMBoardPart.End }
            val endPart = endMeasurable?.measure(Constraints(maxWidth = inner))
            val basis = min(
                (space.s10 * PMRecipe.boardTextMeasure).roundToPx(),
                max(0, inner - PMGeometry.bothEdges(density.controlHeight.sm.dp + space.s3).roundToPx()),
            )
            val room = width - end - textStart
            val besideRoom = endPart?.let { room - gap - it.width } ?: room
            val beside = endPart != null && (item.trailing == null || rowCards) && besideRoom >= basis
            val textWidth = max(0, if (beside) besideRoom else room)
            val text = measurables.first { it.layoutId == PMBoardPart.Text }.measure(Constraints(maxWidth = textWidth))
            val centre = above + first / 2
            val textBottom = above + text.height
            val endTop = if (endPart == null) 0 else if (beside) centre - endPart.height / 2 else textBottom + gap
            val bottom = maxOf(
                textBottom,
                leading?.let { centre + it.height / 2 } ?: 0,
                if (endPart != null) endTop + endPart.height else 0,
            ) + above
            val height = maxOf(bottom, constraints.minHeight)
            // A card the hit target makes taller than its parts has the rest above and below them alike.
            val down = (height - bottom) / 2
            layout(width, height) {
                handle.placeRelative(handleX, down + centre - handle.height / 2)
                leading?.let { it.placeRelative(leadingX, down + centre - it.height / 2) }
                text.placeRelative(textStart, down + above)
                endPart?.let { it.placeRelative(width - end - it.width, down + endTop) }
            }
        }
    }

    /** The handle: the `drag` glyph on the small control's square, in the hit target, hidden from TalkBack. */
    @Composable
    private fun Handle(board: PMBoardState, id: String, movable: Boolean, held: Boolean) {
        val theme = PM.theme
        val colors = theme.colors
        val density = theme.defaultDensity
        val pointer = remember { MutableInteractionSource() }
        val hovered by pointer.collectIsHoveredAsState()
        val glyph = when {
            !movable -> colors.textDisabled
            held -> colors.accentText
            hovered -> colors.textPrimary
            else -> colors.textMuted
        }
        val fill = when {
            !movable -> Color.Transparent
            held -> colors.accentSubtle.color
            hovered -> colors.bgSubtle.color
            else -> Color.Transparent
        }
        var placed by remember { mutableStateOf<LayoutCoordinates?>(null) }
        DisposableEffect(id) {
            onDispose { placed?.let { board.forgetHandle(id, it) } }
        }
        Box(
            Modifier
                .clearAndSetSemantics {}
                .onPlaced {
                    placed = it
                    board.handles[id] = it
                }
                .hoverable(pointer, enabled = movable)
                .size(density.hitTarget.dp),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                Modifier
                    .size(density.controlHeight.sm.dp)
                    .background(fill, theme.rounded(theme.radius.sm)),
                contentAlignment = Alignment.Center,
            ) {
                PMIconView(PMIconRole.Drag, PMControlSize.Sm, tint = glyph.color)
            }
        }
    }
}

/** One row of the sections form: a column's header, one of its cards, or its empty line. */
internal enum class PMBoardRowKind { Header, Card, Empty }

/** A row of the sections form, with where it stands in its section's panel. */
internal class PMBoardRow(
    val kind: PMBoardRowKind,
    val column: String,
    val id: String?,
    val section: Int,
    val first: Boolean,
    val last: Boolean,
) {
    val key: String = when (kind) {
        PMBoardRowKind.Header -> "header/$column"
        PMBoardRowKind.Card -> pmBoardCardKey(id.orEmpty())
        PMBoardRowKind.Empty -> "empty/$column"
    }
}

internal fun pmBoardCardKey(id: String) = "card/$id"

/** The rows of the sections form: each column's header, then its cards, or its empty line when it has none. */
internal fun pmBoardRows(columns: List<PMBoardColumn>, shown: Map<String, List<String>>): List<PMBoardRow> =
    columns.flatMapIndexed { section, column ->
        val ids = shown[column.id].orEmpty()
        buildList {
            add(PMBoardRow(PMBoardRowKind.Header, column.id, null, section, first = true, last = false))
            ids.forEachIndexed { index, id ->
                add(PMBoardRow(PMBoardRowKind.Card, column.id, id, section, first = false, last = index == ids.lastIndex))
            }
            if (ids.isEmpty()) add(PMBoardRow(PMBoardRowKind.Empty, column.id, null, section, first = false, last = true))
        }
    }

/** The parts a board lays out itself. */
private enum class PMBoardPart { Panel, Column, Handle, Leading, Text, End }

/** Where a card is: its column and its index there, counted from 0. */
internal data class PMBoardSpot(val column: String, val index: Int)

/** A move a card offers in its menu and to TalkBack: its words and where it takes the card. */
internal class PMBoardMoveOption(val label: String, val to: PMBoardSpot)

/** A card's open menu of moves, and the point it opens at: a press's, or under the card. */
internal class PMBoardMenu(val id: String, val at: IntOffset?)

/**
 * Where each card is, column by column, as the spec reads `value`: each
 * column's ids in order, passing over an id no card has, one already placed and
 * a column id no column has; then each card `value` does not place, in the
 * column whose `items` hold it, after the placed ones.
 */
internal fun pmBoardArrange(columns: List<PMBoardColumn>, value: Map<String, List<String>>?): Map<String, List<String>> {
    val known = HashSet<String>()
    for (column in columns) for (item in column.items) known += item.id
    val placed = HashSet<String>()
    val out = LinkedHashMap<String, MutableList<String>>()
    for (column in columns) out.getOrPut(column.id) { mutableListOf() }
    if (value != null) {
        for (column in columns) {
            for (id in value[column.id].orEmpty()) {
                if (id in known && placed.add(id)) out.getValue(column.id) += id
            }
        }
    }
    for (column in columns) for (item in column.items) if (placed.add(item.id)) out.getValue(column.id) += item.id
    return out
}

/** `arrangement` with the card `id` taken from its place and put at `to`. */
internal fun pmBoardMoved(arrangement: Map<String, List<String>>, id: String, to: PMBoardSpot): Map<String, List<String>> {
    val out = LinkedHashMap<String, List<String>>()
    for ((column, ids) in arrangement) out[column] = ids.filter { it != id }
    val target = out[to.column]?.toMutableList() ?: return arrangement
    target.add(to.index.coerceIn(0, target.size), id)
    out[to.column] = target
    return out
}

/** Where the card `id` is in `arrangement`, or null when it is on no column. */
internal fun pmBoardSpot(arrangement: Map<String, List<String>>, id: String): PMBoardSpot? {
    for ((column, ids) in arrangement) {
        val index = ids.indexOf(id)
        if (index >= 0) return PMBoardSpot(column, index)
    }
    return null
}

/** The card a pointer drags: where it was, where the board draws its place, and where the finger is. */
private class PMBoardHeld(
    val id: String,
    val from: PMBoardSpot,
    /** Where every card was when the card was lifted; a board whose cards change puts the card back. */
    val basis: Map<String, List<String>>,
    /** The pointer's offset in the card at the lift. */
    val grab: Offset,
    /** The card's size at the lift. */
    val size: IntSize,
    pointer: Offset,
    draft: Map<String, List<String>>,
) {
    /** The finger, in the window. */
    var pointer by mutableStateOf(pointer)

    /** Where every card is drawn while this one is held, the held card at the place it would land. */
    var draft by mutableStateOf(draft)
}

/**
 * A board's state between compositions: where the cards are when the board
 * holds them, the card a pointer drags, the open menu and what was last said;
 * where its parts are laid out; and the springs of the cards it draws.
 */
private class PMBoardState(private val scope: CoroutineScope) {
    lateinit var props: PMBoardProps
    lateinit var strings: PMStrings
    var placed: Map<String, List<String>> = emptyMap()
    var side = false
    var ltr = true
    var haptics: HapticFeedback? = null
    var spec: FiniteAnimationSpec<Offset>? = null
    var density: Density = Density(1f)

    /** Where each card is once a card has moved, when the board holds it. */
    var own by mutableStateOf<Map<String, List<String>>?>(null)
    var held by mutableStateOf<PMBoardHeld?>(null)
    var landing by mutableStateOf<String?>(null)
    var menu by mutableStateOf<PMBoardMenu?>(null)
    var said by mutableStateOf<String?>(null)

    /** A card moved by its menu or an action, which the sections form scrolls to. */
    var reveal by mutableStateOf<String?>(null)

    var root: LayoutCoordinates? = null
    var viewport: LayoutCoordinates? = null
    var content: LayoutCoordinates? = null
    var list: LazyListState? = null
    var vertical: ScrollState? = null
    var sideways: ScrollState? = null
    val handles = HashMap<String, LayoutCoordinates>()
    val slots = HashMap<String, LayoutCoordinates>()
    val columns = HashMap<String, LayoutCoordinates>()

    /** Where each card was drawn last and its slot then, in the origin's coordinates, and its spring. */
    private val drawn = HashMap<String, Offset>()
    private val slotAt = HashMap<String, Offset>()
    private val springs = HashMap<String, Animatable<Offset, AnimationVector2D>>()

    /** The cards a finger let go of, which spring from the finger at their next placement. */
    private val released = HashSet<String>()
    private var scrolling: Job? = null

    val dispatcher = NestedScrollDispatcher()
    val connection = object : NestedScrollConnection {}

    fun forget(id: String, coordinates: LayoutCoordinates) {
        if (slots[id] === coordinates) slots.remove(id)
    }

    fun forgetHandle(id: String, coordinates: LayoutCoordinates) {
        if (handles[id] === coordinates) handles.remove(id)
    }

    private fun item(id: String): PMBoardItem? = props.columns.firstNotNullOfOrNull { column -> column.items.firstOrNull { it.id == id } }

    private fun column(id: String): PMBoardColumn? = props.columns.firstOrNull { it.id == id }

    /** Whether a card may enter `column`. */
    private fun enters(column: String): Boolean = column(column)?.disabled != true

    /** Whether the card `id` can move: the board, the card and its column all allow it. */
    fun movable(id: String): Boolean {
        if (props.disabled == true) return false
        val spot = pmBoardSpot(placed, id) ?: return false
        return item(id)?.disabled != true && enters(spot.column)
    }

    /** The identity of a column: its id, its count, and whether it takes no card or would take the held one. */
    fun columnAttributes(column: PMBoardColumn): Map<String, String> = buildMap {
        put("part", "column")
        put("id", column.id)
        if (column.disabled == true) put("disabled", "true")
        val held = held
        if (held != null && held.from.column != column.id && held.draft[column.id]?.contains(held.id) == true) put("receiving", "true")
    }

    /** The moves the card `id` offers: up, down, and to each column a card enters, each only where it can go. */
    fun moves(id: String): List<PMBoardMoveOption> {
        if (!movable(id)) return emptyList()
        val spot = pmBoardSpot(placed, id) ?: return emptyList()
        val messages = props.messages
        val ids = placed[spot.column].orEmpty()
        return buildList {
            if (spot.index > 0) {
                add(PMBoardMoveOption(messages?.moveUp ?: strings.boardMoveUp, PMBoardSpot(spot.column, spot.index - 1)))
            }
            if (spot.index < ids.lastIndex) {
                add(PMBoardMoveOption(messages?.moveDown ?: strings.boardMoveDown, PMBoardSpot(spot.column, spot.index + 1)))
            }
            for (other in props.columns) {
                if (other.id == spot.column || other.disabled == true) continue
                val size = placed[other.id].orEmpty().size
                val label = messages?.moveTo(other.title) ?: strings.boardMoveTo(other.title)
                add(PMBoardMoveOption(label, PMBoardSpot(other.id, min(spot.index, size))))
            }
        }
    }

    /** Moves the card `id` to `to` from its menu or an action: one move, reported and said. */
    fun move(id: String, to: PMBoardSpot) {
        val from = pmBoardSpot(placed, id) ?: return
        if (from == to) return
        val next = pmBoardMoved(placed, id, to)
        // Side by side, the card springs from its old column to its new one, raised over the others.
        if (side) landing = id
        commit(id, next, from)
        if (!side) reveal = id
    }

    /**
     * Reports `next` with the move and says where the card is. A board that
     * holds where its cards are takes `next` as its own at once; a controlled
     * one keeps drawing and moving from `value` until the application changes
     * it, so a move the application refuses leaves every card where `value`
     * puts it, however often it is made.
     */
    private fun commit(id: String, next: Map<String, List<String>>, from: PMBoardSpot) {
        val to = pmBoardSpot(next, id) ?: return
        if (to == from) return
        if (props.value == null) {
            own = next
            placed = next
        }
        props.onChange?.invoke(next, PMBoardMove(id, PMBoardPlace(from.column, from.index.toDouble()), PMBoardPlace(to.column, to.index.toDouble())))
        val title = item(id)?.title.orEmpty()
        val column = column(to.column)?.title.orEmpty()
        val count = next[to.column].orEmpty().size
        val position = to.index + 1
        said = props.messages?.moved?.invoke(title, column, position.toDouble(), count.toDouble())
            ?: strings.boardMoved(title, column, position.toDouble(), count.toDouble())
    }

    /* The drag ------------------------------------------------------------- */

    /** The card whose handle is under `position`, in the board's coordinates. */
    private fun handleAt(position: Offset): String? {
        val root = root?.takeIf { it.isAttached } ?: return null
        return handles.entries.firstOrNull { (_, handle) ->
            handle.isAttached && root.localBoundingBoxOf(handle, clipBounds = false).contains(position)
        }?.key
    }

    /**
     * The handles' gestures, taken by the board so that a drag goes on when
     * its card moves to another column: a press on a handle is the handle's;
     * past the touch slop it lifts the card, and a release drops it; a press
     * that does not move opens the card's moves.
     */
    suspend fun gestures(scope: PointerInputScope) = with(scope) {
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
            val id = handleAt(down.position) ?: return@awaitEachGesture
            // The card under the handle takes none of its press.
            down.consume()
            val slop = viewConfiguration.touchSlop
            var dragging = false
            try {
                while (true) {
                    val change = awaitPointerEvent(PointerEventPass.Initial).changes.firstOrNull { it.id == down.id } ?: break
                    if (!change.pressed) {
                        change.consume()
                        if (dragging) drop() else tapped(id)
                        dragging = false
                        break
                    }
                    if (!dragging && (change.position - down.position).getDistance() > slop && movable(id)) {
                        dragging = lift(id, down.position)
                    }
                    if (dragging) {
                        change.consume()
                        dragTo(change.position)
                    }
                }
            } finally {
                // A gesture the system took puts the card back.
                if (dragging) cancel()
            }
        }
    }

    /** A press on a handle that did not drag: the card's moves open under it. */
    private fun tapped(id: String) {
        if (moves(id).isNotEmpty()) menu = PMBoardMenu(id, null)
    }

    private fun lift(id: String, at: Offset): Boolean {
        val root = root?.takeIf { it.isAttached } ?: return false
        val slot = slots[id]?.takeIf { it.isAttached } ?: return false
        val from = pmBoardSpot(placed, id) ?: return false
        menu = null
        held = PMBoardHeld(
            id = id,
            from = from,
            basis = placed,
            grab = slot.localPositionOf(root, at),
            size = slot.size,
            pointer = root.localToWindow(at),
            draft = placed,
        )
        haptics?.performHapticFeedback(HapticFeedbackType.GestureThresholdActivate)
        return true
    }

    private fun dragTo(at: Offset) {
        val root = root?.takeIf { it.isAttached } ?: return
        val held = held ?: return
        held.pointer = root.localToWindow(at)
        retarget()
        scrollAtEdges()
    }

    /** Ends the drag: the card lands at its place, which is reported when it moved. */
    fun drop() {
        val held = held ?: return
        scrolling?.cancel()
        released += held.id
        landing = held.id
        this.held = null
        commit(held.id, held.draft, held.from)
        haptics?.performHapticFeedback(HapticFeedbackType.GestureEnd)
    }

    /** Puts the held card back where it was lifted from, reporting nothing. */
    fun cancel() {
        val held = held ?: return
        scrolling?.cancel()
        released += held.id
        landing = held.id
        this.held = null
    }

    /** Puts the held card at `to` while it is held, when that is a new place. */
    private fun place(to: PMBoardSpot) {
        val held = held ?: return
        if (pmBoardSpot(held.draft, held.id) == to) return
        list?.let { list -> list.requestScrollToItem(list.firstVisibleItemIndex, list.firstVisibleItemScrollOffset) }
        held.draft = pmBoardMoved(held.draft, held.id, to)
        haptics?.performHapticFeedback(HapticFeedbackType.SegmentTick)
    }

    /** The place under the held card, from where the cards are laid out now. */
    private fun retarget() {
        if (side) retargetColumns() else retargetSections()
    }

    private fun retargetSections() {
        val held = held ?: return
        val list = list ?: return
        val viewport = viewport?.takeIf { it.isAttached } ?: return
        val middle = viewport.windowToLocal(held.pointer).y - held.grab.y + held.size.height / 2f
        val visible = list.layoutInfo.visibleItemsInfo
        if (visible.isEmpty()) return
        // The section of the row at or above the card's middle takes it.
        val row = visible.lastOrNull { it.offset <= middle } ?: visible.first()
        val key = row.key as? String ?: return
        val column = when {
            key.startsWith("card/") -> pmBoardSpot(held.draft, key.removePrefix("card/"))?.column
            else -> key.substringAfter('/')
        } ?: return
        // A section no card enters is passed over: the card keeps its place until the next one.
        if (!enters(column)) return
        val firstShown = visible.first().index
        val keys = pmBoardRows(props.columns, held.draft).map { it.key }
        // A card's middle is its own, without the panel's padding its row holds; a card out of view is above or below it all.
        val index = held.draft[column].orEmpty().filter { it != held.id }.count { other ->
            val slot = slots[other]?.takeIf { it.isAttached }
            if (slot != null && visible.any { it.key == pmBoardCardKey(other) }) {
                viewport.localPositionOf(slot, Offset.Zero).y + slot.size.height / 2f < middle
            } else {
                keys.indexOf(pmBoardCardKey(other)) < firstShown
            }
        }
        place(PMBoardSpot(column, index))
    }

    private fun retargetColumns() {
        val held = held ?: return
        val content = content?.takeIf { it.isAttached } ?: return
        val pointer = content.windowToLocal(held.pointer)
        // The column nearest the pointer takes the card.
        var nearest: String? = null
        var distance = Float.MAX_VALUE
        for (column in props.columns) {
            val coordinates = columns[column.id]?.takeIf { it.isAttached } ?: continue
            val left = content.localPositionOf(coordinates, Offset.Zero).x
            val right = left + coordinates.size.width
            val away = when {
                pointer.x < left -> left - pointer.x
                pointer.x > right -> pointer.x - right
                else -> 0f
            }
            if (away < distance) {
                nearest = column.id
                distance = away
            }
        }
        val column = nearest ?: return
        // Over a column no card enters, the card goes back to where it started.
        if (!enters(column)) {
            place(held.from)
            return
        }
        val middle = pointer.y - held.grab.y + held.size.height / 2f
        val index = held.draft[column].orEmpty().filter { it != held.id }.count { other ->
            val slot = slots[other]?.takeIf { it.isAttached } ?: return@count false
            content.localPositionOf(slot, Offset.Zero).y + slot.size.height / 2f < middle
        }
        place(PMBoardSpot(column, index))
    }

    /**
     * While a card is held, the board scrolls when the finger is within
     * `dragEdge` of an edge of what scrolls it, faster the nearer the edge, and
     * what it cannot scroll goes on to the page around it. The frames run only
     * while the finger is in an edge's band; a test's clock stops them, as it
     * stops an animation with no end.
     */
    private fun scrollAtEdges() {
        if (scrolling?.isActive == true || edgeSpeeds() == null) return
        scrolling = scope.launch {
            var last = -1L
            while (held != null && edgeSpeeds() != null) {
                val now = withInfiniteAnimationFrameNanos { it }
                val frames = if (last < 0) 1f else (now - last) / FRAME_NANOS
                last = now
                if (scrollStep(frames)) retarget()
            }
        }
    }

    /** How fast the finger asks the board to scroll, down and across, from -1 to 1 each; null outside the bands. */
    private fun edgeSpeeds(): Offset? {
        val held = held ?: return null
        val region = viewport?.takeIf { it.isAttached } ?: return null
        val shown = region.boundsInWindow()
        if (shown.isEmpty) return null
        val edge = with(density) { PMRecipe.dragEdge.toPx() }
        val pointer = held.pointer
        val down = speed(pointer.y - shown.top, shown.bottom - pointer.y, edge)
        val across = if (side) speed(pointer.x - shown.left, shown.right - pointer.x, edge) else 0f
        return if (down == 0f && across == 0f) null else Offset(across, down)
    }

    private fun scrollStep(frames: Float): Boolean {
        val speeds = edgeSpeeds() ?: return false
        val most = with(density) { PMRecipe.dragScrollMost.toPx() } * frames
        val down = speeds.y * most
        val across = speeds.x * most
        var moved = false
        if (down != 0f) {
            val own = if (side) vertical?.dispatchRawDelta(down) ?: 0f else list?.dispatchRawDelta(down) ?: 0f
            val left = down - own
            // The page scrolls on where the board cannot: the nested scroll's deltas are the finger's, the scroll's reversed.
            val page = if (abs(left) > 0f) {
                dispatcher.dispatchPostScroll(Offset(0f, -own), Offset(0f, -left), NestedScrollSource.UserInput).y
            } else {
                0f
            }
            moved = own != 0f || page != 0f
        }
        if (across != 0f) {
            // Toward the end of the row is to the right left to right, and to the left right to left.
            val ahead = if (ltr) across else -across
            moved = (sideways?.dispatchRawDelta(ahead) ?: 0f) != 0f || moved
        }
        return moved
    }

    /** How fast an edge scrolls: toward the far edge positive, toward the near one negative, from 0 to 1. */
    private fun speed(fromStart: Float, fromEnd: Float, edge: Float): Float = when {
        fromEnd < edge -> ((edge - fromEnd) / edge).coerceIn(0f, 1f)
        fromStart < edge -> -((edge - fromStart) / edge).coerceIn(0f, 1f)
        else -> 0f
    }

    /* Placement ------------------------------------------------------------ */

    /** The coordinates a card's drawn place is written in: the board's, or the side by side row's, which scrolls with it. */
    private fun origin(): LayoutCoordinates? = (if (side) content else root)?.takeIf { it.isAttached }

    /**
     * Where the card `id` is drawn from its slot: at the finger while it is
     * held, and springing from where it was drawn when it lands or, side by
     * side, when its slot moves.
     */
    fun offsetOf(id: String, coordinates: LayoutCoordinates): Offset {
        val origin = origin() ?: return Offset.Zero
        if (!coordinates.isAttached) return Offset.Zero
        val slot = origin.localPositionOf(coordinates, Offset.Zero)
        val held = held
        if (held != null && held.id == id) {
            val at = origin.windowToLocal(held.pointer) - held.grab
            drawn[id] = at
            slotAt[id] = slot
            return at - slot
        }
        val before = drawn[id]
        val was = slotAt[id]
        slotAt[id] = slot
        val spring = springs[id]
        val letGo = released.remove(id)
        val tracked = side || landing == id
        if (!tracked) {
            drawn.remove(id)
            return spring?.value ?: Offset.Zero
        }
        // A card springs from where it was drawn when its slot moves, and when a finger lets it go.
        if (before != null && (letGo || (was != null && was != slot))) {
            val from = before - slot
            val animation = spring ?: Animatable(Offset.Zero, Offset.VectorConverter).also { springs[id] = it }
            val motion = spec
            scope.launch(start = CoroutineStart.UNDISPATCHED) {
                animation.snapTo(from)
                if (motion != null) animation.animateTo(Offset.Zero, motion) else animation.snapTo(Offset.Zero)
                if (landing == id) landing = null
                if (!side) drawn.remove(id)
            }
            drawn[id] = slot + from
            return from
        }
        if (landing == id && spring?.isRunning != true) scope.launch { if (landing == id) landing = null }
        val offset = spring?.value ?: Offset.Zero
        drawn[id] = slot + offset
        return offset
    }

    private companion object {
        /** One frame at sixty frames a second, in nanoseconds: the unit `dragScrollMost` is given in. */
        const val FRAME_NANOS = 16_666_667f
    }
}

/** Places a card where the board draws it: at the finger while held, springing to its slot after. */
private fun Modifier.pmBoardPlacement(board: PMBoardState, id: String): Modifier = layout { measurable, constraints ->
    val placeable = measurable.measure(constraints)
    layout(placeable.width, placeable.height) {
        val offset = coordinates?.let { board.offsetOf(id, it) } ?: Offset.Zero
        placeable.place(offset.round())
    }
}

/**
 * A card's own presses besides its open: a long press, or a secondary
 * button's press, opens its moves at the press point, and the keyboard's
 * context menu key opens them under the card. A press the handle took is not
 * the card's.
 */
@Composable
private fun Modifier.pmBoardCardPresses(showMenu: (IntOffset?) -> Unit): Modifier {
    val haptics = LocalHapticFeedback.current
    val show by androidx.compose.runtime.rememberUpdatedState(showMenu)
    return this
        .pointerInput(Unit) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                if (down.isConsumed) return@awaitEachGesture
                val secondary = currentEvent.buttons.isSecondaryPressed
                if (secondary || pmHeld(down)) {
                    if (!secondary) haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    show(IntOffset(down.position.x.roundToInt(), down.position.y.roundToInt()))
                    // The rest of the gesture opened the menu, so the card does not also take it as a tap.
                    down.consume()
                    do {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        event.changes.forEach { it.consume() }
                    } while (event.changes.any { it.pressed })
                }
            }
        }
        .onKeyEvent { event ->
            val menuKey = event.key == Key.Menu || (event.key == Key.F10 && event.isShiftPressed)
            if (menuKey && event.type == KeyEventType.KeyUp) show(null)
            menuKey
        }
}

/** A dashed hairline in `color` around the part at `radius`: dashes two hairlines long, two apart, the web's `dashed`. */
private fun Modifier.pmDashedOutline(color: Color, radius: Dp): Modifier = drawBehind {
    val stroke = PMGeometry.hairline.toPx()
    val dash = stroke * 2
    // Inside the box by half the stroke, so no edge of the line is cut.
    drawRoundRect(
        color = color,
        topLeft = Offset(stroke / 2, stroke / 2),
        size = Size(size.width - stroke, size.height - stroke),
        cornerRadius = CornerRadius(maxOf(0f, radius.toPx() - stroke / 2)),
        style = Stroke(width = stroke, pathEffect = PathEffect.dashPathEffect(floatArrayOf(dash, dash))),
    )
}

object BoardStates : PMStates {
    override val member = "Board"

    private val sprint = listOf(
        PMBoardColumn(
            id = "backlog",
            title = "Backlog",
            items = listOf(
                PMBoardItem(id = "search", title = "Search the archive"),
                PMBoardItem(id = "export", title = "Export to a spreadsheet"),
            ),
        ),
        PMBoardColumn(
            id = "todo",
            title = "To do",
            items = listOf(
                PMBoardItem(id = "login", title = "Fix the sign-in loop"),
                PMBoardItem(id = "copy", title = "Review the onboarding copy"),
                PMBoardItem(id = "invoice", title = "Send invoices in the customer’s currency"),
            ),
        ),
        PMBoardColumn(
            id = "doing",
            title = "In progress",
            items = listOf(PMBoardItem(id = "billing", title = "Move the billing export")),
        ),
        PMBoardColumn(
            id = "done",
            title = "Done",
            items = listOf(
                PMBoardItem(id = "dark", title = "Dark mode for the reports"),
                PMBoardItem(id = "audit", title = "Audit the admin roles"),
            ),
        ),
    )

    private val people = listOf("Ada Okafor", "Bao Tran", "Carmen Ruiz")

    private val trip = listOf(
        PMBoardColumn(
            id = "planned",
            title = "Planned stops",
            items = listOf(
                PMBoardItem(id = "lisbon", title = "Lisbon", meta = "3 nights"),
                PMBoardItem(id = "porto", title = "Porto", meta = "2 nights"),
            ),
        ),
        PMBoardColumn(
            id = "ideas",
            title = "Ideas",
            items = listOf(
                PMBoardItem(id = "sintra", title = "Sintra", meta = "Day trip"),
                PMBoardItem(id = "evora", title = "Évora", meta = "1 night"),
                PMBoardItem(id = "coast", title = "The Alentejo coast"),
            ),
        ),
    )

    private const val longTitle =
        "quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042"

    /** A card's commands, as a tracker's card offers them behind its overflow Button. */
    private fun commands(key: String): PMContent = {
        PMMenu(
            align = PMMenuAlign.End,
            items = listOf(
                PMMenuEntry.Item(PMMenuItemEntry(label = "Assign to me", icon = PMIconRole.User, onSelect = {})),
                PMMenuEntry.Item(PMMenuItemEntry(label = "Archive", icon = PMIconRole.Archive, onSelect = {})),
            ),
            trigger = {
                PMButton(
                    label = "Actions for $key",
                    appearance = PMButtonAppearance.GhostNeutral,
                    size = PMControlSize.Sm,
                    icon = PMIconRole.Overflow,
                    iconOnly = true,
                )
            },
        )
    }

    override val entries: List<PMStateEntry>
        get() {
            val rich = listOf(
                PMBoardColumn(
                    id = "todo",
                    title = "To do",
                    items = listOf(
                        PMBoardItem(
                            id = "login",
                            title = "Fix the sign-in loop",
                            description = "People who sign in with a company account land on the sign-in page again.",
                            meta = "Mar 14",
                            leading = { PMAvatar(name = people[0], size = PMControlSize.Sm) },
                            trailing = { PMBadge(children = "Urgent", tone = PMBadgeTone.Danger) },
                        ),
                        PMBoardItem(
                            id = "copy",
                            title = "Review the onboarding copy",
                            meta = "Mar 20",
                            leading = { PMAvatar(name = people[1], size = PMControlSize.Sm) },
                        ),
                    ),
                ),
                PMBoardColumn(
                    id = "doing",
                    title = "In progress",
                    items = listOf(
                        PMBoardItem(
                            id = "billing",
                            title = "Move the billing export",
                            description = "The export runs at night and times out for the largest accounts, so it moves to " +
                                "the queue that already runs the invoices.",
                            meta = "Mar 9",
                            leading = { PMAvatar(name = people[2], size = PMControlSize.Sm) },
                            trailing = { PMBadge(children = "Blocked", tone = PMBadgeTone.Warning) },
                        ),
                    ),
                ),
                PMBoardColumn(
                    id = "done",
                    title = "Done",
                    items = listOf(
                        PMBoardItem(
                            id = "dark",
                            title = "Dark mode for the reports",
                            meta = "Mar 2",
                            trailing = { PMBadge(children = "Shipped", tone = PMBadgeTone.Success) },
                        ),
                    ),
                ),
            )
            val issues = listOf(
                PMBoardColumn(
                    id = "todo",
                    title = "To do",
                    items = listOf(
                        PMBoardItem(
                            id = "login",
                            title = "Fix the sign-in loop for people with a company account",
                            href = "#login",
                            description = "APP-12",
                            trailing = {
                                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                    PMBadge(children = "Urgent", tone = PMBadgeTone.Danger)
                                    commands("APP-12")()
                                }
                            },
                        ),
                        PMBoardItem(
                            id = "copy",
                            title = "Review the onboarding copy",
                            href = "#copy",
                            description = "APP-15",
                            trailing = {
                                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                    PMBadge(children = "Medium", tone = PMBadgeTone.Neutral)
                                    commands("APP-15")()
                                }
                            },
                        ),
                    ),
                ),
                PMBoardColumn(
                    id = "doing",
                    title = "In progress",
                    items = listOf(
                        PMBoardItem(
                            id = "billing",
                            title = "Move the billing export",
                            href = "#billing",
                            description = "APP-9",
                            leading = { PMAvatar(name = people[2], size = PMControlSize.Sm) },
                            trailing = commands("APP-9"),
                        ),
                    ),
                ),
                PMBoardColumn(
                    id = "review",
                    title = "In review",
                    items = listOf(PMBoardItem(id = "audit", title = "Audit the admin roles", onSelect = {})),
                ),
            )
            val withAdd = sprint.drop(1).map { column ->
                column.copy(
                    trailing = {
                        PMButton(
                            label = "Add a card to ${column.title}",
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            icon = PMIconRole.Add,
                            iconOnly = true,
                        )
                    },
                )
            }
            val closed = sprint.map { column ->
                when (column.id) {
                    "done" -> column.copy(disabled = true)
                    "todo" -> column.copy(items = column.items.mapIndexed { index, item -> if (index == 0) item.copy(disabled = true) else item })
                    else -> column
                }
            }
            // A board with no column draws nothing, which the Android audit has no entry for.
            return listOf(
                PMStateEntry(
                    "default — a kanban board of four columns",
                    expect = mapOf("label" to "Sprint 14", "contains" to "Board[part=column id=backlog]"),
                ) {
                    PMBoard(label = "Sprint 14", columns = sprint)
                },
                PMStateEntry(
                    "cards with more — a description, a meta, a leading Avatar and a trailing Badge",
                    expect = mapOf("label" to "Support rota", "contains" to "Avatar,Badge"),
                ) {
                    PMBoard(label = "Support rota", columns = rich)
                },
                PMStateEntry(
                    "cards that open — each title opens the card, with its Badge and its Menu at the end",
                    expect = mapOf("label" to "Issues by status", "contains" to "Board[part=item id=login interactive=true]"),
                ) {
                    // The router takes the links, so a press in a test stays in the fixture.
                    PMBoard(label = "Issues by status", columns = issues, onNavigate = {})
                },
                PMStateEntry(
                    "an empty column — it shows where a card can land",
                    expect = mapOf("label" to "Launch checklist", "contains" to "Board[part=column id=review]"),
                ) {
                    PMBoard(
                        label = "Launch checklist",
                        columns = listOf(
                            PMBoardColumn(id = "open", title = "Open", items = sprint[1].items),
                            PMBoardColumn(id = "review", title = "In review", items = emptyList()),
                            PMBoardColumn(id = "closed", title = "Closed", items = sprint[3].items),
                        ),
                    )
                },
                PMStateEntry(
                    "a column with an action — an add Button at each header’s end",
                    expect = mapOf("label" to "Team board", "contains" to "Button"),
                ) {
                    PMBoard(label = "Team board", columns = withAdd)
                },
                PMStateEntry(
                    "vertical — two lists stacked, a list to another list",
                    expect = mapOf("label" to "Trip plan", "orientation" to "vertical"),
                ) {
                    PMBoard(label = "Trip plan", columns = trip, orientation = PMBoardOrientation.Vertical)
                },
                PMStateEntry(
                    "a fixed card and a closed column — one card cannot move and no card enters Done",
                    expect = mapOf(
                        "label" to "Sprint 14, Done closed",
                        "contains" to "Board[part=column id=done disabled=true],Board[part=item id=login disabled=true]",
                    ),
                ) {
                    PMBoard(label = "Sprint 14, Done closed", columns = closed)
                },
                PMStateEntry("disabled — no card moves", expect = mapOf("label" to "Sprint 14", "disabled" to "true")) {
                    PMBoard(label = "Sprint 14", columns = sprint, disabled = true)
                },
                PMStateEntry(
                    "controlled — the application holds where each card is",
                    expect = mapOf("order" to "backlog:search,export;todo:copy,login;doing:invoice,billing;done:dark,audit"),
                ) {
                    PMBoard(
                        label = "Sprint 14",
                        columns = sprint,
                        value = mapOf("todo" to listOf("copy", "login"), "doing" to listOf("invoice", "billing")),
                        onChange = { _, _ -> },
                    )
                },
                // A card is held only by a finger, which no prop reaches. The
                // way without a drag is the card's menu of moves, which a tap on
                // its handle opens: this entry shows it open on the second card.
                PMStateEntry(
                    "lifted — a card held, with its Move Buttons",
                    expect = mapOf("label" to "Release board", "contains" to "Board[part=item id=copy menu=true]"),
                ) {
                    PMFixtureRoom(sprint.size + 1) {
                        CompositionLocalProvider(LocalBoardMenuShown provides "copy") {
                            PMBoard(label = "Release board", columns = sprint)
                        }
                    }
                },
                PMStateEntry(
                    "a long title — it wraps, so the board does not widen the page",
                    expect = mapOf("label" to "Exports"),
                ) {
                    PMBoard(
                        label = "Exports",
                        columns = listOf(
                            PMBoardColumn(
                                id = "queued",
                                title = "Queued",
                                items = listOf(
                                    PMBoardItem(id = "long", title = longTitle, meta = "4.2 GB"),
                                    PMBoardItem(id = "short", title = "Summary", meta = "12 KB"),
                                ),
                            ),
                            PMBoardColumn(id = "sent", title = "Sent", items = emptyList()),
                        ),
                    )
                },
            )
        }
}
