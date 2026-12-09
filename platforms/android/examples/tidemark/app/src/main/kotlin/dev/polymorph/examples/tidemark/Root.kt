// The app's frame: the pairing and mode the person chose around everything, sign-in before the
// frame, AppShell with the five destinations as its bar on a phone, Search and the account menu at
// the top, the screens opened over a tab, the system's Back and the toast with its Undo.

package dev.polymorph.examples.tidemark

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
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSpinner
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun TidemarkRoot(app: TidemarkModel, onDark: (Boolean) -> Unit = {}) {
    val store = app.store
    val session by store.session.collectAsState()
    val settings = session?.state?.settings ?: Settings()
    val theme = Pairings.theme(settings.pairing)
    val dark = when (settings.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        val loader = remember(theme, drawnDark) { TidePicture.loader(theme, drawnDark) }
        CompositionLocalProvider(LocalPMImageLoader provides loader) {
            val current = session
            when {
                current == null -> Outside { Starting() }
                current.state.accountId == null -> Outside { SignInRoute(store, current) }
                else -> CompositionLocalProvider(LocalPMToday provides calendarDate(current.data.lastDay)) {
                    Density(current.state.settings.density) { Frame(app, current) }
                }
            }
        }
    }
}

/** The ground while the stream is built at launch, with a spinner that says what it waits for. */
@Composable
private fun Starting() {
    Box(Modifier.fillMaxSize()) {
        PMInline(justify = dev.polymorph.ui.PMInlineJustify.Center, align = dev.polymorph.ui.PMInlineAlign.Center, p = PMSpaceStep.S8) {
            PMSpinner(label = AppWords.LOADING)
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

private fun label(tab: Tab) = when (tab) {
    Tab.Overview -> Words.Shell.Nav.HOME
    Tab.Reports -> Words.Shell.Nav.REPORTS
    Tab.Accounts -> Words.Shell.Nav.ACCOUNTS
    Tab.Segments -> Words.Shell.Nav.SEGMENTS
    Tab.Annotations -> Words.Shell.Nav.ANNOTATIONS
}

private fun icon(tab: Tab) = when (tab) {
    Tab.Overview -> PMIconRole.Home
    Tab.Reports -> PMIconRole.Document
    Tab.Accounts -> PMIconRole.Team
    Tab.Segments -> PMIconRole.Filter
    Tab.Annotations -> PMIconRole.Comment
}

@Composable
private fun Frame(app: TidemarkModel, session: Session) {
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
    val me = session.me
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            Tab.entries.forEach { tab ->
                PMAppShellNavItem(
                    label = label(tab),
                    icon = icon(tab),
                    current = tab == place.tab,
                    onSelect = { store.router.select(tab) },
                )
            }
        },
        brand = { PMHeading(children = Words.Shell.BRAND, level = PMHeadingLevel.Level4) },
        topbar = PMAppShellTopbar(
            // The rail's brand is not drawn on a phone, so the bar names the product.
            leading = { PMHeading(children = Words.Shell.BRAND, level = PMHeadingLevel.Level4) },
            trailing = {
                PMInline(gap = PMSpaceStep.S2) {
                    if (top != Destination.Search) {
                        PMButton(
                            label = AppWords.SEARCH,
                            icon = PMIconRole.Search,
                            iconOnly = true,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            onClick = { store.router.open(Destination.Search) },
                        )
                    }
                    PMMenu(
                        trigger = { PMAvatarButton(name = me.name, label = AppWords.ACCOUNT_MENU, size = PMControlSize.Sm) },
                        items = listOf(
                            PMMenuEntry.Label(dev.polymorph.ui.PMMenuLabelEntry(label = me.name)),
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.Nav.SETTINGS, icon = PMIconRole.Settings) { store.router.open(Destination.Settings) }),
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
                    Tab.Overview -> OverviewRoute(store, session)
                    Tab.Reports -> ReportsRoute(store, session)
                    Tab.Accounts -> AccountsRoute(store, session)
                    Tab.Segments -> SegmentsRoute(store, session)
                    Tab.Annotations -> AnnotationsRoute(store, session)
                }
                is Destination.Report -> ReportRoute(store, session, top.reportId, null)
                is Destination.NewReport -> ReportRoute(store, session, null, top.kind)
                is Destination.Account -> AccountRoute(store, session, top.accountId)
                is Destination.SegmentForm -> SegmentFormRoute(store, session, top.segmentId)
                Destination.Settings -> SettingsRoute(store, session) { signingOut = true }
                Destination.Search -> SearchRoute(store, session)
            }
            Notice(store)
        }
    }
    PMConfirmDialog(
        title = AppWords.SIGN_OUT_TITLE,
        description = AppWords.SIGN_OUT_BODY,
        confirmLabel = Words.Shell.SIGN_OUT,
        cancelLabel = Words.Settings.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = signingOut,
        onOpenChange = { signingOut = it },
        onConfirm = {
            signingOut = false
            store.signOut()
        },
    )
}

/** Goes where a name says: a tab, a page, or a record by id. A launch's `open` option and a search hit use it. */
fun openPlace(store: TidemarkStore, name: String) {
    val router = store.router
    val tab = Tab.entries.firstOrNull { it.name.equals(name, ignoreCase = true) }
    when {
        tab != null -> router.select(tab)
        name == "settings" -> router.open(Destination.Settings)
        name == "search" -> router.open(Destination.Search)
        name.startsWith("report:") -> router.openOn(Tab.Reports, Destination.Report(name.removePrefix("report:")))
        name.startsWith("account:") -> router.openOn(Tab.Accounts, Destination.Account(name.removePrefix("account:")))
        name == "segment:new" -> router.openOn(Tab.Segments, Destination.SegmentForm(null))
        name.startsWith("segment:") -> router.openOn(Tab.Segments, Destination.SegmentForm(name.removePrefix("segment:")))
        name.startsWith("new:") -> keyOf<ReportKind>(name.removePrefix("new:"))?.let { router.openOn(Tab.Reports, Destination.NewReport(it)) }
    }
}

/** The notice the app shows once, over the page and above the bar. A change offers Undo. */
@Composable
private fun Notice(store: TidemarkStore) {
    val notice by store.notice.collectAsState()
    notice?.let { shown ->
        PMToast(
            id = shown.id.toString(),
            title = shown.title,
            tone = if (shown.success) PMToastTone.Success else PMToastTone.Info,
            action = if (shown.undo != null) PMToastAction(label = Words.Common.UNDO) { store.undo(shown) } else null,
            durationMs = if (shown.undo != null) 8000.0 else null,
            onDismiss = store::clearNotice,
        )
    }
}
