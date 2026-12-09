// The app's frame: the pairing, mode and density the person chose around
// everything, sign-in before the frame, AppShell with the five tabs as its bar on
// a phone, the screens opened over a tab, the system's Back, and the notice above
// the bar.

package dev.polymorph.examples.cairn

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
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun CairnRoot(app: Cairn, onDark: (Boolean) -> Unit = {}) {
    val state by app.tracker.state.collectAsState()
    val prefs = state.prefs
    val theme = Pairings.theme(prefs.pairing)
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (prefs.mode) {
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
            Density(prefs.density) {
                if (state.accountId != null) {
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
private fun Notice(app: Cairn) {
    val notice by app.notice.collectAsState()
    notice?.let {
        PMToast(
            id = it.id.toString(),
            title = it.title,
            action = it.action?.let { act ->
                PMToastAction(label = it.actionLabel ?: Words.Undo.ACTION) {
                    app.clearNotice()
                    act()
                }
            },
            onDismiss = app::clearNotice,
        )
    }
}

private val tabs = listOf(
    Triple(Tab.MyWork, Words.Nav.MY_WORK, PMIconRole.Home),
    Triple(Tab.Issues, Words.Nav.ISSUES, PMIconRole.ListBulleted),
    Triple(Tab.Inbox, Words.Nav.INBOX, PMIconRole.Inbox),
    Triple(Tab.Projects, Words.Nav.PROJECTS, PMIconRole.Folder),
    Triple(Tab.More, Words.Nav.MORE, PMIconRole.Overflow),
)

/** The five tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Cairn) {
    val place by app.router.place.collectAsState()
    val state by app.tracker.state.collectAsState()
    BackHandler(enabled = place.stack.isNotEmpty() || place.tab != Tab.MyWork) { app.router.back() }
    val top = place.top
    val unread = state.unread
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            tabs.forEach { (tab, label, icon) ->
                PMAppShellNavItem(
                    label = label,
                    icon = icon,
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
                    end = if (tab == Tab.Inbox && unread > 0) {
                        { PMBadge(count = unread.toDouble(), tone = PMBadgeTone.Accent, variant = PMBadgeVariant.Solid) }
                    } else {
                        null
                    },
                )
            }
        },
        transitionKey = "${place.tab}/${place.stack.size}/$top",
    ) {
        // The notice is the content's, beside the page, so it sits above the bar.
        Box(Modifier.fillMaxSize()) {
            when (top) {
                null -> when (place.tab) {
                    Tab.MyWork -> MyWorkRoute(app)
                    Tab.Issues -> IssuesRoute(app)
                    Tab.Inbox -> InboxRoute(app)
                    Tab.Projects -> ProjectsRoute(app)
                    Tab.More -> MoreRoute(app)
                }
                is Destination.IssueDetail -> IssueRoute(app, top.issueId)
                is Destination.NewIssue -> NewIssueRoute(app)
                is Destination.Write -> WriteRoute(app, top)
                is Destination.ProjectDetail -> ProjectRoute(app, top.projectId)
                is Destination.Board -> BoardRoute(app, top.projectId)
                is Destination.Cycles -> CyclesRoute(app)
                is Destination.Team -> TeamRoute(app)
                is Destination.Settings -> SettingsRoute(app)
            }
            Notice(app)
        }
    }
}
