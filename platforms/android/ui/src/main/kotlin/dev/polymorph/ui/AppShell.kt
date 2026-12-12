// AppShell (`design/archetypes/app-shell.md`): the application's frame around
// its router, never a screen. On Android it is the platform's own frame:
//
// - **Below a 48rem window** (a phone), the web's drawer breakpoint: the
//   topbar carries a `menu` button that opens the rail as Material's modal
//   navigation drawer over the content. On a phone the rail never collapses,
//   so every item keeps its visible label (the platform map's note). The
//   drawer closes when the page changes (`transitionKey`).
// - **From 48rem** (a tablet): the rail beside the content at the shell's rail
//   width, with its collapse toggle in its head; `collapsed`, controlled or
//   not, narrows it to the collapsed width, and the toggle reports through
//   `onCollapsedChange`.
//
// - **The bar on a phone** (`compactNavigation: bar`, below 48rem): Material's
//   `NavigationBar` at the frame's foot, in place of the drawer, inside the
//   pairing's Material bridge, on `shell.topbar.bg` with the topbar's border
//   along its top edge. The shell composes `sidebar` in the bar's row, where
//   each NavItem is a `NavigationBarItem`: its glyph with its `end` at the
//   glyph's top, past its centre, as the recipe places a count, its label in
//   `text.xs` at the system's label weight (`theme.labelWeight`) on one line, Material's indicator in `selection.bg` behind the
//   current glyph, `Role.Tab` with its selected state. The NavItems count themselves as they are composed: a
//   rail of more than five (`PMRecipe.appShellBarMost`), or one with a
//   `sidebarFooter`, is the drawer, so a phone loses no destination.
//
// `PMAppShellNavItem` is a row of the rail, the web's `AppShell.NavItem`:
// start-aligned, its glyph in `text.muted`, its label in `text.sm`
// `text.secondary` at the system's label weight (`theme.labelWeight`) on one line, and its `end`, `space.3` apart and `space.3`
// in, the medium control height tall inside the hit target, on `radius.md`.
// Under the pointer it is `text.primary` on `bg.surface`; the current item is
// `selection.text` on `selection.bg`, and selected. A press runs `onSelect`,
// then `onNavigate` with the `href`, or opens the `href` through
// `LocalUriHandler`; a row with no `href` is a button.
//
// In a collapsed rail, which keeps `space.2` at its sides as the web's does, a
// NavItem draws its glyph alone, centred, in a fill `space.2` in from the
// rail's edges, and takes touches over the rail's whole width. A row with no
// icon draws its label's initials there, by Avatar's rule. Its label is
// its content description, so TalkBack names it as it does in the open rail,
// and its `end` stays in the tree, read after the name and not drawn: the
// web's visually hidden label and `end`. The web's tooltip on a collapsed item
// is for a pointer and is not drawn (the platform map's note).
//
// AppShell keeps the app's content clear of the system bars and a display
// cutout, in an app drawn edge to edge (the default from API 35): the topbar's
// surface reaches under the status bar and its slots start below it, the rail
// keeps clear of the bars at its edges, the drawer is Material's, which pads
// for them, and the content region keeps clear of the navigation bar, or,
// with the bar on a phone, Material's bar does. A page inside pads for the
// on-screen keyboard only: the shell consumes what it padded, and the bar's
// height, so a page's keyboard padding is what the keyboard covers above the
// frame's foot. The banner's row takes the top inset when there is a banner.
//
// The page draws its title, and the topbar holds the app's slots and the
// phone's menu button. A topbar with neither, on a tablet or on a phone with
// the bar, is not drawn.
//
// `navigation`, which lays the web's rail along the top of a wide window,
// draws nothing here: Material has no bar of first-level destinations for one
// composable the app passes, so both frames are drawn whatever it says
// (`undrawn.ts`). Nor does `resizable`, which draws a handle on the web's
// rail: a Material navigation rail or drawer has a fixed width, so the rail
// keeps the shell's rail width and folds through its toggle.
//
// The regions take the shell's tokens: the topbar `space.7 + space.6` tall on
// `shell.topbar.bg` with its border and the raised shadow, the rail on
// `shell.rail.bg` with its border, the content on the app background. The
// sidebar's navigation is the app's content (`sidebar`), drawn in the rail;
// `contentLayout: page` puts the children in a bounded, centred reading
// column. `dock` floats over the content's foot and the content leaves room
// for it. `pending` draws the accent ribbon along the content's top, growing
// over the ambient period, and a new `transitionKey` fades the content in
// without replacing it.
//
// `banner` is a row of its own above either frame, as wide as the window. On a
// phone it is the first row of the drawer's content, so the drawer and its
// scrim open over it, as Material's drawer covers a top app bar. On a tablet
// the rail and the topbar start under it. The frame is shorter by the banner's
// height, and nothing scrolls under it. The row takes the top and side
// safe-drawing insets, as Material's top app bar does, so the notice is clear
// of the status bar and a display cutout in an app drawn edge to edge. The
// slot draws the content the app passes, and its node carries the shell's
// identity with `part=banner`.
//
// `messages` is the opaque `PMUnsupportedAppShellMessages` (an inline object
// type the contract cannot write), so the controls' names are the spec's
// English defaults, which an app translates through `LocalPMStrings`. The skip
// link is a keyboard affordance of the web's document, with no counterpart in
// an Android window.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import kotlinx.coroutines.launch

/** Which frame an AppShell draws. */
enum class PMShellLayout(val value: String) { Stack("stack"), Split("split") }

/**
 * The AppShell frame to draw regardless of the window, for a fixture or a
 * preview; null follows the window's width.
 */
val LocalPMShellLayout = compositionLocalOf<PMShellLayout?> { null }

/** Whether a phone's drawer starts open: a fixture's way to draw it. */
internal val LocalPMShellDrawerOpen = compositionLocalOf { false }

/** The bar's row, where a NavItem is an item of the bar on a phone; null in the rail. */
private val LocalPMShellBar = compositionLocalOf<RowScope?> { null }

/** The NavItems the rail holds, which each adds itself to while it is composed. */
private val LocalPMShellItems = compositionLocalOf<SnapshotStateList<Any>?> { null }

/** Whether the rail a NavItem is drawn in is collapsed, so the item draws its glyph alone. */
private val LocalPMShellCollapsed = compositionLocalOf { false }

object PMAppShell : PMAppShellRendering {
    @Composable
    override fun Render(props: PMAppShellProps) {
        val theme = PM.theme
        val window = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.width.toDp() }
        val layout = LocalPMShellLayout.current
            ?: if (window < PMRecipe.appShellDrawerBelow) PMShellLayout.Stack else PMShellLayout.Split
        var own by remember { mutableStateOf<Boolean?>(null) }
        val collapsed = props.collapsed ?: own ?: props.defaultCollapsed ?: false
        val setCollapsed: (Boolean) -> Unit = { next ->
            if (props.collapsed == null) own = next
            props.onCollapsedChange?.invoke(next)
        }
        // The bar on a phone: a foot has no place in it, and it holds one to five destinations.
        // Until the NavItems have counted themselves, in the first frame, the rail is taken to fit.
        val items = remember { mutableStateListOf<Any>() }
        var counted by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) { counted = true }
        val fits = !counted || items.size in 1..PMRecipe.appShellBarMost
        val bar = layout == PMShellLayout.Stack && fits &&
            props.compactNavigation == PMAppShellCompactNavigation.Bar && props.sidebarFooter == null
        val attributes = buildMap {
            put("layout", layout.value)
            put("content", (props.contentLayout ?: PMAppShellContentLayout.Full).value)
            if (collapsed && layout == PMShellLayout.Split) put("collapsed", "true")
            if (props.pending == true) put("pending", "true")
            if (bar) put("bar", "true")
        }
        val root = Modifier.pmMember("AppShell", attributes).fillMaxSize().background(theme.colors.bgApp.color)

        CompositionLocalProvider(LocalPMShellItems provides items) {
            Frame(props, layout, bar, collapsed, setCollapsed, root)
        }
    }

    @Composable
    private fun Frame(
        props: PMAppShellProps,
        layout: PMShellLayout,
        bar: Boolean,
        collapsed: Boolean,
        setCollapsed: (Boolean) -> Unit,
        root: Modifier,
    ) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        when {
            bar -> PMMaterialTheme {
                // The bar pads for the navigation bar itself, so what it covers at the foot is its
                // own height, which the content consumes for the page's keyboard padding.
                var foot by remember { mutableIntStateOf(0) }
                val topbar = holdsSlots(props)
                Column(root) {
                    Banner(props)
                    if (topbar) Topbar(props, withTop(props, true, WindowInsetsSides.Horizontal), menu = null)
                    Content(
                        props,
                        Modifier
                            .weight(1f)
                            .consumeWindowInsets(PaddingValues(bottom = with(LocalDensity.current) { foot.toDp() }))
                            .windowInsetsPadding(
                                frameInsets.only(withTop(props, !topbar, WindowInsetsSides.Horizontal)),
                            ),
                    )
                    Bar(props, Modifier.onSizeChanged { foot = it.height })
                }
            }
            layout == PMShellLayout.Stack -> PMMaterialTheme {
                val drawer = rememberDrawerState(if (LocalPMShellDrawerOpen.current) DrawerValue.Open else DrawerValue.Closed)
                val scope = rememberCoroutineScope()
                // A new page closes the drawer; the first one leaves it as it starts.
                var shown by remember { mutableStateOf(props.transitionKey) }
                LaunchedEffect(props.transitionKey) {
                    if (props.transitionKey != shown) {
                        shown = props.transitionKey
                        drawer.close()
                    }
                }
                ModalNavigationDrawer(
                    modifier = root,
                    drawerState = drawer,
                    // The scrim is `bg.scrim`, its alpha included, not Material's.
                    scrimColor = theme.colors.bgScrim.color,
                    drawerContent = {
                        // The drawer is the rail, at the rail's width. The sheet
                        // given the drawer's state is the one that registers
                        // Back, which closes the drawer; `ModalNavigationDrawer`
                        // registers none, so without it Back leaves the screen.
                        ModalDrawerSheet(
                            drawerState = drawer,
                            modifier = Modifier.width(space.s10 * PMRecipe.appShellRailWidth + space.s7),
                            drawerShape = RoundedCornerShape(topEnd = theme.radius.surface.dp, bottomEnd = theme.radius.surface.dp),
                            drawerContainerColor = theme.shell.railBg.color,
                            drawerTonalElevation = 0.dp,
                        ) { Rail(props, collapsed = false, toggle = null) }
                    },
                ) {
                    Column(Modifier.fillMaxSize()) {
                        Banner(props)
                        Topbar(props, withTop(props, true, WindowInsetsSides.Horizontal)) {
                            PMButton(
                                icon = PMIconRole.Menu,
                                iconOnly = true,
                                label = PMSpecDefault.strings.openNavigation,
                                onClick = { scope.launch { drawer.open() } },
                                size = PMControlSize.Sm,
                                appearance = PMButtonAppearance.GhostNeutral,
                            )
                        }
                        Content(
                            props,
                            Modifier
                                .weight(1f)
                                .windowInsetsPadding(frameInsets.only(WindowInsetsSides.Bottom + WindowInsetsSides.Horizontal)),
                        )
                    }
                }
            }
            else -> {
                val railBorder = theme.shell.railBorder.color
                val width by animateDpAsState(
                    if (collapsed) {
                        space.s7 * PMRecipe.appShellRailCollapsedWidth + space.s5
                    } else {
                        space.s10 * PMRecipe.appShellRailWidth + space.s7
                    },
                    theme.defaultMotion.easing.standard.tween(theme.defaultMotion.duration.surface),
                    label = "rail",
                )
                Column(root) {
                    Banner(props)
                    Row(Modifier.weight(1f).fillMaxWidth()) {
                        Box(
                            Modifier
                                .width(width)
                                .fillMaxHeight()
                                .clipToBounds()
                                .background(theme.shell.railBg.color)
                                .drawBehind {
                                    // The rail's end edge: the right in a left-to-right layout, the left in a right-to-left one.
                                    val line = PMGeometry.hairline.toPx()
                                    val x = if (layoutDirection == LayoutDirection.Rtl) 0f else size.width - line
                                    drawRect(railBorder, topLeft = Offset(x, 0f), size = Size(line, size.height))
                                },
                        ) {
                            Box(Modifier.windowInsetsPadding(frameInsets.only(withTop(props, true, WindowInsetsSides.Start + WindowInsetsSides.Bottom)))) {
                                Rail(props, collapsed, toggle = { setCollapsed(!collapsed) })
                            }
                        }
                        val topbar = holdsSlots(props)
                        Column(Modifier.weight(1f).fillMaxHeight()) {
                            if (topbar) Topbar(props, withTop(props, true, WindowInsetsSides.End), menu = null)
                            Content(
                                props,
                                Modifier
                                    .weight(1f)
                                    .windowInsetsPadding(
                                        frameInsets.only(withTop(props, !topbar, WindowInsetsSides.End + WindowInsetsSides.Bottom)),
                                    ),
                            )
                        }
                    }
                }
            }
        }
    }

    /**
     * The bar on a phone: Material's navigation bar, on the topbar's surface
     * with its border along the top edge, whose row the NavItems are drawn in.
     */
    @Composable
    private fun Bar(props: PMAppShellProps, modifier: Modifier) {
        val theme = PM.theme
        val border = theme.shell.topbarBorder.color
        NavigationBar(
            modifier = modifier.drawBehind {
                drawRect(border, topLeft = Offset.Zero, size = Size(size.width, PMGeometry.hairline.toPx()))
            },
            containerColor = theme.shell.topbarBg.color,
            contentColor = theme.colors.textSecondary.color,
            tonalElevation = 0.dp,
        ) {
            CompositionLocalProvider(LocalPMShellBar provides this) { props.sidebar() }
        }
    }

    /** A row of the rail, or an item of the bar on a phone. */
    @Composable
    override fun RenderNavItem(props: PMAppShellNavItemProps) {
        LocalPMShellItems.current?.let { items ->
            DisposableEffect(items) {
                val token = Any()
                items.add(token)
                onDispose { items.remove(token) }
            }
        }
        val uri = LocalUriHandler.current
        val href = props.href
        val press = {
            props.onSelect?.invoke()
            if (href != null) {
                val route = props.onNavigate
                if (route != null) route(href) else uri.pmOpen(href)
            }
        }
        val bar = LocalPMShellBar.current
        if (bar != null) with(bar) { BarItem(props, press) } else RailItem(props, press)
    }

    /** A NavItem in the bar on a phone: Material's item, its `end` the glyph's badge. */
    @Composable
    private fun RowScope.BarItem(props: PMAppShellNavItemProps, press: () -> Unit) {
        val theme = PM.theme
        val colors = theme.colors
        val current = props.current == true
        // The bar is inside the bridge already. The item says so where it is written, and the
        // bridge adds no layout, so the item stays a cell of the bar's row.
        PMMaterialTheme {
            NavigationBarItem(
                selected = current,
                onClick = press,
                icon = {
                    val end = props.end
                    if (end != null) {
                        PMBarGlyph(props.icon, end)
                    } else {
                        props.icon?.let { PMIconView(it) }
                    }
                },
                modifier = Modifier.pmMember("AppShell", navItemAttributes(current)),
                label = {
                    Text(props.label, style = theme.text.xs.label(theme).textStyle, maxLines = 1, overflow = TextOverflow.Ellipsis)
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = colors.selectionText.color,
                    selectedTextColor = colors.textPrimary.color,
                    indicatorColor = colors.selectionBg.color,
                    unselectedIconColor = colors.textMuted.color,
                    unselectedTextColor = colors.textSecondary.color,
                ),
            )
        }
    }

    /**
     * A bar item's glyph and its `end`, where the recipe puts a count or a dot: the end's top
     * at the glyph's top, its start `space.1` past the glyph's centre, growing toward the end
     * edge and down. Material's `BadgedBox` centres a badge on the glyph's top end corner, which
     * suits its own small badge; a Badge is taller, covered most of the glyph and, at a large
     * font scale, rose past the bar's top edge. The glyph alone sets the size, as in a
     * `BadgedBox`, so the item's indicator and label do not move.
     */
    @Composable
    private fun PMBarGlyph(icon: PMIconRole?, end: PMContent) {
        val step = PM.theme.defaultDensity.spacing.s1
        Layout(
            content = {
                Box { icon?.let { PMIconView(it) } }
                Box { end() }
            },
        ) { measurables, constraints ->
            val glyph = measurables[0].measure(constraints.copy(minWidth = 0, minHeight = 0))
            val badge = measurables[1].measure(Constraints())
            layout(glyph.width, glyph.height) {
                glyph.placeRelative(0, 0)
                badge.placeRelative(glyph.width / 2 + step.roundToPx(), 0)
            }
        }
    }

    /** A NavItem in the rail: start-aligned, the selection on the current one. */
    @Composable
    private fun RailItem(props: PMAppShellNavItemProps, press: () -> Unit) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val motion = theme.defaultMotion
        val current = props.current == true
        val collapsed = LocalPMShellCollapsed.current
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val pressed by interaction.collectIsPressedAsState()
        val focused by interaction.collectIsFocusedAsState()
        val active = !current && hovered
        val spec = motion.easing.standard.tween<Color>(motion.duration.control)
        val fill by animateColorAsState(
            when {
                current -> colors.selectionBg.color
                active -> colors.bgSurface.color
                else -> Color.Transparent
            },
            spec,
            label = "fill",
        )
        val label by animateColorAsState(
            when {
                current -> colors.selectionText.color
                active -> colors.textPrimary.color
                else -> colors.textSecondary.color
            },
            spec,
            label = "label",
        )
        val glyph by animateColorAsState(
            when {
                current -> colors.selectionText.color
                active -> colors.textSecondary.color
                else -> colors.textMuted.color
            },
            spec,
            label = "glyph",
        )
        // Collapsed, the row reaches over the rail's `space.2` sides, so it takes touches over the
        // rail's whole width, and draws its fill inside them, where the web's collapsed item is.
        val side = if (collapsed) space.s2 else 0.dp
        Row(
            Modifier
                .overhang(side)
                .pmMember("AppShell", navItemAttributes(current))
                .fillMaxWidth()
                // The click first, so the merged node keeps the row's action.
                .clickable(
                    interactionSource = interaction,
                    indication = null,
                    role = if (props.href == null) Role.Button else null,
                    onClick = press,
                )
                .semantics {
                    if (current) selected = true
                    // The label a collapsed rail does not draw stays the item's name.
                    if (collapsed) contentDescription = props.label
                }
                .pmHitTarget()
                .padding(horizontal = side)
                .pmPressFeedback(pressed && !current)
                .pmFocusRing(focused, theme.radius.md.dp, onFill = if (current) label else null)
                .clip(theme.rounded(theme.radius.md))
                .background(fill)
                .heightIn(min = density.controlHeight.md.dp)
                .padding(horizontal = if (collapsed) 0.dp else space.s3),
            horizontalArrangement = if (collapsed) Arrangement.Center else Arrangement.spacedBy(space.s3),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val icon = props.icon
            if (icon != null) {
                PMIconView(icon, tint = glyph)
            } else if (collapsed) {
                // A row with no icon draws its label's initials in a collapsed rail, by Avatar's
                // rule, so it is not an empty tile. The label already names the row, so the
                // initials are left out of its semantics.
                Text(
                    PMAvatar.initials(props.label),
                    style = theme.text.xs.textStyle,
                    color = glyph,
                    maxLines = 1,
                    modifier = Modifier.clearAndSetSemantics {},
                )
            }
            if (collapsed) {
                props.end?.let { end -> Unseen(end) }
            } else {
                Text(
                    props.label,
                    style = theme.text.sm.label(theme).textStyle,
                    color = label,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                props.end?.invoke()
            }
        }
    }

    /**
     * Lays the rest of the chain out `side` wider at each end than the room it is given, and
     * takes only that room: the web's negative inline margin.
     */
    private fun Modifier.overhang(side: Dp): Modifier = if (side == 0.dp) {
        this
    } else {
        layout { measurable, constraints ->
            val reach = side.roundToPx()
            val placeable = measurable.measure(constraints.offset(horizontal = 2 * reach))
            layout((placeable.width - 2 * reach).coerceAtLeast(0), placeable.height) { placeable.placeRelative(-reach, 0) }
        }
    }

    /**
     * Words read and not drawn, the web's visually hidden class: `content` takes no room in the
     * row and is one pixel square inside, because Android leaves a node with no size out of the
     * accessibility tree, and it draws nothing.
     */
    @Composable
    private fun Unseen(content: PMContent) {
        Box(
            Modifier
                .layout { measurable, _ ->
                    val pixel = measurable.measure(Constraints.fixed(1, 1))
                    layout(0, 0) { pixel.placeRelative(0, 0) }
                }
                .drawWithContent {},
        ) { content() }
    }

    private fun navItemAttributes(current: Boolean) = buildMap {
        put("part", "navItem")
        if (current) put("current", "true")
    }

    /**
     * The banner's row: the app's notice across the frame, above the rail and
     * the topbar, inside the top and side safe-drawing insets.
     */
    @Composable
    private fun Banner(props: PMAppShellProps) {
        val banner = props.banner ?: return
        Box(
            Modifier
                .fillMaxWidth()
                .pmMember("AppShell", mapOf("part" to "banner"))
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)),
        ) { banner() }
    }

    /**
     * The rail: its head (the brand and, on a tablet, the collapse toggle), the
     * app's navigation, and its footer, on the rail's surface.
     */
    @Composable
    private fun Rail(props: PMAppShellProps, collapsed: Boolean, toggle: (() -> Unit)?) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val strings = PMSpecDefault.strings
        Column(
            Modifier
                .fillMaxHeight()
                .semantics {
                    contentDescription = strings.primaryNavigation
                    isTraversalGroup = true
                }
                .padding(horizontal = if (collapsed) space.s2 else space.s4, vertical = space.s4),
            verticalArrangement = Arrangement.spacedBy(space.s2),
        ) {
            Head {
                props.brand?.let { brand ->
                    if (!collapsed) Box(Modifier.layoutId(BrandSlot).padding(horizontal = space.s3)) { brand() }
                }
                toggle?.let {
                    PMButton(
                        icon = if (collapsed) PMIconRole.Next else PMIconRole.Previous,
                        iconOnly = true,
                        label = if (collapsed) strings.expandSidebar else strings.collapseSidebar,
                        onClick = it,
                        size = PMControlSize.Sm,
                        appearance = PMButtonAppearance.GhostNeutral,
                    )
                }
            }
            CompositionLocalProvider(LocalPMShellCollapsed provides collapsed) {
                Column(
                    Modifier.weight(1f).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(space.s2),
                ) { props.sidebar() }
                props.sidebarFooter?.invoke()
            }
        }
    }

    /** The layout id of the brand in the rail's head. */
    private object BrandSlot

    /**
     * The rail's head: the brand, taking the room beside the collapse toggle,
     * and the toggle at the end (at the start with no brand), centred on a
     * line at least the topbar's height. A brand wider than that room (a long wordmark, a large font
     * scale) takes a line of its own, the toggle at the end of the line under
     * it, as a folded head stacks its mark over the toggle, so the brand is
     * drawn whole rather than cut.
     */
    @Composable
    private fun Head(content: @Composable () -> Unit) {
        val space = PM.theme.defaultDensity.spacing
        Layout(content, Modifier.fillMaxWidth()) { measurables, constraints ->
            val width = constraints.maxWidth
            val line = (space.s7 + space.s6).roundToPx()
            val gap = space.s2.roundToPx()
            val loose = constraints.copy(minWidth = 0, minHeight = 0)
            val brand = measurables.firstOrNull { it.layoutId == BrandSlot }
            val toggle = measurables.firstOrNull { it.layoutId != BrandSlot }?.measure(loose)
            val room = width - (toggle?.let { it.width + gap } ?: 0)
            val beside = brand == null || toggle == null || brand.maxIntrinsicWidth(Constraints.Infinity) <= room
            val brandPlaced = brand?.measure(loose.copy(minWidth = if (beside) room.coerceAtLeast(0) else 0, maxWidth = if (beside) room.coerceAtLeast(0) else width))
            val first = maxOf(line, brandPlaced?.height ?: 0, if (beside) toggle?.height ?: 0 else 0)
            val height = if (beside) first else first + gap + toggle.height
            layout(width, height) {
                brandPlaced?.placeRelative(0, (first - brandPlaced.height) / 2)
                toggle?.let {
                    // With no brand beside it (a folded rail, a rail with no brand) the toggle starts the head.
                    val x = if (brandPlaced == null) 0 else width - it.width
                    it.placeRelative(x, if (beside) (first - it.height) / 2 else first + gap)
                }
            }
        }
    }

    /**
     * The system bars and a display cutout: what the frame keeps the app's
     * content clear of. The on-screen keyboard is the page's to pad for.
     */
    private val frameInsets: WindowInsets
        @Composable get() = WindowInsets.systemBars.union(WindowInsets.displayCutout)

    /**
     * `sides`, and the top unless the banner's row has taken it: the row pads
     * for the status bar, and the frame under it does not pad for it again.
     */
    private fun withTop(props: PMAppShellProps, top: Boolean, sides: WindowInsetsSides): WindowInsetsSides =
        if (top && props.banner == null) WindowInsetsSides.Top + sides else sides

    /**
     * Whether the topbar holds a slot. The page draws its title, so a topbar
     * with no slot and no menu button would hold nothing, and it is not drawn.
     */
    private fun holdsSlots(props: PMAppShellProps) = props.topbar?.leading != null || props.topbar?.trailing != null

    /** The topbar: the menu button (a phone's), then the leading and trailing slots at its two ends. */
    @Composable
    private fun Topbar(props: PMAppShellProps, sides: WindowInsetsSides, menu: PMContent?) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val border = theme.shell.topbarBorder.color
        Row(
            Modifier
                .fillMaxWidth()
                .pmShadow(theme.shadows.raised, RectangleShape)
                .background(theme.shell.topbarBg.color)
                .drawBehind {
                    val line = PMGeometry.hairline.toPx()
                    drawRect(border, topLeft = Offset(0f, size.height - line), size = Size(size.width, line))
                }
                // The surface reaches under the status bar and the cutout; the slots start below.
                .windowInsetsPadding(frameInsets.only(sides))
                .height(space.s7 + space.s6)
                .padding(horizontal = space.s6),
            horizontalArrangement = Arrangement.spacedBy(space.s3),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            menu?.invoke()
            Box(Modifier.weight(1f)) { props.topbar?.leading?.invoke() }
            props.topbar?.trailing?.invoke()
        }
    }

    /**
     * The content region: the children (in a reading column for `page`), the
     * pending ribbon, the dock and the arrival fade.
     */
    @Composable
    private fun Content(props: PMAppShellProps, modifier: Modifier) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val motion = theme.defaultMotion
        val arrival = remember { Animatable(1f) }
        var dock by remember { mutableIntStateOf(0) }
        LaunchedEffect(props.transitionKey) {
            if (props.transitionKey != null && motion.duration.surface > 0) {
                arrival.snapTo(0f)
                arrival.animateTo(1f, motion.easing.enter.tween(motion.duration.surface))
            }
        }
        Box(modifier.fillMaxWidth().background(theme.colors.bgApp.color).clipToBounds()) {
            Box(
                Modifier
                    .fillMaxSize()
                    .padding(bottom = with(LocalDensity.current) { dock.toDp() })
                    .alpha(arrival.value),
            ) {
                if (props.contentLayout == PMAppShellContentLayout.Page) {
                    Box(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                        PMPageColumn(
                            wide = space.s8 to space.s8,
                            narrow = space.s6 to space.s6,
                            maxWidth = space.s10 * PMRecipe.appShellReadingMeasure,
                            breakpoint = PMRecipe.pageNarrowBelow,
                        ) { Column { props.children() } }
                    }
                } else {
                    props.children()
                }
            }
            if (props.pending == true) PMPageRibbon(Modifier.align(Alignment.TopStart))
            props.dock?.let { content ->
                Box(
                    Modifier
                        .align(Alignment.BottomCenter)
                        .onSizeChanged { dock = it.height }
                        .padding(start = space.s6, end = space.s6, bottom = space.s5),
                ) { content() }
            }
        }
    }
}

/**
 * AppShell's states: the phone's frame with each content layout, pending, a
 * dock and the drawer open, the tablet's frame, open and collapsed, and
 * collapsed with a NavItem in the rail's footer, laid out at a tablet's width,
 * and the phone's frame with a banner.
 */
object AppShellStates : PMStates {
    override val member = "AppShell"

    private val pages = listOf("Inbox" to PMIconRole.Inbox, "Customers" to PMIconRole.Team, "Reports" to PMIconRole.Document)
    private val more = listOf("Archive" to PMIconRole.Archive, "Schedule" to PMIconRole.Calendar, "Settings" to PMIconRole.Settings)
    private const val title = "Inbox"
    private const val body = "Every ticket waiting for a reply."
    private const val notice = "Your trial ends in 3 days."

    /** The notice in the `banner` slot: a warning Banner with the way out. */
    @Composable
    private fun Notice() {
        PMBanner(
            action = { PMButton(label = "Upgrade plan", size = PMControlSize.Sm, appearance = PMButtonAppearance.SoftAccent) },
            tone = PMBannerTone.Warning,
        ) { Text(notice) }
    }

    @Composable
    private fun Shell(
        banner: PMContent? = null,
        pending: Boolean? = null,
        layout: PMAppShellContentLayout? = null,
        dock: PMContent? = null,
        collapsed: Boolean? = null,
        compact: PMAppShellCompactNavigation? = null,
        rail: List<Pair<String, PMIconRole>> = pages,
        footer: PMContent? = null,
    ) {
        PMAppShell(
            banner = banner,
            brand = { PMHeading(children = "Relay", level = PMHeadingLevel.Level4) },
            compactNavigation = compact,
            contentLayout = layout,
            defaultCollapsed = collapsed,
            dock = dock,
            pending = pending,
            sidebarFooter = footer,
            sidebar = {
                rail.forEachIndexed { index, (label, icon) ->
                    PMAppShellNavItem(
                        current = index == 0,
                        end = if (index == 0) ({ PMBadge(children = "12") }) else null,
                        href = "#${label.lowercase()}",
                        icon = icon,
                        label = label,
                    )
                }
            },
            topbar = PMAppShellTopbar(
                trailing = {
                    PMButton(
                        icon = PMIconRole.User,
                        iconOnly = true,
                        label = "Account",
                        size = PMControlSize.Sm,
                        appearance = PMButtonAppearance.GhostNeutral,
                    )
                },
            ),
        ) {
            PMStack(gap = PMSpaceStep.S2, p = if (layout == PMAppShellContentLayout.Page) null else PMSpaceStep.S6) {
                PMHeading(children = title)
                PMText(tone = PMTextTone.Secondary) { Text(body) }
            }
        }
    }

    @Composable
    private fun Tablet(collapsed: Boolean, footer: PMContent? = null) {
        CompositionLocalProvider(LocalPMShellLayout provides PMShellLayout.Split) {
            PMFixtureWidth(PMGeometry.compactWidth) {
                Box(Modifier.height(PMGeometry.compactWidth * TABLET_ASPECT)) { Shell(collapsed = collapsed, footer = footer) }
            }
        }
    }

    /** A tablet's height for its width, landscape: geometry for the fixture's frame. */
    private const val TABLET_ASPECT = 0.75f

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("full content", expect = mapOf("layout" to "stack", "content" to "full", "contains" to "Heading")) {
                Shell()
            },
            PMStateEntry("page content", expect = mapOf("content" to "page")) { Shell(layout = PMAppShellContentLayout.Page) },
            PMStateEntry("pending", expect = mapOf("pending" to "true")) { Shell(pending = true) },
            PMStateEntry("with a dock") {
                Shell(dock = { PMButton(icon = PMIconRole.Send, label = "Ask a question") })
            },
            PMStateEntry("the drawer open", expect = mapOf("layout" to "stack")) {
                CompositionLocalProvider(LocalPMShellDrawerOpen provides true) { Shell() }
            },
            PMStateEntry("tablet, the rail beside the content", expect = mapOf("layout" to "split")) { Tablet(collapsed = false) },
            PMStateEntry("tablet, collapsed", expect = mapOf("layout" to "split", "collapsed" to "true")) {
                Tablet(collapsed = true)
            },
            PMStateEntry(
                "tablet, collapsed, a NavItem in the footer — its glyph alone too",
                expect = mapOf("layout" to "split", "collapsed" to "true"),
            ) {
                Tablet(collapsed = true, footer = { PMAppShellNavItem(href = "#settings", icon = PMIconRole.Settings, label = "Settings") })
            },
            PMStateEntry(
                "with a banner — a notice across the frame, above the rail and the topbar",
                expect = mapOf("layout" to "stack", "contains" to "Banner"),
            ) { Shell(banner = { Notice() }) },
            PMStateEntry("bar on a phone — Material's navigation bar", expect = mapOf("layout" to "stack", "bar" to "true")) {
                Shell(compact = PMAppShellCompactNavigation.Bar)
            },
            PMStateEntry(
                "bar on a phone, too many for it — six destinations stay a drawer",
                expect = mapOf("layout" to "stack", "bar" to ""),
            ) { Shell(compact = PMAppShellCompactNavigation.Bar, rail = pages + more) },
            PMStateEntry("nav item — rest", expect = mapOf("part" to "navItem", "current" to "")) {
                PMAppShellNavItem(href = "#archive", icon = PMIconRole.Archive, label = "Archive")
            },
            PMStateEntry("nav item — current, with a count", expect = mapOf("part" to "navItem", "current" to "true")) {
                PMAppShellNavItem(current = true, end = { PMBadge(children = "12") }, href = "#inbox", icon = PMIconRole.Inbox, label = "Inbox")
            },
            PMStateEntry("nav item — a button, for a rail that routes in script", expect = mapOf("part" to "navItem")) {
                PMAppShellNavItem(icon = PMIconRole.Settings, label = "Settings", onSelect = {})
            },
            PMStateEntry("nav item — a long label ends in an ellipsis", expect = mapOf("part" to "navItem")) {
                PMAppShellNavItem(href = "#escalations", icon = PMIconRole.Archive, label = "Escalations awaiting a second reviewer")
            },
        )
}
