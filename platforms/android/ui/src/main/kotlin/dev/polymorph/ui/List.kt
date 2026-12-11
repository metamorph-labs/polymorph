// List (`design/components/list.md`): a column of items of one kind, each
// read, followed or picked. `PMList` is the column, named by `label`, around
// its `PMListItem`s, the web's `List.Item`. It is not Table: an item is read
// as one thing, and a table compares fields down its columns.
//
// The column has no gap. Each item inside a List draws a `border.subtle`
// hairline above it; the column lifts its items by one rule's thickness under
// its clip, so the first item's rule is hidden and the surface the List sits
// in is the outer boundary. An item on its own draws none.
//
// An item is a row, centred, `space.3` apart: the `leading` mark, then the
// text column, which takes the free width (the `title` in `text.sm`
// `text.primary`, then the `description` in `text.xs` `text.secondary`,
// `space.1` under it, both wrapping and never clipped), then `meta` in
// `text.xs` `text.secondary` on one line, then `trailing`. It is `space.3`
// and `space.4` inside and at least the large control height tall. The
// leading mark, the meta and the trailing part never shrink. The text asks
// for `space.10 × 2`, never more than three fifths of the row; where the row
// cannot hold that beside the meta and the trailing part, those two go to a
// line of their own at the row's end (`list.md`, "A row wraps"). Right to
// left, the row mirrors.
//
// One node takes an interactive item's press, and it covers the whole row,
// the trailing part included, as a Material ListItem's does, at least the hit
// target tall. With an `href`, a press runs `onSelect`, as the web runs it
// beside the click, and then follows the `href`: to `onNavigate` when there is
// one (`link.md` §Routing), and otherwise through the composition's
// `LocalUriHandler`, so the app decides where it goes. With `onSelect` alone,
// a press runs it, and the node is a Button. Android has no link role for a
// control, so an item that navigates is announced as the action it is, as a
// linked Card is. An item with neither is one node of text.
//
// A control in the trailing part is a clickable of its own: it takes its own
// press and stays a node of its own with its own name. A trailing mark that is
// not a control (a Badge) is part of the row: a press on it is a press on the
// row, and its words merge into the row's node, so TalkBack reads the row as
// its title, description, meta and the mark's words in order ("Bao Tran,
// Invited as a member, Expired"). A disabled control takes no press, so a
// press on one falls to the row, as it does in the platform's own list rows,
// where the web's trailing box keeps it; a busy Button stays enabled and keeps
// its press.
//
// A pointer over an interactive item washes the whole row in `bg.subtle`, over
// the control duration, and a press ripples from the touch point in it. The
// current item, an interactive one with `current`, is filled with the selected
// surface, the fill the contrast law holds every text role on, so its text
// keeps its colours; a pointer over it takes the selected surface's hover step,
// and so does its ripple. Its node is selected, the web's `aria-current`. An
// item that is only read is never filled: nothing would say to TalkBack what
// the fill says. Keyboard focus draws the focus ring inside the item's edge,
// because items share their edges. The row does not scale on a press, and
// nothing slides between items.
//
// An item's actions (`leadingActions`, `trailingActions`; `list.md`, "Actions
// on a row") are revealed by a swipe, Material's swipe-to-reveal pattern.
// Material 3's `SwipeToDismissBox` commits on a full swipe and has no open
// resting state, so the row's content moves between closed and one anchor per
// edge with an enabled action, at its tray's width, held in foundation's
// `AnchoredDraggableState`: a swipe toward the row's end shows the leading
// tray at its start, and one toward its start the trailing tray at its end,
// both mirrored right to left. A release past half the tray's width, or a
// fling toward it faster than the platform's least fling speed, settles open
// and any other release closes, on the `list.swipe` spring (`snappy`); the
// content never moves further than its tray is wide. An edge with no enabled
// action does not move, and a drag toward it is not the row's, so a scroller
// that holds the row and moves sideways takes it. No swipe of any length runs
// an action. A tray moves in from its edge beside the content,
// at the row's height under its rule, and holds the first three enabled
// actions of its edge, the first at the row's edge, each a slab with its icon
// above its label, `space.1` apart, `space.4` inside and at least the hit
// target wide, one hairline apart: neutral in `bg.inverse` and
// `text.inverse`, danger in `danger.solid` and `danger.contrast`, pressed in
// `danger.solidActive`. A press on a slab runs its action and closes the row.
// A tap on the open row's content closes it and is not a press on the row or
// its trailing control, and a drag moves it from where it is; a press
// elsewhere in the List, another row opening, and a scroll that moves the row
// close it. The trays are hidden from TalkBack, which has every action another
// way.
//
// Every action is reached without the gesture. TalkBack offers each enabled
// action, leading then trailing, as one of the row's custom actions. A long
// press on the row, a secondary button's press and the keyboard's context menu
// key open Menu's anchored panel on the row (`PMMenuPresentation`): from a
// press it opens at the press's point, as ContextMenu's does, and from the key
// under the row, aligned to its end. It lists every action, leading then
// trailing, with its disabled state and the danger tone; the long press's
// TalkBack label is `actionsLabel(title)`, "More
// actions for Ada Okafor" by default. There is no `more` control: the
// platform's own rows draw none. An item with actions is at least the hit
// target tall, and an item that is only read takes keyboard focus for its
// menu. An item with no action is drawn as it always was.
//
// The List is one node named by `label` that TalkBack reads as a list with its
// number of items, which the column counts as it lays them out. Each item
// carries the List's identity with `part=item`, and `interactive`, `current`
// and `actions` where they hold, and `swipe`, `leading` or `trailing`, while
// a tray shows, until it has closed, as the web's `data-swipe`.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.foundation.MutatePriority
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.AnchoredDraggableState
import androidx.compose.foundation.gestures.DraggableAnchors
import androidx.compose.foundation.gestures.animateTo
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.input.pointer.util.addPointerInputChange
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

/** Whether a List item draws the rule above it: inside a List, where items are separated. */
private val LocalListRuled = compositionLocalOf { false }

/** The List's rows with actions, so one shows its tray at a time; none for an item on its own. */
private val LocalListSwipes = compositionLocalOf<PMListSwipes?> { null }

object PMList : PMListRendering {
    @Composable
    override fun Render(props: PMListProps) {
        // The items the column laid out last, for the list's count.
        var counted by remember { mutableIntStateOf(0) }
        val items = counted
        val swipes = remember { PMListSwipes() }

        Layout(
            content = {
                CompositionLocalProvider(LocalListRuled provides true, LocalListSwipes provides swipes) {
                    props.children?.invoke()
                }
            },
            modifier = Modifier
                .pmMember("List")
                .semantics {
                    contentDescription = props.label
                    collectionInfo = CollectionInfo(rowCount = items, columnCount = 1)
                    isTraversalGroup = true
                }
                .fillMaxWidth()
                .clipToBounds()
                .onGloballyPositioned { swipes.list = it }
                // A press anywhere in the list outside the open row closes it, and goes on to
                // what it pressed: the press is watched, never taken.
                .pointerInput(swipes) {
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                        swipes.pressed(down.position)
                    }
                },
        ) { measurables, constraints ->
            if (counted != measurables.size) counted = measurables.size
            // One rule's thickness up, under the clip, so the first item's rule is hidden.
            val lift = PMGeometry.hairline.roundToPx()
            val placeables = measurables.map { it.measure(constraints.copy(minHeight = 0)) }
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else placeables.maxOfOrNull { it.width } ?: 0
            layout(width, maxOf(0, placeables.sumOf { it.height } - lift)) {
                var y = -lift
                for (placeable in placeables) {
                    placeable.placeRelative(0, y)
                    y += placeable.height
                }
            }
        }
    }

    /** One item: read, followed or picked, with the actions it offers. */
    @Composable
    override fun RenderItem(props: PMListItemProps) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val motion = theme.defaultMotion
        val uri = LocalUriHandler.current
        val href = props.href
        val select = props.onSelect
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
        val current = props.current == true && open != null
        val leadingActions = props.leadingActions.orEmpty()
        val trailingActions = props.trailingActions.orEmpty()
        val actions = leadingActions + trailingActions
        val hasActions = actions.isNotEmpty()
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val fill by animateColorAsState(
            when {
                current && hovered -> colors.selectionSurfaceHover.color
                current -> colors.selectionSurface.color
                hovered && open != null -> colors.bgSubtle.color
                else -> Color.Transparent
            },
            motion.easing.standard.tween(motion.duration.control),
            label = "item",
        )
        val scope = rememberCoroutineScope()
        val swipe = remember { PMListSwipe(scope) }
        swipe.spec = motion.spring.snappy.spec()
        val attributes = buildMap {
            put("part", "item")
            if (open != null) put("interactive", "true")
            if (current) put("current", "true")
            if (hasActions) put("actions", "true")
            swipe.edge?.let { put("swipe", if (it == PMSwipeEdge.Leading) "leading" else "trailing") }
        }
        val menuAttributes = mapOf("part" to "menu")
        val least = if (open != null || hasActions) maxOf(density.controlHeight.lg, density.hitTarget) else density.controlHeight.lg
        // The mark inside the item's edge at every system's offset: the box it
        // is drawn on is inset by the offset and the width, which is 0 where
        // the mark already lies inside.
        val ring = (theme.focus.offset + theme.focus.width).dp

        // The row's menu of actions, and the point it opens at: a press's, or the row's foot.
        var menuOpen by remember { mutableStateOf(false) }
        var menuAt by remember { mutableStateOf<IntOffset?>(null) }
        val showMenu: (IntOffset?) -> Unit = { at ->
            menuAt = at
            menuOpen = true
        }
        val swipes = LocalListSwipes.current
        if (hasActions && swipes != null) {
            LaunchedEffect(swipe, swipes) {
                snapshotFlow { swipe.state.targetValue }.collect { if (it != PMSwipeEdge.Closed) swipes.opened(swipe) }
            }
        }

        val row: @Composable () -> Unit = {
            Box(
                Modifier
                    .fillMaxWidth()
                    .then(if (hasActions) Modifier.pmListItemActions(swipe, showMenu) else Modifier)
                    .then(
                        if (open != null) {
                            // The click first, so the merged node carries the item's action. A
                            // trailing control is a clickable of its own, so it is not merged.
                            Modifier
                                .clickable(
                                    interactionSource = interaction,
                                    indication = null,
                                    role = if (href == null) Role.Button else null,
                                    onClick = open,
                                )
                                .semantics { if (current) selected = true }
                        } else if (hasActions) {
                            // An item that is only read takes keyboard focus for its menu.
                            Modifier.focusable(interactionSource = interaction).semantics(mergeDescendants = true) {}
                        } else {
                            Modifier.semantics(mergeDescendants = true) {}
                        },
                    )
                    .then(if (hasActions) Modifier.pmListItemSpoken(props, actions, showMenu) else Modifier)
                    .heightIn(min = least.dp),
                contentAlignment = Alignment.CenterStart,
            ) {
                if (open != null) {
                    PMPressLayer(
                        interaction,
                        (if (current) colors.selectionSurfaceHover else colors.bgSubtle).color,
                        Modifier.matchParentSize(),
                    )
                }
                if (open != null || hasActions) {
                    Box(Modifier.matchParentSize().padding(ring).pmFocusRing(focused, 0.dp))
                }
                PMListItemRow(
                    leading = props.leading,
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(space.s1)) {
                            Text(props.title, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                            props.description?.let { Text(it, style = theme.text.xs.textStyle, color = colors.textSecondary.color) }
                        }
                    },
                    meta = props.meta?.let { meta ->
                        {
                            Text(
                                meta,
                                style = theme.text.xs.textStyle,
                                color = colors.textSecondary.color,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    },
                    trailing = props.trailing,
                    edge = space.s4,
                    gap = space.s3,
                    measure = space.s10 * PMRecipe.listItemTextMeasure,
                )
                if (hasActions) {
                    PMMenuPresentation(
                        open = menuOpen,
                        entries = actions.map(::pmListMenuEntry),
                        anchored = true,
                        member = "List",
                        attributes = menuAttributes,
                        close = { menuOpen = false },
                        // From a press, the panel opens from the finger, as ContextMenu's does; from
                        // the key, under the row, aligned to its end.
                        align = if (menuAt != null) PMAnchorAlign.Start else PMAnchorAlign.End,
                        at = menuAt,
                        offset = if (menuAt != null) 0.dp else PMGeometry.anchorOffset,
                    )
                }
            }
        }

        Column(
            Modifier
                .pmMember("List", attributes)
                .semantics { isTraversalGroup = true }
                .fillMaxWidth()
                .background(fill),
        ) {
            if (LocalListRuled.current) PMRule(colors.borderSubtle)
            if (hasActions) {
                PMListSwipeRow(
                    swipe = swipe,
                    leading = pmTrayActions(leadingActions),
                    trailing = pmTrayActions(trailingActions),
                    content = row,
                )
            } else {
                row()
            }
        }
    }
}

/** Where a row's content rests: in its place, or moved off it to show one edge's tray. */
private enum class PMSwipeEdge { Closed, Leading, Trailing }

/**
 * One row's swipe: the content's anchors, closed and one per edge with an
 * enabled action at its tray's width (positive toward the row's end), and
 * where the row is in the root, so the List can tell a press outside it.
 */
private class PMListSwipe(private val scope: CoroutineScope) {
    val state = AnchoredDraggableState(PMSwipeEdge.Closed)

    /** The `list.swipe` spring, which a close settles on. */
    lateinit var spec: AnimationSpec<Float>

    /** The row's bounds in the root, and its top in the root when it was last placed. */
    var bounds: Rect = Rect.Zero
        private set
    private var top: Float? = null
    private var widths = -1 to -1

    /** The content's offset in pixels: positive toward the row's end. */
    val offset: Int get() = state.offset.takeUnless { it.isNaN() }?.roundToInt() ?: 0

    /** Whether a tray shows, or is about to: the content is off its place or on its way to an edge. */
    val shown: Boolean get() = offset != 0 || state.targetValue != PMSwipeEdge.Closed

    /**
     * The edge whose tray shows, the item's `swipe` attribute, until the tray
     * has closed: read in composition, it changes only when the edge does.
     */
    val edge: PMSwipeEdge? by derivedStateOf {
        when {
            offset > 0 -> PMSwipeEdge.Leading
            offset < 0 -> PMSwipeEdge.Trailing
            else -> state.targetValue.takeIf { it != PMSwipeEdge.Closed }
        }
    }

    /** Sets the anchors from the trays' widths, when they change. */
    fun anchor(leading: Int, trailing: Int) {
        if (widths == leading to trailing) return
        widths = leading to trailing
        state.updateAnchors(
            DraggableAnchors {
                PMSwipeEdge.Closed at 0f
                if (leading > 0) PMSwipeEdge.Leading at leading.toFloat()
                if (trailing > 0) PMSwipeEdge.Trailing at -trailing.toFloat()
            },
        )
    }

    /** Settles the content back in its place. */
    fun close() {
        if (!shown) return
        scope.launch { state.animateTo(PMSwipeEdge.Closed, spec) }
    }

    /**
     * Whether a drag by `delta`, positive toward the row's end, moves the
     * content: toward an edge whose tray it has not reached, or back toward
     * its place. A drag toward an edge with no enabled action moves nothing.
     */
    fun takes(delta: Float): Boolean {
        val anchors = state.anchors
        if (anchors.size < 2) return false
        val at = state.offset.takeUnless { it.isNaN() } ?: 0f
        return when {
            delta > 0f -> at < anchors.maxPosition()
            delta < 0f -> at > anchors.minPosition()
            else -> false
        }
    }

    /** Stops a settle under way, so a finger that catches the content moves it alone. */
    fun hold() {
        scope.launch(start = CoroutineStart.UNDISPATCHED) { state.anchoredDrag(MutatePriority.UserInput) { } }
    }

    /**
     * Settles the content after a release at `velocity`, in pixels a second
     * toward the row's end: open at the edge whose tray shows when it is
     * flung toward that tray faster than `fast`, or let go past
     * `SETTLE_PAST` of the tray's width and not flung back; closed otherwise.
     */
    fun settle(velocity: Float, fast: Float) {
        val at = state.offset.takeUnless { it.isNaN() } ?: 0f
        val edge = when {
            at > 0f -> PMSwipeEdge.Leading
            at < 0f -> PMSwipeEdge.Trailing
            else -> PMSwipeEdge.Closed
        }
        val target = if (edge == PMSwipeEdge.Closed) {
            PMSwipeEdge.Closed
        } else {
            val tray = abs(state.anchors.positionOf(edge))
            // The speed toward the tray that shows: the leading one shows toward the row's end.
            val toward = if (edge == PMSwipeEdge.Leading) velocity else -velocity
            val open = toward > fast || (toward >= -fast && abs(at) > tray * SETTLE_PAST)
            if (open) edge else PMSwipeEdge.Closed
        }
        scope.launch { state.animateTo(target, spec) }
    }

    /** Where the row is now; a row that moved while it showed a tray, as under a scroll, closes. */
    fun placed(coordinates: LayoutCoordinates) {
        bounds = coordinates.boundsInRoot()
        val now = bounds.top
        if (top != null && top != now && shown) close()
        top = now
    }
}

/** A List's rows with actions: the one whose tray shows, and the List's place, so a press outside that row closes it. */
private class PMListSwipes {
    private var open: PMListSwipe? = null
    var list: LayoutCoordinates? = null

    /** `swipe` shows a tray: the row that showed one before closes. */
    fun opened(swipe: PMListSwipe) {
        if (open !== swipe) open?.close()
        open = swipe
    }

    /** A press at `position` in the List: the open row closes unless the press is on it. */
    fun pressed(position: Offset) {
        val row = open ?: return
        val at = list?.takeIf { it.isAttached }?.localToRoot(position) ?: return
        if (!row.bounds.contains(at)) row.close()
    }
}

/** The actions a tray holds: the first three enabled ones of its edge. */
private fun pmTrayActions(actions: List<PMListItemAction>): List<PMListItemAction> =
    actions.filter { action -> action.disabled != true }.take(TRAY_MOST)

/** The most actions a tray holds, the web's `SWIPE_TRAY_MOST`. */
private const val TRAY_MOST = 3

/** The share of a tray's width past which a release settles open. */
private const val SETTLE_PAST = 0.5f

/** An action as Menu's command entry: its label, icon, tone and disabled state. */
private fun pmListMenuEntry(action: PMListItemAction): PMMenuEntry = PMMenuEntry.Item(
    PMMenuItemEntry(
        label = action.label,
        icon = action.icon,
        tone = if (action.tone == PMListItemActionTone.Danger) PMMenuItemEntryTone.Danger else null,
        disabled = action.disabled,
        onSelect = action.onSelect,
    ),
)

/** Runs `action`: the field being edited commits first, as before any press. */
private fun pmRun(action: PMListItemAction) {
    PMEditing.commit()
    action.onSelect()
}

/**
 * The gestures of a row with actions, on the part that takes the row's press:
 * a tap on an open row closes it and is taken, so neither the row nor its
 * trailing control is pressed, while a drag moves it from where it is; a long
 * press, or a secondary button's press, opens the menu at the press point; and
 * the keyboard's context menu key opens it at the row's foot.
 */
@Composable
private fun Modifier.pmListItemActions(swipe: PMListSwipe, showMenu: (IntOffset?) -> Unit): Modifier {
    val haptics = LocalHapticFeedback.current
    val show by rememberUpdatedState(showMenu)
    return this
        .pointerInput(swipe) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                if (!swipe.shown) return@awaitEachGesture
                // The row's press and its control's ignore a press that is already taken.
                down.consume()
                var moved = false
                while (true) {
                    val change = awaitPointerEvent(PointerEventPass.Initial).changes.firstOrNull { it.id == down.id } ?: break
                    if ((change.position - down.position).getDistance() > viewConfiguration.touchSlop) moved = true
                    if (!change.pressed) {
                        if (!moved) {
                            change.consume()
                            swipe.close()
                        }
                        break
                    }
                }
            }
        }
        .pointerInput(swipe) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                if (swipe.shown) return@awaitEachGesture
                val secondary = currentEvent.buttons.isSecondaryPressed
                if (secondary || pmHeld(down)) {
                    if (!secondary) haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    show(IntOffset(down.position.x.roundToInt(), down.position.y.roundToInt()))
                    // The rest of the gesture opened the menu, so the row does not also take it as a tap.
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

/**
 * What TalkBack offers on a row with actions: each enabled action, leading
 * then trailing, as one of the row's custom actions, and the long press that
 * opens the menu, named by `actionsLabel(title)`.
 */
@Composable
private fun Modifier.pmListItemSpoken(
    props: PMListItemProps,
    actions: List<PMListItemAction>,
    showMenu: (IntOffset?) -> Unit,
): Modifier {
    val strings = PMSpecDefault.strings
    val menuName = props.actionsLabel?.invoke(props.title) ?: strings.moreActionsFor(props.title)
    val spoken = actions.filter { action -> action.disabled != true }.map { action ->
        CustomAccessibilityAction(action.label) {
            pmRun(action)
            true
        }
    }
    return semantics {
        customActions = spoken
        onLongClick(label = menuName) {
            showMenu(null)
            true
        }
    }
}

/**
 * A row with actions: its `content`, moved by the swipe, and the tray of the
 * edge it uncovers beside it, at the row's height, cut at the row's edge. A
 * tray is placed only while its edge shows, so a closed row has none to draw,
 * press or read.
 */
@Composable
private fun PMListSwipeRow(
    swipe: PMListSwipe,
    leading: List<PMListItemAction>,
    trailing: List<PMListItemAction>,
    content: @Composable () -> Unit,
) {
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val run: (PMListItemAction) -> Unit = { action ->
        pmRun(action)
        swipe.close()
    }
    Layout(
        content = {
            Box(Modifier.layoutId(PMSwipeEdge.Closed)) { content() }
            if (leading.isNotEmpty()) Box(Modifier.layoutId(PMSwipeEdge.Leading)) { PMListTray(leading, PMSwipeEdge.Leading, run) }
            if (trailing.isNotEmpty()) Box(Modifier.layoutId(PMSwipeEdge.Trailing)) { PMListTray(trailing, PMSwipeEdge.Trailing, run) }
        },
        modifier = Modifier
            .fillMaxWidth()
            .onGloballyPositioned(swipe::placed)
            .clipToBounds()
            .then(if (leading.isNotEmpty() || trailing.isNotEmpty()) Modifier.pmListSwipeDrag(swipe, rtl) else Modifier),
    ) { measurables, constraints ->
        val row = measurables.first { it.layoutId == PMSwipeEdge.Closed }.measure(constraints)
        val tall = Constraints(minHeight = row.height, maxHeight = row.height)
        val lead = measurables.firstOrNull { it.layoutId == PMSwipeEdge.Leading }?.measure(tall)
        val trail = measurables.firstOrNull { it.layoutId == PMSwipeEdge.Trailing }?.measure(tall)
        swipe.anchor(lead?.width ?: 0, trail?.width ?: 0)
        layout(row.width, row.height) {
            val x = swipe.offset
            row.placeRelative(x, 0)
            if (x > 0) lead?.placeRelative(x - lead.width, 0)
            if (x < 0) trail?.placeRelative(row.width + x, 0)
        }
    }
}

/**
 * The swipe's drag. Past the touch slop, a horizontal drag is the row's only
 * where it moves the content (`PMListSwipe.takes`); a drag toward an edge with
 * no enabled action is left unconsumed, so a scroller that holds the row and
 * moves sideways takes it. Foundation's `anchoredDraggable` takes every
 * horizontal drag past the slop, whether or not its anchors let the content
 * move, so it is not used. The content follows the finger, never past its
 * trays, and a release settles it (`PMListSwipe.settle`), a fling being a
 * release faster than the platform's least fling speed. Right to left, a drag
 * toward the right is toward the row's start.
 */
private fun Modifier.pmListSwipeDrag(swipe: PMListSwipe, rtl: Boolean): Modifier = pointerInput(swipe, rtl) {
    val toEnd = if (rtl) -1f else 1f
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false)
        val tracker = VelocityTracker()
        tracker.addPointerInputChange(down)
        var over = 0f
        val start = awaitHorizontalTouchSlopOrCancellation(down.id) { change, overSlop ->
            if (swipe.takes(overSlop * toEnd)) {
                change.consume()
                over = overSlop
            }
        } ?: return@awaitEachGesture
        swipe.hold()
        tracker.addPointerInputChange(start)
        swipe.state.dispatchRawDelta(over * toEnd)
        val released = horizontalDrag(start.id) { change ->
            tracker.addPointerInputChange(change)
            swipe.state.dispatchRawDelta(change.positionChange().x * toEnd)
            change.consume()
        }
        val velocity = if (released) tracker.calculateVelocity().x * toEnd else 0f
        swipe.settle(velocity, viewConfiguration.minimumFlingVelocity)
    }
}

/**
 * One edge's tray: its actions as slabs of the row, one hairline apart, the
 * first at the row's edge. It is hidden from TalkBack, whose custom actions
 * and the row's menu hold every action; it carries the List's identity with
 * `part=tray` and its `edge`, the web's `data-swipe-tray`, and nothing else.
 */
@Composable
private fun PMListTray(actions: List<PMListItemAction>, edge: PMSwipeEdge, run: (PMListItemAction) -> Unit) {
    val identity = mapOf("part" to "tray", "edge" to if (edge == PMSwipeEdge.Leading) "leading" else "trailing")
    Row(
        Modifier
            .fillMaxHeight()
            .pmMember("List", identity)
            .clearAndSetSemantics {},
        horizontalArrangement = Arrangement.spacedBy(PMGeometry.hairline),
    ) {
        for (action in if (edge == PMSwipeEdge.Trailing) actions.asReversed() else actions) {
            key(action.id) { PMListTrayAction(action) { run(action) } }
        }
    }
}

/**
 * A tray's button: its icon at `md` above its label in `text.xs`, `space.1`
 * apart and `space.4` inside, at least the hit target wide. Neutral is the
 * inverse surface, danger the solid danger fill, which a press darkens.
 */
@Composable
private fun PMListTrayAction(action: PMListItemAction, onPress: () -> Unit) {
    val theme = PM.theme
    val density = theme.defaultDensity
    val colors = theme.colors
    val danger = action.tone == PMListItemActionTone.Danger
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val surface = when {
        danger && pressed -> colors.dangerSolidActive
        danger -> colors.dangerSolid
        else -> colors.bgInverse
    }.color
    val ink = (if (danger) colors.dangerContrast else colors.textInverse).color
    Column(
        Modifier
            .fillMaxHeight()
            .widthIn(min = maxOf(density.controlHeight.lg, density.hitTarget).dp)
            .clickable(interactionSource = interaction, indication = null, onClick = onPress)
            .background(surface)
            .padding(horizontal = density.spacing.s4),
        verticalArrangement = Arrangement.spacedBy(density.spacing.s1, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        action.icon?.let { PMIconView(it, PMControlSize.Md, tint = ink) }
        Text(action.label, style = theme.text.xs.textStyle, color = ink, maxLines = 1, softWrap = false)
    }
}

/**
 * An item's row: the leading mark, the text column, and the end, which is the
 * meta and the trailing part `gap` apart (`list.md`, "A row wraps"). The text
 * column asks for `measure`, and never more than three fifths of the row. Where
 * the row holds it beside the end, the end stands at the row's end and the text
 * takes what the others leave. Where it does not, the end goes to a line of its
 * own at the row's end and the text takes the whole first line beside the
 * leading mark, so a long meta never leaves the title a letter a line. The
 * leading mark and the end never shrink; a meta wider than the row ends in an
 * ellipsis. The text, the leading mark and the meta are `gap` from the row's top
 * and bottom and `edge` from its sides; the trailing part is `edge` from the
 * side only, so a trailing control as tall as the row does not grow it.
 */
@Composable
private fun PMListItemRow(
    leading: (@Composable () -> Unit)?,
    text: @Composable () -> Unit,
    meta: (@Composable () -> Unit)?,
    trailing: (@Composable () -> Unit)?,
    edge: Dp,
    gap: Dp,
    measure: Dp,
) {
    Layout(
        content = {
            Box(Modifier.layoutId("leading")) { leading?.invoke() }
            Box(Modifier.layoutId("text")) { text() }
            Box(Modifier.layoutId("meta")) { meta?.invoke() }
            Box(Modifier.layoutId("trailing"), contentAlignment = Alignment.Center) { trailing?.invoke() }
        },
        modifier = Modifier.fillMaxWidth(),
    ) { measurables, constraints ->
        val edgePx = edge.roundToPx()
        val gapPx = gap.roundToPx()
        fun part(id: String) = measurables.first { it.layoutId == id }
        val bounded = constraints.hasBoundedWidth
        val inner = if (bounded) maxOf(0, constraints.maxWidth - 2 * edgePx) else Constraints.Infinity
        val loose = Constraints(maxWidth = inner)
        val lead = if (leading != null) part("leading").measure(loose) else null
        val metaP = if (meta != null) part("meta").measure(loose) else null
        val trail = if (trailing != null) part("trailing").measure(loose) else null
        val endWidth = listOfNotNull(metaP, trail).let { ends -> ends.sumOf { it.width } + gapPx * maxOf(0, ends.size - 1) }
        val hasEnd = metaP != null || trail != null
        val textItem = part("text")
        val leadSpan = lead?.let { it.width + gapPx } ?: 0
        // With no width to fill, the text takes its own width and the end stands beside it.
        val room = if (bounded) inner - leadSpan else textItem.maxIntrinsicWidth(Constraints.Infinity) + if (hasEnd) endWidth + gapPx else 0
        val least = minOf(measure.roundToPx(), (inner * 0.6f).toInt())
        val beside = !hasEnd || !bounded || room - endWidth - gapPx >= least
        val textWidth = maxOf(0, if (beside && hasEnd) room - endWidth - gapPx else room)
        val textP = textItem.measure(Constraints.fixedWidth(textWidth))
        val padded = listOfNotNull(lead?.height, textP.height, if (beside) metaP?.height else null).max() + 2 * gapPx
        val first = if (beside) maxOf(padded, trail?.height ?: 0) else padded
        val second = if (beside) 0 else maxOf(metaP?.height ?: 0, trail?.height ?: 0) + gapPx
        val width = if (bounded) constraints.maxWidth else 2 * edgePx + leadSpan + room
        val height = maxOf(constraints.minHeight, first + second)
        layout(width, height) {
            val top = (height - first - second) / 2
            fun centre(placeable: Placeable, line: Int, lineTop: Int) = lineTop + (line - placeable.height) / 2
            var x = edgePx
            lead?.let {
                it.placeRelative(x, centre(it, first, top))
                x += it.width + gapPx
            }
            textP.placeRelative(x, centre(textP, first, top))
            // The end stands at the row's end, on the first line or on its own.
            var end = width - edgePx
            val endTop = if (beside) top else top + first
            val endLine = if (beside) first else second - gapPx
            trail?.let {
                end -= it.width
                it.placeRelative(end, centre(it, endLine, endTop))
                end -= gapPx
            }
            metaP?.let {
                end -= it.width
                it.placeRelative(end, centre(it, endLine, endTop))
            }
        }
    }
}

/**
 * List's states, from the spec's States table: items that are read, that
 * navigate, the current page's item, items that are picked, a trailing
 * control beside a trailing mark, a long title that wraps, and rows with
 * actions, which navigate or are only read. A row's trays are closed in every
 * entry, so the actions are reached through the row's custom actions and its
 * long press.
 */
object ListStates : PMStates {
    override val member = "List"

    private class Person(val name: String, val role: String, val seen: String, val href: String)

    private val people = listOf(
        Person("Ada Okafor", "Owner · signed in 2 minutes ago", "2m", "#ada-okafor"),
        Person("Bao Tran", "Member · signed in yesterday", "1d", "#bao-tran"),
        Person("Carmen Ruiz", "Member · invited, not yet signed in", "6d", "#carmen-ruiz"),
    )
    private const val longTitle = "ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042"

    /** A row's actions: a pin at its start, and an archive and a delete at its end. */
    private val pin = listOf(PMListItemAction(id = "pin", label = "Pin", icon = PMIconRole.Pinned, onSelect = {}))
    private val archiveAndDelete = listOf(
        PMListItemAction(id = "archive", label = "Archive", icon = PMIconRole.Archive, onSelect = {}),
        PMListItemAction(id = "delete", label = "Delete", icon = PMIconRole.Delete, tone = PMListItemActionTone.Danger, onSelect = {}),
    )
    private val resend = PMListItemAction(id = "resend", label = "Resend invitation", disabled = true, onSelect = {})

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("items that are read", expect = mapOf("label" to "Recent sign-ins")) {
                PMList(label = "Recent sign-ins") {
                    for (person in people) PMListItem(description = person.role, meta = person.seen, title = person.name)
                }
            },
            PMStateEntry("items that navigate", expect = mapOf("label" to "Members", "contains" to "List,Avatar")) {
                PMList(label = "Members") {
                    for (person in people) {
                        PMListItem(
                            description = person.role,
                            href = person.href,
                            leading = { PMAvatar(name = person.name) },
                            meta = person.seen,
                            title = person.name,
                        )
                    }
                }
            },
            PMStateEntry("the item of the open page is current", expect = mapOf("label" to "Members", "contains" to "List")) {
                PMList(label = "Members") {
                    people.forEachIndexed { index, person ->
                        PMListItem(current = index == 0, description = person.role, href = person.href, title = person.name)
                    }
                }
            },
            PMStateEntry("items that are picked", expect = mapOf("label" to "Accounts", "contains" to "List,Avatar")) {
                PMList(label = "Accounts") {
                    people.forEachIndexed { index, person ->
                        PMListItem(
                            current = index == 0,
                            description = person.role,
                            leading = { PMAvatar(name = person.name) },
                            onSelect = {},
                            title = person.name,
                        )
                    }
                }
            },
            // The Badge is part of its row's node, so the Button is the member found inside.
            PMStateEntry("a trailing control — it takes its own press", expect = mapOf("label" to "Invitations", "contains" to "Button")) {
                PMList(label = "Invitations") {
                    PMListItem(
                        description = "Invited as an owner",
                        href = "#ada-okafor",
                        title = "Ada Okafor",
                        trailing = { PMButton(label = "Resend", size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral) },
                    )
                    PMListItem(
                        description = "Invited as a member",
                        href = "#bao-tran",
                        title = "Bao Tran",
                        trailing = { PMBadge(children = "Expired", tone = PMBadgeTone.Warning) },
                    )
                }
            },
            PMStateEntry(
                "a long title and description — they wrap, so the list does not widen the page",
                expect = mapOf("label" to "Exports"),
            ) {
                PMList(label = "Exports") {
                    PMListItem(
                        description = "$longTitle.zip, requested by an administrator and kept for thirty days",
                        meta = "4.2 GB",
                        title = longTitle,
                    )
                }
            },
            PMStateEntry(
                "actions — a swipe shows an edge’s, and TalkBack and a long press list every row’s",
                expect = mapOf("label" to "Members", "contains" to "List,Avatar"),
            ) {
                PMList(label = "Members") {
                    people.forEachIndexed { index, person ->
                        PMListItem(
                            description = person.role,
                            href = person.href,
                            leading = { PMAvatar(name = person.name) },
                            leadingActions = pin,
                            meta = person.seen,
                            title = person.name,
                            trailingActions = if (index == 2) listOf(resend) + archiveAndDelete else archiveAndDelete,
                        )
                    }
                }
            },
            PMStateEntry(
                "items that are read, with actions — each row takes focus for its menu",
                expect = mapOf("label" to "Notifications"),
            ) {
                PMList(label = "Notifications") {
                    PMListItem(description = "production · 4 services", meta = "2m", title = "Deploy finished", trailingActions = archiveAndDelete)
                    PMListItem(
                        description = "Northwind Traders · €1,240.00",
                        meta = "1h",
                        title = "Invoice paid",
                        trailingActions = archiveAndDelete,
                    )
                }
            },
        )
}
