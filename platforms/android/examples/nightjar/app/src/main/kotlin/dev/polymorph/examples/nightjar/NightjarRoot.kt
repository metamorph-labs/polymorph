// The app's frame: the pairing, mode and density the person chose around
// everything, sign-in before the frame, AppShell with the five tabs as its bar on
// a phone, the banner of an open incident or of paused live data, the screens
// opened over a tab, the system's Back, and the notice above the bar.

package dev.polymorph.examples.nightjar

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
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun NightjarRoot(app: Nightjar, onDark: (Boolean) -> Unit = {}) {
    val state by app.console.state.collectAsState()
    val settings = state.settings
    val theme = Pairings.theme(settings.pairing)
    // System is the pairing's own mode: terminal's is dark.
    val dark = when (settings.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val assets = LocalContext.current.assets
    val loader = remember(assets) { Art.loader(assets) }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(LocalPMImageLoader provides loader) {
            Density(settings.density) {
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
private fun Density(density: Density, content: @Composable () -> Unit) {
    val value = when (density) {
        Density.System -> null
        Density.Compact -> PMDensityScopeValue.Compact
        Density.Standard -> PMDensityScopeValue.Standard
        Density.Comfortable -> PMDensityScopeValue.Comfortable
    }
    if (value == null) content() else PMDensityScope(value = value) { content() }
}

/** The notice the app shows once, over the page and above the frame's bar. */
@Composable
private fun Notice(app: Nightjar) {
    val notice by app.notice.collectAsState()
    notice?.let {
        PMToast(
            id = it.id.toString(),
            title = it.title,
            tone = it.tone,
            action = it.action?.let { act ->
                PMToastAction(label = it.actionLabel ?: Words.Common.UNDO) {
                    app.clearNotice()
                    act()
                }
            },
            onDismiss = app::clearNotice,
        )
    }
}

private val tabs = listOf(
    Triple(Tab.Overview, Words.Nav.OVERVIEW, PMIconRole.Home),
    Triple(Tab.Services, Words.Nav.SERVICES, PMIconRole.Network),
    Triple(Tab.Deploys, Words.Nav.DEPLOYS, PMIconRole.Upload),
    Triple(Tab.Incidents, Words.Nav.INCIDENTS, PMIconRole.Warning),
    Triple(Tab.More, Words.Nav.MORE, PMIconRole.Overflow),
)

/**
 * The frame's banner: paused live data first, because every number on screen is stale while it
 * is, then the most severe open incident.
 */
@Composable
private fun frameBanner(app: Nightjar, state: ConsoleState, now: Long): (@Composable () -> Unit)? {
    val pausedAt = state.pausedAt
    if (pausedAt != null) {
        val time = app.format().clockTime(pausedAt)
        return {
            PMBanner(
                text = Words.Shell.pausedBanner(time),
                tone = PMBannerTone.Warning,
                action = { PMButton(label = Words.Shell.RESUME, icon = PMIconRole.Run, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.setLive(true) }) },
            )
        }
    }
    val open = state.openIncidents
    val first = open.firstOrNull() ?: return null
    if (!state.settings.notifyIncidents) return null
    val text = Words.Shell.incidentBanner(first.id, Words.severity(first.severity), first.title, Format.span(now - first.startedAt)) +
        if (open.size > 1) Words.Shell.moreIncidents(open.size - 1) else ""
    return {
        PMBanner(
            text = text,
            tone = if (first.severity == Severity.Sev3) PMBannerTone.Warning else PMBannerTone.Danger,
            action = {
                PMButton(
                    label = Words.Shell.OPEN_INCIDENT,
                    size = PMControlSize.Sm,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = { app.router.show(Tab.Incidents, Destination.IncidentDetail(first.id)) },
                )
            },
        )
    }
}

/** The five tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Nightjar) {
    val place by app.router.place.collectAsState()
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    BackHandler(enabled = place.stack.isNotEmpty() || place.tab != Tab.Overview) { app.router.back() }
    val top = place.top
    val open = state.openIncidents.size
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        banner = frameBanner(app, state, live.now),
        sidebar = {
            tabs.forEach { (tab, label, icon) ->
                PMAppShellNavItem(
                    label = label,
                    icon = icon,
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
                    end = if (tab == Tab.Incidents && open > 0) {
                        { PMBadge(count = open.toDouble(), tone = PMBadgeTone.Danger, variant = PMBadgeVariant.Solid) }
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
                    Tab.Overview -> OverviewRoute(app)
                    Tab.Services -> ServicesRoute(app)
                    Tab.Deploys -> DeploysRoute(app)
                    Tab.Incidents -> IncidentsRoute(app)
                    Tab.More -> MoreRoute(app)
                }
                is Destination.ServiceDetail -> ServiceRoute(app, top.serviceId)
                is Destination.DeployDetail -> DeployRoute(app, top.deployId)
                is Destination.NewDeploy -> NewDeployRoute(app)
                is Destination.IncidentDetail -> IncidentRoute(app, top.incidentId)
                is Destination.NewIncident -> NewIncidentRoute(app)
                is Destination.Logs -> LogsRoute(app)
                is Destination.Alerts -> AlertsRoute(app)
                is Destination.RuleForm -> RuleRoute(app, top)
                is Destination.Access -> AccessRoute(app)
                is Destination.NewToken -> NewTokenRoute(app)
                is Destination.Audit -> AuditRoute(app)
                is Destination.Settings -> SettingsRoute(app)
            }
            Notice(app)
        }
    }
    SecretDialog(app)
}
