// The app's frame: the pairing, mode and density the person chose around
// everything, sign-in before the frame, AppShell with the five tabs as its bar on
// a phone, the screens opened over a tab, the system's Back, and the notice above
// the bar.

package dev.polymorph.examples.brindle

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
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun BrindleRoot(app: Brindle, onDark: (Boolean) -> Unit = {}) {
    val state by app.wiki.state.collectAsState()
    val look = state.look
    val theme = Pairings.theme(look.pairing)
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (look.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val assets = LocalContext.current.assets
    val loader = remember(assets) { Art.loader(assets) }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(
            LocalPMToday provides app.today.calendar(),
            LocalPMImageLoader provides loader,
        ) {
            Density(if (state.me != null) state.prefs.density else null) {
                if (state.me != null) {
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
}

/**
 * The density Settings chose, over the whole app. A DensityScope is rung 2 of the exception
 * ladder: the person asks for more or less room, as the web app's density setting does.
 */
@Composable
private fun Density(density: Density?, content: @Composable () -> Unit) {
    if (density == null) {
        content()
    } else {
        val value = when (density) {
            Density.Compact -> PMDensityScopeValue.Compact
            Density.Standard -> PMDensityScopeValue.Standard
            Density.Comfortable -> PMDensityScopeValue.Comfortable
        }
        PMDensityScope(value = value) { content() }
    }
}

/** The notice the app shows once, over the page and above the frame's bar. */
@Composable
private fun Notice(app: Brindle) {
    val notice by app.notice.collectAsState()
    notice?.let {
        PMToast(
            id = it.id.toString(),
            title = it.title,
            action = it.action?.let { act ->
                PMToastAction(label = it.actionLabel ?: Words.Shell.UNDO) {
                    app.clearNotice()
                    act()
                }
            },
            onDismiss = app::clearNotice,
        )
    }
}

private val tabs = listOf(
    Triple(Tab.Home, Words.Shell.HOME, PMIconRole.Home),
    Triple(Tab.Spaces, Words.Shell.SPACES, PMIconRole.Folder),
    Triple(Tab.Search, Words.Shell.SEARCH, PMIconRole.Search),
    Triple(Tab.Changes, Words.Shell.CHANGES, PMIconRole.Time),
    Triple(Tab.More, Words.Shell.MORE, PMIconRole.Overflow),
)

/** The five tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Brindle) {
    val place by app.router.place.collectAsState()
    BackHandler(enabled = place.stack.isNotEmpty() || place.tab != Tab.Home) { app.router.back() }
    val top = place.top
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            tabs.forEach { (tab, label, icon) ->
                PMAppShellNavItem(
                    label = label,
                    icon = icon,
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
                )
            }
        },
        transitionKey = "${place.tab}/${place.stack.size}/$top",
    ) {
        // The notice is the content's, beside the page, so it sits above the bar.
        Box(Modifier.fillMaxSize()) {
            when (top) {
                null -> when (place.tab) {
                    Tab.Home -> HomeRoute(app)
                    Tab.Spaces -> SpacesRoute(app)
                    Tab.Search -> SearchRoute(app)
                    Tab.Changes -> ChangesRoute(app)
                    Tab.More -> MoreRoute(app)
                }
                is Destination.SpaceDetail -> SpaceRoute(app, top.spaceId)
                is Destination.PageView -> PageRoute(app, top.pageId, top.version)
                is Destination.Edit -> EditRoute(app, top.pageId)
                is Destination.NewPage -> NewPageRoute(app, top)
                is Destination.History -> HistoryRoute(app, top.pageId)
                is Destination.Profile -> PersonRoute(app, top.personId)
                is Destination.People -> PeopleRoute(app)
                is Destination.Templates -> TemplatesRoute(app)
                is Destination.Archive -> ArchiveRoute(app)
                is Destination.Help -> HelpRoute(app)
                is Destination.Settings -> SettingsRoute(app)
            }
            Notice(app)
        }
    }
}
