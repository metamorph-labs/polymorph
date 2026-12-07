// SortableList (`design/components/sortable-list.md`): a list a person puts
// in order. Compose has no list that reorders, so the member is a column of
// List's rows, each with a handle at its start that drags its row.
//
// A row is List's row: the handle, the `leading` mark, the text column, which
// takes the free width (the `title` in `text.sm` `text.primary`, then the
// `description` in `text.xs` `text.secondary`, two lines at most, both
// wrapping), `meta` in `text.xs` `text.secondary` on one line, then
// `trailing`. It is `space.3` apart, `space.3` above and below, `space.4` at
// its end and `space.2` at its start, where the handle's own inset stands its
// glyph where List's text would start, and at least the large control height
// and the hit target tall. Every row after the first draws a `border.subtle`
// hairline above it. The handle is the `drag` glyph in `text.muted` on a box
// the small control height wide and the hit target tall at `radius.sm`;
// under a pointer the glyph is `text.primary` on `bg.subtle`, while its row
// is held `accent.text` on `accent.subtle`, and on a fixed row or in a
// disabled list `text.disabled`, taking no drag.
//
// A drag on a handle lifts its row: it is drawn above the others in
// `bg.raised` at `radius.md` with the `overlay` shadow and follows the
// pointer, and its rule is hidden. The rows it passes make room by its height
// on the `default` spring (`sortablelist.reflow`). When the pointer lets go
// the order is reported once through `onChange`, only when it changed, and
// every row springs from where it is drawn to its place; the dropped row
// keeps its raised surface until it lands. A fixed row is passed by a held
// row and moves only as the rows around it do. Android scales the spring by
// the system's animation setting, so "Remove animations" lands each row at
// once.
//
// The list is one node named by `label`, read as a list with its number of
// rows. A row is one node read as its title, description, meta and the words
// of a trailing mark; a trailing control keeps its own node. A movable row
// offers Move up and Move down as TalkBack actions (`messages.moveUp`,
// `messages.moveDown`), each only where the row can go, and each move says
// `messages.moved` in a polite live region. The handle is hidden from
// TalkBack: the actions are its counterpart. `messages.handle`,
// `instructions`, `lifted`, `dropped` and `cancelled` are the web's handle
// and keyboard words, which a row's actions replace.
//
// `value` makes the order the app's; without it the list holds its own,
// starting from the order of `items`. An id no item has is passed over, and
// an item the order leaves out follows the rest. A list with no rows draws
// nothing: an EmptyState stands in its place.

package dev.polymorph.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.launch

object PMSortableList : PMSortableListRendering {
    @Composable
    override fun Render(props: PMSortableListProps) {
        val theme = PM.theme
        val strings = PMSpecDefault.strings
        val spring = theme.defaultMotion.spring.base.spec<Float>()
        val scope = rememberCoroutineScope()
        var own by remember { mutableStateOf(props.items.map { it.id }) }
        val rows = ordered(props.items, props.value ?: own)
        val ids = rows.map { it.id }
        val disabled = props.disabled == true
        // Each row's measured height in pixels, its rule included.
        val heights = remember { mutableStateMapOf<String, Int>() }
        // Each row's drawn offset from its place, in pixels: the held row's
        // drag, the room the others make, and the spring to a new place.
        val offsets = remember { mutableMapOf<String, Animatable<Float, AnimationVector1D>>() }
        fun offset(id: String) = offsets.getOrPut(id) { Animatable(0f) }
        var held by remember { mutableStateOf<String?>(null) }
        var landing by remember { mutableStateOf<String?>(null) }
        var drag by remember { mutableFloatStateOf(0f) }
        var target by remember { mutableIntStateOf(-1) }
        // Where every row was drawn before a move, until the new order is laid out.
        var settle by remember { mutableStateOf<Map<String, Float>?>(null) }
        var said by remember { mutableStateOf<String?>(null) }

        if (rows.isEmpty()) return

        fun tops(order: List<String>): Map<String, Float> {
            var y = 0f
            return order.associateWith { id -> y.also { y += (heights[id] ?: 0) } }
        }

        // The index the held row would take: the number of other rows whose
        // middle lies above the held row's middle.
        fun place(id: String): Int {
            val top = tops(ids)
            val middle = (top[id] ?: 0f) + (heights[id] ?: 0) / 2f + drag
            return ids.count { it != id && (top[it] ?: 0f) + (heights[it] ?: 0) / 2f < middle }
        }

        fun commit(next: List<String>) {
            settle = ids.associateWith { (tops(ids)[it] ?: 0f) + offset(it).value }
            if (next != ids) {
                own = next
                props.onChange?.invoke(next)
            }
        }

        fun move(id: String, by: Int) {
            val from = ids.indexOf(id)
            val to = from + by
            if (from < 0 || to !in ids.indices) return
            val next = ids.toMutableList().apply { add(to, removeAt(from)) }
            commit(next)
            val title = rows[from].title
            said = (props.messages?.moved ?: strings.sortableListMoved)(title, (to + 1).toDouble(), ids.size.toDouble())
        }

        // The rows spring from where they were drawn to their places in the order
        // just laid out, before the frame draws.
        settle?.let { drawn ->
            SideEffect {
                val top = tops(ids)
                for (id in ids) {
                    val from = (drawn[id] ?: top[id] ?: 0f) - (top[id] ?: 0f)
                    scope.launch(start = CoroutineStart.UNDISPATCHED) {
                        offset(id).snapTo(from)
                        offset(id).animateTo(0f, spring)
                        if (landing == id) landing = null
                    }
                }
                settle = null
            }
        }

        Column(
            Modifier
                .pmMember("SortableList", buildMap {
                    put("order", ids.joinToString(","))
                    if (disabled) put("disabled", "true")
                })
                .semantics {
                    contentDescription = props.label
                    collectionInfo = CollectionInfo(rowCount = rows.size, columnCount = 1)
                    isTraversalGroup = true
                }
                .fillMaxWidth(),
        ) {
            rows.forEachIndexed { index, item ->
                key(item.id) {
                    val movable = !disabled && item.disabled != true
                    val lifted = held == item.id
                    val draggable = rememberDraggableState { delta ->
                        drag += delta
                        scope.launch(start = CoroutineStart.UNDISPATCHED) { offset(item.id).snapTo(drag) }
                        val next = place(item.id)
                        if (next != target) {
                            target = next
                            val from = ids.indexOf(item.id)
                            val room = (heights[item.id] ?: 0).toFloat()
                            ids.forEachIndexed { at, other ->
                                if (other == item.id) return@forEachIndexed
                                val shift = when {
                                    at in (from + 1)..next -> -room
                                    at in next until from -> room
                                    else -> 0f
                                }
                                scope.launch { offset(other).animateTo(shift, spring) }
                            }
                        }
                    }
                    SortableRow(
                        item = item,
                        ruled = index > 0,
                        movable = movable,
                        lifted = lifted,
                        raised = lifted || landing == item.id,
                        actions = if (movable) {
                            buildList {
                                if (index > 0) {
                                    add(CustomAccessibilityAction(props.messages?.moveUp ?: strings.sortableListMoveUp) { move(item.id, -1); true })
                                }
                                if (index < rows.lastIndex) {
                                    add(CustomAccessibilityAction(props.messages?.moveDown ?: strings.sortableListMoveDown) { move(item.id, 1); true })
                                }
                            }
                        } else {
                            emptyList()
                        },
                        handle = Modifier.draggable(
                            state = draggable,
                            orientation = Orientation.Vertical,
                            enabled = movable,
                            onDragStarted = {
                                held = item.id
                                drag = 0f
                                target = ids.indexOf(item.id)
                            },
                            onDragStopped = {
                                val from = ids.indexOf(item.id)
                                val to = if (target < 0) from else target
                                val next = ids.toMutableList().apply { add(to, removeAt(from)) }
                                landing = item.id
                                held = null
                                drag = 0f
                                target = -1
                                commit(next)
                            },
                        ),
                        modifier = Modifier
                            .zIndex(if (lifted || landing == item.id) 1f else 0f)
                            .graphicsLayer { translationY = offset(item.id).value }
                            .onSizeChanged { heights[item.id] = it.height },
                    )
                }
            }
            PMAnnouncement(said)
        }
    }

    /** The rows in `order`: each placed id once, then the items the order leaves out. */
    private fun ordered(items: List<PMSortableListItem>, order: List<String>): List<PMSortableListItem> {
        val byId = items.associateBy { it.id }
        val placed = order.distinct().mapNotNull { byId[it] }
        val left = items.filter { it.id !in order }
        return placed + left
    }

    /** One row: the handle, the leading mark, the text column, the meta and the trailing part. */
    @Composable
    private fun SortableRow(
        item: PMSortableListItem,
        ruled: Boolean,
        movable: Boolean,
        lifted: Boolean,
        raised: Boolean,
        actions: List<CustomAccessibilityAction>,
        handle: Modifier,
        modifier: Modifier,
    ) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val shape = theme.rounded(theme.radius.md)
        val attributes = buildMap {
            put("part", "item")
            put("id", item.id)
            if (!movable) put("disabled", "true")
            if (lifted) put("lifted", "true")
        }
        Column(
            modifier
                .pmMember("SortableList", attributes)
                .semantics { isTraversalGroup = true }
                .fillMaxWidth(),
        ) {
            if (ruled) PMRule(colors.borderSubtle, Modifier.alpha(if (raised) 0f else 1f))
            Row(
                Modifier
                    .semantics(mergeDescendants = true) { customActions = actions }
                    .fillMaxWidth()
                    .then(if (lifted) Modifier.pmShadow(theme.shadows.overlay, shape) else Modifier)
                    .then(if (raised) Modifier.background(colors.bgRaised.color, shape) else Modifier)
                    .heightIn(min = maxOf(density.controlHeight.lg, density.hitTarget).dp)
                    .padding(start = space.s2, end = space.s4),
                horizontalArrangement = Arrangement.spacedBy(space.s3),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Handle(movable = movable, lifted = lifted, modifier = handle)
                Row(
                    Modifier.weight(1f).padding(vertical = space.s3),
                    horizontalArrangement = Arrangement.spacedBy(space.s3),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    item.leading?.invoke()
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                        Text(item.title, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                        item.description?.let {
                            Text(
                                it,
                                style = theme.text.xs.textStyle,
                                color = colors.textSecondary.color,
                                maxLines = PMRecipe.sortableListDescriptionLines,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    item.meta?.let {
                        Text(it, style = theme.text.xs.textStyle, color = colors.textSecondary.color, maxLines = 1, softWrap = false)
                    }
                    // The end is hidden on the held row, as the web hides it.
                    item.trailing?.let { trailing ->
                        Box(Modifier.alpha(if (lifted) 0f else 1f), contentAlignment = Alignment.Center) { trailing() }
                    }
                }
            }
        }
    }

    /** The handle: the `drag` glyph on a box the small control height wide and the hit target tall. */
    @Composable
    private fun Handle(movable: Boolean, lifted: Boolean, modifier: Modifier) {
        val theme = PM.theme
        val colors = theme.colors
        val density = theme.defaultDensity
        val pointer = remember { MutableInteractionSource() }
        val hovered by pointer.collectIsHoveredAsState()
        val glyph = when {
            !movable -> colors.textDisabled
            lifted -> colors.accentText
            hovered -> colors.textPrimary
            else -> colors.textMuted
        }
        val fill = when {
            !movable -> Color.Transparent
            lifted -> colors.accentSubtle.color
            hovered -> colors.bgSubtle.color
            else -> Color.Transparent
        }
        Box(
            modifier
                .clearAndSetSemantics {}
                .hoverable(pointer, enabled = movable)
                .width(density.controlHeight.sm.dp)
                .heightIn(min = density.hitTarget.dp)
                .padding(vertical = density.spacing.s2)
                .background(fill, theme.rounded(theme.radius.sm)),
            contentAlignment = Alignment.Center,
        ) {
            PMIconView(PMIconRole.Drag, PMControlSize.Sm, tint = glyph.color)
        }
    }
}

/** SortableList's states, from the spec's States table. */
object SortableListStates : PMStates {
    override val member = "SortableList"

    private const val columnOrder = "Column order"

    private val columns = listOf(
        PMSortableListItem(id = "name", title = "Name"),
        PMSortableListItem(id = "status", title = "Status"),
        PMSortableListItem(id = "owner", title = "Owner"),
        PMSortableListItem(id = "priority", title = "Priority"),
        PMSortableListItem(id = "updated", title = "Last updated"),
    )

    private val tracks = listOf(
        PMSortableListItem(id = "harbour", title = "Harbour Lights", description = "Mara Quinn", meta = "3:41"),
        PMSortableListItem(id = "paper", title = "Paper Moons", description = "The Lowlands", meta = "4:12"),
        PMSortableListItem(id = "slow", title = "Slow Weather", description = "Ines Achebe", meta = "5:03"),
        PMSortableListItem(id = "tidal", title = "Tidal", description = "Mara Quinn", meta = "2:58"),
    )

    private val steps = listOf(
        PMSortableListItem(id = "brief", title = "Read the brief"),
        PMSortableListItem(id = "draft", title = "Write a first draft"),
        PMSortableListItem(id = "review", title = "Ask for a review"),
        PMSortableListItem(id = "ship", title = "Publish"),
    )

    private val people = listOf("Ada Okafor", "Bao Tran", "Carmen Ruiz")

    private const val longTitle =
        "quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042"

    override val entries: List<PMStateEntry>
        get() {
            val rota = people.mapIndexed { index, person ->
                PMSortableListItem(
                    id = person,
                    title = person,
                    leading = { PMAvatar(name = person, size = PMControlSize.Sm) },
                    trailing = { PMSwitch(defaultChecked = index != 1, ariaLabel = "$person is available") },
                )
            }
            val priorities = listOf(
                PMSortableListItem(id = "a", title = "Fix the sign-in loop"),
                PMSortableListItem(
                    id = "b",
                    title = "Move the billing export",
                    description = "The export runs at night and times out for the largest accounts, so it moves to the " +
                        "queue that already runs the invoices, with a retry for each account.",
                    trailing = { PMBadge(children = "Blocked", tone = PMBadgeTone.Warning) },
                ),
                PMSortableListItem(id = "c", title = "Answer the survey"),
            )
            val fixed = columns.mapIndexed { index, column -> column.copy(disabled = index == 0) }
            // An empty list draws nothing, which the Android audit has no entry for.
            return listOf(
                PMStateEntry(
                    "default — the columns of a table, in the order a person set",
                    expect = mapOf("label" to columnOrder, "order" to "name,status,owner,priority,updated"),
                ) {
                    PMSortableList(label = columnOrder, items = columns)
                },
                PMStateEntry("a playlist — a description and a meta on each row", expect = mapOf("label" to "Up next")) {
                    PMSortableList(label = "Up next", items = tracks)
                },
                PMStateEntry(
                    "a rota — a leading Avatar and a trailing Switch on each row",
                    expect = mapOf("label" to "On-call order", "contains" to "Avatar,Switch"),
                ) {
                    PMSortableList(label = "On-call order", items = rota)
                },
                PMStateEntry(
                    "rows of different heights — a long description wraps to two lines",
                    expect = mapOf("label" to "Priorities", "contains" to "Badge"),
                ) {
                    PMSortableList(label = "Priorities", items = priorities)
                },
                PMStateEntry(
                    "a fixed row — the first column cannot move",
                    expect = mapOf("contains" to "SortableList[part=item id=name disabled=true]"),
                ) {
                    PMSortableList(label = "Columns, the first fixed", items = fixed)
                },
                PMStateEntry("disabled — no row moves", expect = mapOf("disabled" to "true")) {
                    PMSortableList(label = columnOrder, items = columns, disabled = true)
                },
                PMStateEntry(
                    "controlled — the application holds the order",
                    expect = mapOf("order" to "updated,name,status,owner,priority"),
                ) {
                    PMSortableList(
                        label = columnOrder,
                        items = columns,
                        value = listOf("updated", "name", "status", "owner", "priority"),
                        onChange = {},
                    )
                },
                // A row is held only by a drag, which no prop reaches; Move up
                // and Move down are every movable row's TalkBack actions.
                PMStateEntry("lifted — a row held, with its Move up and Move down", expect = mapOf("label" to "Checklist steps")) {
                    PMSortableList(label = "Checklist steps", items = steps)
                },
                PMStateEntry("a long title — it wraps, so the list does not widen the page", expect = mapOf("label" to "Exports")) {
                    PMSortableList(
                        label = "Exports",
                        items = listOf(
                            PMSortableListItem(id = "long", title = longTitle, meta = "4.2 GB"),
                            PMSortableListItem(id = "short", title = "Summary", meta = "12 KB"),
                        ),
                    )
                },
            )
        }
}
