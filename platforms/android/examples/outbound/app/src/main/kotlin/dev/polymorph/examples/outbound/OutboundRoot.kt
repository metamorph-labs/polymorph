// The app's frame: the pairing and mode the person chose around everything,
// sign-in before the tabs, the four tabs with the screens opened over them,
// the system's Back, and the toast.

package dev.polymorph.examples.outbound

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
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
    val loader = remember(app) { SceneLoader(app.data) }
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
            Box(Modifier.fillMaxSize().background(PM.theme.colors.bgApp.color)) {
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
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) {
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
        if (place.stack.isEmpty()) {
            PMBespoke(
                reason = "The bottom navigation. The vocabulary's frame, AppShell, draws its navigation as a " +
                    "drawer on a phone and has no bottom bar, so this is Material's NavigationBar under the " +
                    "pairing's Material bridge, its icons the Icon member's roles.",
            ) {
                NavigationBar {
                    Tab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = tab == place.tab,
                            onClick = { app.router.select(tab) },
                            icon = { PMIcon(name = tabIcons.getValue(tab)) },
                            label = { Text(app.data.words.tabs[tab.ordinal]) },
                        )
                    }
                }
            }
        }
    }
}
