// The app's frame: the pairing and mode the person chose around everything,
// sign-in before the tabs, the four tabs with the screens opened over them,
// the system's Back, and the toast.

package dev.polymorph.examples.outbound

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.unit.Density
import androidx.compose.ui.platform.UriHandler
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMBespoke
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

private const val MAX_BAR_TYPE_SCALE = 1.3f

@Composable
fun OutboundRoot(app: Outbound, onDark: (Boolean) -> Unit = {}) {
    val session by app.session.state.collectAsState()
    val theme = Pairings.theme(session.pairing)
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (session.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val assets = LocalContext.current.assets
    val loader = remember(assets) { SceneLoader(assets) }
    // A source's link names a site that does not exist, and the app reaches no network.
    val links = remember(app) {
        object : UriHandler {
            override fun openUri(uri: String) = app.notify(AppWords.LINKS_CLOSED, success = false)
        }
    }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(
            LocalPMToday provides app.data.today.calendar(),
            LocalPMImageLoader provides loader,
            LocalUriHandler provides links,
        ) {
            // The app draws edge to edge. The page archetypes make room for the keyboard and for
            // nothing else, so the frame keeps every screen clear of the status bar and the cutout.
            Box(
                Modifier
                    .fillMaxSize()
                    .background(PM.theme.colors.bgApp.color)
                    .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)),
            ) {
                if (session.signedIn) Tabs(app) else SignInRoute(app)
                val notice by app.notice.collectAsState()
                notice?.let {
                    PMToast(
                        id = it.id.toString(),
                        title = it.title,
                        tone = if (it.success) PMToastTone.Success else PMToastTone.Info,
                        onDismiss = app::clearNotice,
                    )
                }
            }
        }
    }
}

private val tabIcons = mapOf(
    Tab.Explore to PMIconRole.Search,
    Tab.Trips to PMIconRole.Calendar,
    Tab.Assistant to PMIconRole.Model,
    Tab.Settings to PMIconRole.Settings,
)

@Composable
private fun Tabs(app: Outbound) {
    val place by app.router.place.collectAsState()
    BackHandler(enabled = place != Place()) { app.router.back() }
    val tabsShown = place.stack.isEmpty()
    var barHeight by remember { mutableStateOf(0) }
    // What the bar covers at the foot of the window is not the page's to make room for again
    // when the keyboard opens; a screen with no bar keeps clear of the system's navigation.
    val below = if (tabsShown) {
        Modifier.consumeWindowInsets(PaddingValues(bottom = with(LocalDensity.current) { barHeight.toDp() }))
    } else {
        Modifier.windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom))
    }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f).then(below)) {
            when (val top = place.top) {
                null -> when (place.tab) {
                    Tab.Explore -> ExploreRoute(app)
                    Tab.Trips -> TripsRoute(app)
                    Tab.Assistant -> AssistantRoute(app)
                    Tab.Settings -> SettingsRoute(app)
                }
                is Destination.StayDetail -> StayRoute(app, top.stayId)
                is Destination.Book -> BookRoute(app, top.stayId)
                is Destination.Itinerary -> ItineraryRoute(app, top.tripId)
                is Destination.TripBudget -> BudgetRoute(app, top.tripId)
            }
        }
        // The tabs show on the four tab screens, and a screen opened over them takes the whole window.
        if (tabsShown) {
            PMBespoke(
                reason = "The bottom navigation. The vocabulary's frame, AppShell, draws its navigation as a " +
                    "drawer on a phone and has no bottom bar, so this is Material's NavigationBar under the " +
                    "pairing's Material bridge, its icons the Icon member's roles.",
            ) {
                // The bar's labels grow with the type size up to a point, as the system's own bars do,
                // because four labels share a phone's width.
                val density = LocalDensity.current
                val capped = Density(density.density, density.fontScale.coerceAtMost(MAX_BAR_TYPE_SCALE))
                CompositionLocalProvider(LocalDensity provides capped) {
                NavigationBar(Modifier.onSizeChanged { barHeight = it.height }) {
                    Tab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = tab == place.tab,
                            onClick = { app.router.select(tab) },
                            icon = { PMIcon(name = tabIcons.getValue(tab)) },
                            label = { Text(app.data.words.tabs[tab.ordinal], maxLines = 1) },
                        )
                    }
                }
                }
            }
        }
    }
}
