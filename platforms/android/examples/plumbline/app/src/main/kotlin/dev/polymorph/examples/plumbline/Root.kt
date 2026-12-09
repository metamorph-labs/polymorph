// The app's frame (`apps/sales/src/App.tsx`): the pairing and mode the person chose around
// everything, sign-in before the frame, AppShell with the five destinations as its bar on a phone,
// Search, New deal and the account menu at the top, the screens pushed over a tab, the system's
// Back, the deal overlays any screen opens, and the toast with its Undo.

package dev.polymorph.examples.plumbline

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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMAppShellTopbar
import dev.polymorph.ui.PMAvatarButton
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuLabelEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSpinner
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun PlumblineRoot(app: PlumblineModel, onDark: (Boolean) -> Unit = {}) {
    val store = app.store
    val state by store.state.collectAsState()
    val settings = state?.settings ?: Settings()
    val theme = Pairings.theme(settings.pairing)
    // The device's own mode is the members' default when nothing pins one.
    val dark = when (settings.mode) {
        ModeChoice.System -> null
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        val loader = remember(theme, drawnDark) { ClimbPicture.loader(theme, drawnDark) }
        CompositionLocalProvider(LocalPMImageLoader provides loader) {
            val current = state
            when {
                current == null -> Outside { Starting() }
                current.accountId == null -> Outside { SignInRoute(store, current) }
                else -> CompositionLocalProvider(LocalPMToday provides calendarDate(store.today())) {
                    Density(current.settings.density) { Frame(app, current) }
                }
            }
        }
    }
}

/** The ground while the state is read at launch, with a spinner that says what it waits for. */
@Composable
private fun Starting() {
    Box(Modifier.fillMaxSize()) {
        PMInline(justify = PMInlineJustify.Center, align = PMInlineAlign.Center, p = PMSpaceStep.S8) {
            PMSpinner(label = Words.Shell.STARTING)
        }
    }
}

/** A page drawn before the frame keeps clear of the system bars itself. */
@Composable
private fun Outside(content: @Composable () -> Unit) {
    Box(
        Modifier
            .fillMaxSize()
            .background(PM.theme.colors.bgApp.color)
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
            .windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom)),
    ) { content() }
}

/** The density Settings names, or the pairing's own. */
@Composable
private fun Density(density: Density, content: @Composable () -> Unit) {
    when (density) {
        Density.System -> content()
        Density.Compact -> PMDensityScope(value = PMDensityScopeValue.Compact) { content() }
        Density.Standard -> PMDensityScope(value = PMDensityScopeValue.Standard) { content() }
        Density.Comfortable -> PMDensityScope(value = PMDensityScopeValue.Comfortable) { content() }
    }
}

fun tabLabel(tab: Tab) = when (tab) {
    Tab.Overview -> Words.Shell.OVERVIEW
    Tab.Pipeline -> Words.Shell.PIPELINE
    Tab.Forecast -> Words.Shell.FORECAST
    Tab.Accounts -> Words.Shell.ACCOUNTS
    Tab.Team -> Words.Shell.TEAM
}

private fun tabIcon(tab: Tab) = when (tab) {
    Tab.Overview -> PMIconRole.Home
    Tab.Pipeline -> PMIconRole.Table
    Tab.Forecast -> PMIconRole.Calendar
    Tab.Accounts -> PMIconRole.Folder
    Tab.Team -> PMIconRole.Team
}

@Composable
private fun Frame(app: PlumblineModel, state: AppState) {
    val store = app.store
    val place by store.router.place.collectAsState()
    val opening by app.opening.collectAsState()
    LaunchedEffect(opening) {
        opening?.let { openPlace(store, it) }
        app.opened()
    }
    BackHandler(enabled = place != Place()) { store.router.back() }
    val top = place.top
    var signingOut by rememberSaveable { mutableStateOf(false) }
    val me = state.person(state.accountId) ?: state.people.first()
    val brand = @Composable {
        PMBadge(variant = PMBadgeVariant.Solid, tone = PMBadgeTone.Accent, icon = PMIconRole.Ledger, children = Words.Shell.BRAND)
    }
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            Tab.entries.forEach { tab ->
                PMAppShellNavItem(
                    label = tabLabel(tab),
                    icon = tabIcon(tab),
                    current = tab == place.tab,
                    onSelect = { store.router.select(tab) },
                )
            }
        },
        // The bar names the product at every width. The rail's brand is not drawn on a phone, and
        // in landscape the rail's head is narrower than the mark, so the rail carries none.
        topbar = PMAppShellTopbar(
            leading = brand,
            trailing = {
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                    if (top != Destination.Search) {
                        PMButton(
                            label = Words.Shell.SEARCH,
                            icon = PMIconRole.Search,
                            iconOnly = true,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            onClick = { store.router.open(Destination.Search) },
                        )
                    }
                    PMButton(
                        label = Words.Shell.NEW_DEAL,
                        icon = PMIconRole.Add,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        onClick = { store.openOverlay(Overlay.Form(null)) },
                    )
                    PMMenu(
                        trigger = { PMAvatarButton(name = me.name, label = Words.Shell.ACCOUNT, size = PMControlSize.Sm) },
                        items = listOf(
                            PMMenuEntry.Label(PMMenuLabelEntry(label = me.name)),
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.SETTINGS, icon = PMIconRole.Settings) { store.router.open(Destination.Settings) }),
                            PMMenuEntry.Separator,
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.SIGN_OUT, icon = PMIconRole.Signout) { signingOut = true }),
                        ),
                    )
                }
            },
        ),
        transitionKey = "${place.tab}/${place.stack.size}/$top",
    ) {
        Box(Modifier.fillMaxSize()) {
            when (top) {
                null -> when (place.tab) {
                    Tab.Overview -> OverviewRoute(store, state)
                    Tab.Pipeline -> PipelineRoute(store, state)
                    Tab.Forecast -> ForecastRoute(store, state)
                    Tab.Accounts -> AccountsRoute(store, state)
                    Tab.Team -> TeamRoute(store, state)
                }
                is Destination.Deal -> DealRoute(store, state, top.dealId)
                is Destination.Account -> AccountRoute(store, state, top.accountId)
                Destination.Settings -> SettingsRoute(store, state) { signingOut = true }
                Destination.Search -> SearchRoute(store, state)
            }
            Notice(store)
        }
    }
    DealOverlays(store, state)
    PMConfirmDialog(
        title = Words.Shell.SIGN_OUT_TITLE,
        description = Words.Shell.SIGN_OUT_BODY,
        confirmLabel = Words.Shell.SIGN_OUT,
        cancelLabel = Words.Common.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = signingOut,
        onOpenChange = { signingOut = it },
        onConfirm = {
            signingOut = false
            store.signOut()
        },
    )
}

/** Goes where a name says: a tab, a page, or a record by id. A launch's `open` option uses it. */
fun openPlace(store: PlumblineStore, name: String) {
    val router = store.router
    val tab = Tab.entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    when {
        tab != null -> router.select(tab)
        name == "settings" -> router.open(Destination.Settings)
        name == "search" -> router.open(Destination.Search)
        name == "new" -> store.openOverlay(Overlay.Form(null))
        name.startsWith("deal:") -> router.openOn(Tab.Pipeline, Destination.Deal(name.removePrefix("deal:")))
        name.startsWith("account:") -> router.openOn(Tab.Accounts, Destination.Account(name.removePrefix("account:")))
    }
}

/** The notice the app shows once, over the page and above the bar. A change offers Undo. */
@Composable
private fun Notice(store: PlumblineStore) {
    val notice by store.notice.collectAsState()
    notice?.let { shown ->
        PMToast(
            id = shown.id.toString(),
            title = shown.title,
            tone = PMToastTone.Success,
            action = if (shown.undo != null) PMToastAction(label = Words.Common.UNDO) { store.undo(shown) } else null,
            durationMs = if (shown.undo != null) 8000.0 else null,
            onDismiss = store::clearNotice,
        )
    }
}
