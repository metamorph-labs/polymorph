// The app's frame: the pairing, mode and density chosen around everything, the
// pictures the members ask for, then one of three things. Signed out, the
// account steps over the welcome. Signed in with setup not done, setup, full
// screen. Otherwise AppShell with the four tabs as its bar on a phone, the
// screens opened over a tab, the system's Back and the notice above the bar.

package dev.polymorph.examples.fennel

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
fun FennelRoot(app: Fennel, onDark: (Boolean) -> Unit = {}) {
    val state by app.store.state.collectAsState()
    val later by app.setupLater.collectAsState()
    val look = state.look
    val theme = Pairings.theme(look.pairing)
    // Device is the pairing's own mode, which for most pairings is the phone's.
    val dark = when (look.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val context = LocalContext.current
    val loader = remember(context) { Pictures.loader(context.assets) }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(
            LocalPMToday provides app.store.today.calendar(),
            LocalPMImageLoader provides loader,
        ) {
            Density(look.density) {
                val me = state.me
                when {
                    me == null -> Bare(app) { EntryRoute(app) }
                    !me.setup.finished && !later -> Bare(app) { SetupRoute(app) }
                    else -> Frame(app)
                }
            }
        }
    }
}

/**
 * A screen drawn before the frame, which keeps clear of the system bars itself, with the notice
 * over it.
 */
@Composable
private fun Bare(app: Fennel, content: @Composable () -> Unit) {
    Box(
        Modifier
            .fillMaxSize()
            .background(PM.theme.colors.bgApp.color)
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
            .windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom)),
    ) {
        content()
        Notice(app)
    }
}

/**
 * The density Account chose, over the whole app. A DensityScope is rung 2 of the exception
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

/** How long a notice with an action stays. */
private const val UNDO_MILLIS = 8_000.0

/** The notice the app shows once, over the page and above the frame's bar. */
@Composable
private fun Notice(app: Fennel) {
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
            // An undo lasts a few seconds, as the delete dialogs say, rather than staying until dismissed.
            durationMs = if (it.action != null) UNDO_MILLIS else null,
            onDismiss = app::clearNotice,
        )
    }
}

/** The account steps, stacked on the welcome, with the system's Back through them. */
@Composable
private fun EntryRoute(app: Fennel) {
    val steps by app.router.entry.collectAsState()
    BackHandler(enabled = steps.size > 1) { app.router.backEntry() }
    when (steps.last()) {
        Entry.Welcome -> WelcomeRoute(app)
        Entry.SignUp -> SignUpRoute(app)
        Entry.Verify -> VerifyRoute(app)
        Entry.SignIn -> SignInRoute(app)
        Entry.Reset -> ResetRoute(app)
    }
}

private val tabs = listOf(
    Triple(Tab.Home, Words.Shell.HOME, PMIconRole.Home),
    Triple(Tab.Invoices, Words.Shell.INVOICES, PMIconRole.Document),
    Triple(Tab.Clients, Words.Shell.CLIENTS, PMIconRole.Team),
    Triple(Tab.Account, Words.Shell.ACCOUNT, PMIconRole.User),
)

/** The four tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Fennel) {
    val place by app.router.place.collectAsState()
    val state by app.store.state.collectAsState()
    BackHandler(enabled = place.stack.isNotEmpty() || place.tab != Tab.Home) { app.router.back() }
    val top = place.top
    val today = app.store.today
    val overdue = state.me?.invoices?.count { Invoices.stateOf(it, today) == InvoiceState.Overdue } ?: 0
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            tabs.forEach { (tab, label, icon) ->
                PMAppShellNavItem(
                    label = label,
                    icon = icon,
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
                    end = if (tab == Tab.Invoices && overdue > 0) {
                        { PMBadge(count = overdue.toDouble(), tone = PMBadgeTone.Danger, variant = PMBadgeVariant.Solid) }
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
                    Tab.Home -> HomeRoute(app)
                    Tab.Invoices -> InvoicesRoute(app)
                    Tab.Clients -> ClientsRoute(app)
                    Tab.Account -> AccountRoute(app)
                }
                is Destination.InvoiceView -> InvoiceRoute(app, top.invoiceId)
                is Destination.InvoiceEdit -> EditorRoute(app, top)
                is Destination.ClientEdit -> ClientRoute(app, top.clientId)
                is Destination.Plans -> PlansRoute(app)
                is Destination.Checkout -> CheckoutRoute(app, top.plan, top.period, inSetup = false)
                is Destination.Password -> PasswordRoute(app)
            }
            Notice(app)
        }
    }
}
