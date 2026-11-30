// The app's frame: the pairing and mode the person chose around everything,
// sign-in before the frame, AppShell with the four tabs as its bar on a phone,
// the screens opened over a tab, the system's Back, and the toast above the bar.

package dev.polymorph.examples.outbound

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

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
    val loader = remember(assets) { Scenes.loader(assets) }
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
            if (session.signedIn) {
                Frame(app)
            } else {
                // Sign-in is drawn before the frame, so it keeps clear of the system bars itself.
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(PM.theme.colors.bgApp.color)
                        .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
                        .windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom)),
                ) { SignInRoute(app) }
            }
        }
    }
}

/** The notice the app shows once, over the page and above the frame's bar. */
@Composable
private fun Notice(app: Outbound) {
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

private val tabIcons = mapOf(
    Tab.Explore to PMIconRole.Search,
    Tab.Trips to PMIconRole.Calendar,
    Tab.Assistant to PMIconRole.Model,
    Tab.Settings to PMIconRole.Settings,
)

/** The four tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Outbound) {
    val place by app.router.place.collectAsState()
    BackHandler(enabled = place != Place()) { app.router.back() }
    val top = place.top
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            Tab.entries.forEach { tab ->
                PMAppShellNavItem(
                    label = app.data.words.tabs[tab.ordinal],
                    icon = tabIcons.getValue(tab),
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
                )
            }
        },
        transitionKey = "${place.tab}/${place.stack.size}/$top",
    ) {
        // The toast is the content's, beside the page, so it sits above the bar.
        Box(Modifier.fillMaxSize()) {
            when (top) {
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
            Notice(app)
        }
    }
}
