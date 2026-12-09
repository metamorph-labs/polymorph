// The page archetypes' shared parts (`design/archetypes/*.md`, and
// `design/native/screen-contract.md` for the load states): the page column,
// its insets, measure and gutter, one space step smaller in a region narrower
// than 40rem; the way back; the pull to refresh and its TalkBack action on the
// page's title; the
// body panel in Card's surface recipe; the failed state's Alert; the loading
// state's Skeleton rows; the body of two regions that stacks below 44rem
// (DetailPage, Dashboard); and the page-transitions convention's pending
// ribbon and arrival (AuthPage). Every archetype draws with them, so each is
// its regions and its states and nothing more.

package dev.polymorph.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.pullToRefresh
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.max
import kotlin.math.min

/**
 * The page's content gutter (`--pm-content-gutter`), which the page column sets
 * for the archetype drawn in it: `space.6`, and `space.5` below the page's
 * narrow line. An archetype spaces its own regions by it, so they step with the
 * page. Null outside a page column, where an archetype reads `space.6`.
 */
internal val LocalPMPageGutter = compositionLocalOf<Dp?> { null }

/** The gutter of the page column around, or `space.6` outside one. */
internal val pmPageGutter: Dp
    @Composable get() = LocalPMPageGutter.current ?: PM.theme.defaultDensity.spacing.s6

/**
 * The column every page archetype draws: its regions in order with the
 * content gutter between them, one step smaller below the page's narrow line, inside the page insets, no wider than
 * `measure` of the largest space step, in a scroll container, on the app
 * background. The scroll container ends at the keyboard, so a focused field
 * and a form's actions scroll into view above it in an app drawn edge to edge,
 * which the keyboard does not resize; insets a parent has already consumed
 * are not applied twice. The root carries the member's identity and the load
 * status.
 */
@Composable
fun PMPage(measure: Int, member: String, status: PMLoadStatus, content: @Composable ColumnScope.() -> Unit) {
    PMPageScroll(measure, member, status, refresh = null, content = content)
}

/**
 * The column of a page that takes `onRefresh` (`design/archetypes/list-page.md`,
 * "Refreshing"): `PMPage`'s, in the pull to refresh's box, with the refresh in
 * the identifier while `refresh` is offered. The page hands the same refresh to
 * its title for TalkBack's action (`LocalPMPageRefresh`, `pmPageRefreshAction`).
 * The box is composed whether or not a refresh is offered, so a page whose
 * status moves to `loading` and back keeps its scroll position and what its
 * fields hold.
 */
@Composable
internal fun PMRefreshablePage(
    measure: Int,
    member: String,
    status: PMLoadStatus,
    refresh: PMPageRefresh?,
    content: @Composable ColumnScope.() -> Unit,
) {
    PMPageRefreshBox(refresh) { PMPageScroll(measure, member, status, refresh, content) }
}

/** The page's scroll container and its column; the identifier records the status and the refresh offered. */
@Composable
private fun PMPageScroll(
    measure: Int,
    member: String,
    status: PMLoadStatus,
    refresh: PMPageRefresh?,
    content: @Composable ColumnScope.() -> Unit,
) {
    val theme = PM.theme
    val space = theme.defaultDensity.spacing
    val attributes = buildMap {
        put("status", status.kind)
        refresh?.let { put("refresh", it.attribute) }
    }
    // The gutter steps down with the insets below the same line (`list-page.md`, "In a narrow
    // region"): the page's own width once laid out, the window's before.
    val density = LocalDensity.current
    val window = with(density) { LocalWindowInfo.current.containerSize.width.toDp() }
    var width by remember { mutableStateOf<Dp?>(null) }
    val gutter = if ((width ?: window) < PMRecipe.pageNarrowBelow && (width ?: window) > 0.dp) space.s5 else space.s6
    Box(
        Modifier
            .pmMember(member, attributes)
            .fillMaxSize()
            .onSizeChanged { width = with(density) { it.width.toDp() } }
            .background(theme.colors.bgApp.color)
            .imePadding()
            .verticalScroll(rememberScrollState()),
    ) {
        PMPageColumn(
            wide = space.s7 to space.s6,
            narrow = space.s6 to space.s5,
            maxWidth = space.s10 * measure,
            breakpoint = PMRecipe.pageNarrowBelow,
        ) {
            CompositionLocalProvider(LocalPMPageGutter provides gutter) {
                Column(verticalArrangement = Arrangement.spacedBy(gutter), content = content)
            }
        }
    }
}

/**
 * The page's way back (`design/components/page-header.md`, "The way back"):
 * Button's ghost/neutral/sm with the `back` glyph, named `label`, calling
 * `onBack`. PageHeader draws it above the title, DetailPage above its picture
 * and its title, and MasterDetailPage above the detail it draws alone, so the
 * drawing is decided once.
 */
@Composable
internal fun PMPageBack(label: String, onBack: () -> Unit) {
    PMButton(
        icon = PMIconRole.Back,
        label = label,
        onClick = onBack,
        size = PMControlSize.Sm,
        appearance = PMButtonAppearance.GhostNeutral,
    )
}

/**
 * A refresh a page offers (`design/archetypes/list-page.md`, "Refreshing"):
 * the archetype's `onRefresh`, whether one is `running` (its `refreshing`),
 * and the name of the action TalkBack offers for it (its `refreshLabel`).
 */
internal class PMPageRefresh(val onRefresh: () -> Unit, val running: Boolean, val label: String) {
    /** What the page's identifier records under `refresh`: `ready`, or `running` while a refresh runs. */
    val attribute: String get() = if (running) "running" else "ready"
}

/**
 * The refresh a page offers: with `onRefresh`, from every load status but
 * `loading`, whatever `refreshing` says, because a loading page's Skeletons
 * already say that it is loading. Without `onRefresh`, or while loading, none.
 * The action's name is `refreshLabel`, else `PMStrings.refresh`.
 */
@Composable
internal fun pmPageRefresh(
    onRefresh: (() -> Unit)?,
    refreshing: Boolean?,
    refreshLabel: String?,
    status: PMLoadStatus,
): PMPageRefresh? {
    val label = refreshLabel ?: PMSpecDefault.strings.refresh
    if (onRefresh == null || status == PMLoadStatus.Loading) return null
    return PMPageRefresh(onRefresh, refreshing == true, label)
}

/**
 * Material 3's pull to refresh around a page's scroll container `content`,
 * through the bridge: a pull down at the top of the scroll past the threshold
 * calls `onRefresh`, and the indicator shows at the top centre during the pull
 * and while the refresh is `running`. A pull while one runs starts none. With
 * no refresh offered the box has no gesture and no indicator, and adds nothing
 * to the layout or the semantics tree. Material's theme is the gesture's and
 * the indicator's: the content is drawn with the text style, content colour,
 * indication and selection colours the page was given.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun PMPageRefreshBox(refresh: PMPageRefresh?, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val style = LocalTextStyle.current
    val color = LocalContentColor.current
    val indication = LocalIndication.current
    val selection = LocalTextSelectionColors.current
    PMMaterialTheme {
        val state = rememberPullToRefreshState()
        val gesture = if (refresh == null) {
            Modifier
        } else {
            Modifier.pullToRefresh(isRefreshing = refresh.running, state = state, onRefresh = refresh.onRefresh)
        }
        Box(modifier.then(gesture)) {
            CompositionLocalProvider(
                LocalTextStyle provides style,
                LocalContentColor provides color,
                LocalIndication provides indication,
                LocalTextSelectionColors provides selection,
                content = content,
            )
            if (refresh != null) {
                PullToRefreshDefaults.Indicator(
                    state = state,
                    isRefreshing = refresh.running,
                    modifier = Modifier.align(Alignment.TopCenter),
                )
            }
        }
    }
}

/**
 * The refresh a page archetype hands its PageHeader, provided around the
 * header's call alone, so the header puts TalkBack's action on its title.
 * Unprovided, null: a PageHeader drawn by itself offers no refresh.
 */
internal val LocalPMPageRefresh = compositionLocalOf<PMPageRefresh?> { null }

/**
 * TalkBack's way to a page's refresh, which a pull does not reach: an action on
 * the page's title, the heading TalkBack reads first, named by the refresh's
 * label, that calls `onRefresh`. A scroll container is no node TalkBack
 * focuses, so an action there is offered to no one. Nothing while the page
 * offers no refresh, and nothing while one runs, as a pull then starts none.
 */
internal fun Modifier.pmPageRefreshAction(refresh: PMPageRefresh?): Modifier =
    if (refresh == null || refresh.running) {
        this
    } else {
        semantics {
            customActions = listOf(
                CustomAccessibilityAction(refresh.label) {
                    refresh.onRefresh()
                    true
                },
            )
        }
    }


/**
 * The page's insets and measure. Its own width decides the insets, as the
 * web's page queries the region that holds it: below `breakpoint` the
 * `narrow` pair (horizontal, vertical), else the `wide` one. The column is no
 * wider than `maxWidth` with its insets, as the recipes' `max-inline-size`
 * measures the border box, and it is centred.
 */
@Composable
fun PMPageColumn(
    wide: Pair<Dp, Dp>,
    narrow: Pair<Dp, Dp>,
    maxWidth: Dp,
    breakpoint: Dp,
    content: @Composable () -> Unit,
) {
    Layout(content) { measurables, constraints ->
        val width = if (constraints.hasBoundedWidth) constraints.maxWidth else maxWidth.roundToPx()
        val (horizontal, vertical) = if (width.toDp() < breakpoint) narrow else wide
        val inset = horizontal.roundToPx()
        val column = max(0, min(maxWidth.roundToPx(), width) - inset * 2)
        val placeables = measurables.map { it.measure(Constraints(minWidth = column, maxWidth = column)) }
        val top = vertical.roundToPx()
        val height = placeables.sumOf { it.height } + top * 2
        layout(width, max(height, constraints.minHeight)) {
            var y = top
            for (placeable in placeables) {
                placeable.placeRelative((width - column) / 2, y)
                y += placeable.height
            }
        }
    }
}

/** A page's body panel: Card's surface recipe exactly, clipped, so a table's rows reach its edges. */
@Composable
fun PMPagePanel(content: @Composable () -> Unit) {
    val theme = PM.theme
    val shape = theme.rounded(theme.radius.surface)
    Box(
        Modifier
            .fillMaxWidth()
            .pmShadow(theme.shadows.resting, shape)
            .clip(shape)
            .background(theme.colors.bgSurface.color)
            .pmInsetShadow(theme.shadows.insetTop, shape)
            .border(PMGeometry.hairline, theme.colors.borderSubtle.color, shape),
    ) {
        content()
    }
}

/**
 * The failed state: a danger Alert with the message as its body, and the
 * retry as its action when the page has one. Alert announces nothing of its
 * own, because an Alert is usually on the screen from the start; a failure
 * arrives after the screen did, so it is an assertive live region, as the
 * web's danger Alert is `aria-live="assertive"` (`alert.md`).
 */
@Composable
fun PMPageFailure(message: String, onRetry: (() -> Unit)?) {
    val retry = PMSpecDefault.strings.retry
    Box(Modifier.semantics { liveRegion = LiveRegionMode.Assertive }) {
        PMAlert(
            action = onRetry?.let { action ->
                {
                    PMButton(
                        label = retry,
                        onClick = action,
                        size = PMControlSize.Sm,
                        appearance = PMButtonAppearance.SoftDanger,
                    )
                }
            },
            tone = PMAlertTone.Danger,
        ) { Text(message) }
    }
}

/**
 * The loading body: rows of text Skeletons, the first named "Loading" for
 * assistive technology and the rest hidden.
 */
@Composable
fun PMPageSkeletonRows(rows: Int = SKELETON_ROWS) {
    val space = PM.theme.defaultDensity.spacing
    val loading = PMSpecDefault.strings.loading
    Column(verticalArrangement = Arrangement.spacedBy(space.s4)) {
        for (row in 0 until rows) {
            Column(verticalArrangement = Arrangement.spacedBy(space.s2)) {
                PMSkeleton(label = if (row == 0) loading else null, textStep = PMSkeletonTextStep.Sm)
                PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.Width10)
            }
        }
    }
}

/** How many Skeleton rows a loading body draws, as the specs count them. */
private const val SKELETON_ROWS = 5

/**
 * A page body of two regions, `main` and `side`, `gap` apart: side by side
 * from `PMRecipe.regionsStackBelow` (44rem) of the body's own width, stacked
 * below it, the main region first, because on a phone the side region would
 * otherwise be a margin beside a sliver (Grid's rule for N=2). `side` is the
 * side region's fixed width (DetailPage's aside), the main region taking the
 * rest; without it the two share the width by `weights` (Dashboard's 2fr 1fr).
 * Stacked, an empty main region adds no gap above the side one. Offered no
 * width to fill (a parent asking for an intrinsic width, a horizontal scroll),
 * the regions stack at their own widths and the body is as wide as the wider.
 */
@Composable
fun PMPageRegions(
    gap: Dp,
    main: @Composable () -> Unit,
    side: @Composable () -> Unit,
    sideWidth: Dp? = null,
    weights: Pair<Float, Float> = 1f to 1f,
) {
    Layout(content = {
        Box { main() }
        Box { side() }
    }) { measurables, constraints ->
        val width = constraints.maxWidth
        val between = gap.roundToPx()
        val loose = Constraints(maxHeight = constraints.maxHeight)
        if (constraints.hasBoundedWidth && width.toDp() >= PMRecipe.regionsStackBelow) {
            val shared = max(0, width - between)
            val sidePx = sideWidth?.roundToPx()?.let { min(it, shared) }
                ?: (shared * weights.second / (weights.first + weights.second)).toInt()
            val mainPx = shared - sidePx
            val first = measurables[0].measure(loose.copy(minWidth = mainPx, maxWidth = mainPx))
            val second = measurables[1].measure(loose.copy(minWidth = sidePx, maxWidth = sidePx))
            layout(width, max(first.height, second.height)) {
                first.placeRelative(0, 0)
                second.placeRelative(mainPx + between, 0)
            }
        } else {
            val fixed = if (constraints.hasBoundedWidth) loose.copy(minWidth = width, maxWidth = width) else loose
            val first = measurables[0].measure(fixed)
            val second = measurables[1].measure(fixed)
            val top = if (first.height > 0) first.height + between else 0
            val wide = if (constraints.hasBoundedWidth) width else maxOf(constraints.minWidth, first.width, second.width)
            layout(wide, top + second.height) {
                first.placeRelative(0, 0)
                second.placeRelative(0, top)
            }
        }
    }
}

/**
 * The page-transitions convention's pending ribbon
 * (`design/conventions/page-transitions.md`): an accent bar `space.1` tall
 * along the page's top, growing across it once an ambient shimmer period;
 * still and full at the `none` temperament, whose period is 0. Decorative:
 * the page's own state is what is announced.
 */
@Composable
fun PMPageRibbon(modifier: Modifier = Modifier) {
    val theme = PM.theme
    val period = theme.defaultMotion.ambient.shimmer
    val bar = theme.colors.accentBg.color
    val phase = if (period > 0) {
        val running by rememberInfiniteTransition(label = "ribbon").animateFloat(
            initialValue = 0f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(tween(period, easing = LinearEasing), RepeatMode.Restart),
            label = "ribbon",
        )
        running
    } else {
        1f
    }
    Box(
        modifier
            .fillMaxWidth()
            .height(theme.defaultDensity.spacing.s1)
            .semantics { hideFromAccessibility() }
            .drawBehind {
                // It grows from the start edge: the left, or the right in a right-to-left layout.
                val grown = size.width * phase
                val x = if (layoutDirection == LayoutDirection.Rtl) size.width - grown else 0f
                drawRect(bar, topLeft = Offset(x, 0f), size = Size(grown, size.height))
            },
    )
}

/**
 * The page-transitions convention's arrival: `content` fades in again whenever
 * `key` changes, on the enter easing over the surface duration, keeping its
 * state, its focus and its scroll position. The first composition is drawn at
 * rest, and the `none` temperament's zero duration skips the fade.
 */
@Composable
fun PMPageArrival(key: String?, content: @Composable () -> Unit) {
    val motion = PM.theme.defaultMotion
    val shown = remember { Animatable(1f) }
    var seen by remember { mutableStateOf(key) }
    LaunchedEffect(key) {
        if (key == seen) return@LaunchedEffect
        seen = key
        shown.snapTo(0f)
        shown.animateTo(1f, motion.easing.enter.tween(motion.duration.surface))
    }
    Box(Modifier.graphicsLayer { alpha = shown.value }) { content() }
}
