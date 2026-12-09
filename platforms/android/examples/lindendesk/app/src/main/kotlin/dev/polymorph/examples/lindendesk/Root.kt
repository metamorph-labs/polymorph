// The app's frame: the pairing and mode the person chose around everything, sign-in and the lock
// before the frame, AppShell with the role's tabs as its bar on a phone, Book and the account menu
// at the top, the screens opened over a tab, the visit sheet over any of them, the system's Back,
// the tour and the toast with its Undo.

package dev.polymorph.examples.lindendesk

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
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMAppShellTopbar
import dev.polymorph.ui.PMAvatarButton
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.PMTour
import dev.polymorph.ui.PMTourMessages
import dev.polymorph.ui.PMTourStep
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color
import kotlinx.coroutines.delay

@Composable
fun LindenDeskRoot(app: LindenDeskModel, onDark: (Boolean) -> Unit = {}) {
    val desk = app.desk
    val state by desk.state.collectAsState()
    val pairing = state?.prefs?.pairing ?: Prefs.DEFAULT_PAIRING
    val mode = state?.prefs?.mode ?: ModeChoice.System
    val theme = Pairings.theme(pairing)
    val dark = when (mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val assets = LocalContext.current.assets
    val loader = remember(assets) { Pictures.loader(assets) }
    // The clinics' clock moves on while the app is open, so a visit turns late as it would at a desk.
    LaunchedEffect(desk) {
        while (true) {
            desk.tick()
            delay(15_000)
        }
    }
    val now by desk.now.collectAsState()
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(LocalPMToday provides calendarDate(now.day), LocalPMImageLoader provides loader) {
            val current = state
            when {
                current == null -> Box(Modifier.fillMaxSize().background(PM.theme.colors.bgApp.color))
                current.accountId == null -> Outside { SignInRoute(app, current) }
                current.locked -> Outside { LockRoute(app, current) }
                else -> Density(current.prefs.density) { Frame(app, current, now) }
            }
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
private fun Density(density: Density?, content: @Composable () -> Unit) {
    when (density) {
        null -> content()
        Density.Compact -> PMDensityScope(value = PMDensityScopeValue.Compact) { content() }
        Density.Standard -> PMDensityScope(value = PMDensityScopeValue.Standard) { content() }
        Density.Comfortable -> PMDensityScope(value = PMDensityScopeValue.Comfortable) { content() }
    }
}

private fun label(tab: Tab) = when (tab) {
    Tab.Today -> Words.Nav.TODAY
    Tab.Calendar -> Words.Nav.CALENDAR
    Tab.Patients -> Words.Nav.PATIENTS
    Tab.Waiting -> Words.Nav.WAITING
    Tab.Rota -> Words.Nav.ROTA
    Tab.Settings -> Words.Nav.SETTINGS
    Tab.More -> Words.Nav.MORE
}

private val tabIcons = mapOf(
    Tab.Today to PMIconRole.Home,
    Tab.Calendar to PMIconRole.Calendar,
    Tab.Patients to PMIconRole.Team,
    Tab.Waiting to PMIconRole.Time,
    Tab.Rota to PMIconRole.Table,
    Tab.Settings to PMIconRole.Settings,
    Tab.More to PMIconRole.Menu,
)

/** The tab a screen opened over the tabs belongs to, so the bar marks where the person is. */
private fun owner(destination: Destination?, tabs: List<Tab>, tab: Tab): Tab = when (destination) {
    Destination.Rota -> if (Tab.Rota in tabs) Tab.Rota else Tab.More
    Destination.Settings -> if (Tab.Settings in tabs) Tab.Settings else Tab.More
    Destination.Clinics, Destination.Insights -> Tab.More
    else -> tab
}

@Composable
private fun Frame(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val place by desk.router.place.collectAsState()
    val opening by app.opening.collectAsState()
    LaunchedEffect(opening) {
        opening?.let { open(desk, state, it) }
        app.opened()
    }
    val me = state.me
    val tabs = Rights.tabs(me.role)
    val sheets = app.sheets
    BackHandler(enabled = place != Place() && sheets.visitId == null) { desk.router.back() }
    val top = place.top
    val shown = owner(top, tabs, place.tab)
    var signingOut by rememberSaveable { mutableStateOf(false) }
    val changes = if (state.can.manage) Rota.monthsWithChanges(state.shifts) else emptyList()
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            tabs.forEach { tab ->
                PMAppShellNavItem(
                    label = label(tab),
                    icon = tabIcons.getValue(tab),
                    current = tab == shown,
                    onSelect = { desk.router.select(tab) },
                )
            }
        },
        brand = { PMHeading(children = Words.Product.NAME, level = PMHeadingLevel.Level4) },
        topbar = PMAppShellTopbar(
            // The rail's brand is not drawn on a phone, so the bar names the product.
            leading = { PMHeading(children = Words.Product.NAME, level = PMHeadingLevel.Level4) },
            trailing = {
                PMInline(gap = PMSpaceStep.S2) {
                    if (state.can.desk && top != Destination.Book) {
                        PMButton(
                            label = Words.Shell.BOOK,
                            ariaLabel = Words.Shell.BOOK_LABEL,
                            icon = PMIconRole.Add,
                            appearance = PMButtonAppearance.SolidAccent,
                            size = PMControlSize.Sm,
                            onClick = { desk.router.open(Destination.Book) },
                        )
                    }
                    PMMenu(
                        trigger = { PMAvatarButton(name = me.name, label = Words.Shell.account(me.name), size = PMControlSize.Sm) },
                        items = listOf(
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.SETTINGS, icon = PMIconRole.Settings) { openSettings(desk, tabs) }),
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.LOCK, icon = PMIconRole.Locked) { desk.dispatch(Action.Lock(true)) }),
                            PMMenuEntry.Separator,
                            PMMenuEntry.Item(PMMenuItemEntry(label = Words.Shell.SIGN_OUT, icon = PMIconRole.Signout) { signingOut = true }),
                        ),
                    )
                }
            },
        ),
        banner = changes.firstOrNull()?.takeIf { top != Destination.Rota && place.tab != Tab.Rota }?.let { month ->
            {
                PMBanner(
                    text = Words.Shell.draftBanner(state.format.month(month), Rota.monthStatus(state.shifts, month, null).changes),
                    tone = PMBannerTone.Info,
                    action = {
                        PMButton(
                            label = Words.Shell.DRAFT_BANNER_ACTION,
                            appearance = PMButtonAppearance.OutlineNeutral,
                            size = PMControlSize.Sm,
                            onClick = { app.rotaMonth = month; openRota(desk, tabs) },
                        )
                    },
                )
            }
        },
        transitionKey = "${place.tab}/${place.stack.size}/$top",
    ) {
        Box(Modifier.fillMaxSize()) {
            when (top) {
                null -> when (place.tab) {
                    Tab.Today -> TodayRoute(app, state, now)
                    Tab.Calendar -> CalendarRoute(app, state, now)
                    Tab.Patients -> PatientsRoute(app, state, now)
                    Tab.Waiting -> WaitingRoute(app, state, now)
                    Tab.Rota -> RotaRoute(app, state, now)
                    Tab.Settings -> SettingsRoute(app, state, now)
                    Tab.More -> MoreRoute(app, state)
                }
                is Destination.PatientRecord -> PatientRoute(app, state, now, top.patientId)
                Destination.Book -> BookRoute(app, state, now)
                Destination.Intake -> IntakeRoute(app, state, now)
                Destination.Rota -> RotaRoute(app, state, now)
                Destination.Clinics -> ClinicsRoute(app, state, now)
                Destination.Insights -> InsightsRoute(app, state, now)
                Destination.Settings -> SettingsRoute(app, state, now)
            }
            VisitSheets(app, state, now)
            Tour(app, state, visible = place.tab == Tab.Today && top == null)
            Notice(desk)
        }
    }
    PMConfirmDialog(
        title = Words.Shell.SIGN_OUT_TITLE,
        description = Words.Shell.SIGN_OUT_BODY,
        confirmLabel = Words.Shell.SIGN_OUT_CONFIRM,
        cancelLabel = Words.Shell.SIGN_OUT_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = signingOut,
        onOpenChange = { signingOut = it },
        onConfirm = {
            signingOut = false
            app.sheets.close()
            desk.signOut()
        },
    )
}

fun openSettings(desk: Desk, tabs: List<Tab>) {
    if (Tab.Settings in tabs) desk.router.select(Tab.Settings) else desk.router.open(Destination.Settings)
}

fun openRota(desk: Desk, tabs: List<Tab>) {
    if (Tab.Rota in tabs) desk.router.select(Tab.Rota) else desk.router.open(Destination.Rota)
}

/** Applies a launch's `open` option: a tab, a page, or `patient:<id>`. */
private fun open(desk: Desk, state: AppState, name: String) {
    val tabs = Rights.tabs(state.me.role)
    val tab = Tab.entries.firstOrNull { it.name.equals(name, ignoreCase = true) && it in tabs }
    when {
        tab != null -> desk.router.select(tab)
        name.startsWith("patient:") -> desk.router.open(Destination.PatientRecord(name.removePrefix("patient:")))
        name == "book" && state.can.desk -> desk.router.open(Destination.Book)
        name == "intake" && state.can.records -> desk.router.open(Destination.Intake)
        name == "rota" -> openRota(desk, tabs)
        name == "clinics" -> desk.router.open(Destination.Clinics)
        name == "insights" && state.can.manage -> desk.router.open(Destination.Insights)
        name == "settings" -> openSettings(desk, tabs)
    }
}

/** The notice the app shows once, over the page and above the bar. A change offers Undo. */
@Composable
private fun Notice(desk: Desk) {
    val notice by desk.notice.collectAsState()
    notice?.let {
        PMToast(
            id = it.id.toString(),
            title = it.title,
            tone = if (it.success) PMToastTone.Success else PMToastTone.Info,
            action = if (it.undo) PMToastAction(label = Words.Undo.ACTION) { desk.undo() } else null,
            onDismiss = desk::clearNotice,
        )
    }
}

/**
 * The tour on the first visit to Today. On a phone each step is a sheet that points at nothing,
 * so the steps name where things are.
 */
@Composable
private fun Tour(app: LindenDeskModel, state: AppState, visible: Boolean) {
    val me = state.me
    val toured = me.id in state.prefs.toured
    var step by remember { mutableDoubleStateOf(0.0) }
    val steps = buildList {
        add(PMTourStep(id = "welcome", title = Words.Tour.WELCOME_TITLE, body = Words.Tour.WELCOME_BODY))
        add(PMTourStep(id = "day", title = Words.Tour.DAY_TITLE, body = Words.Tour.DAY_BODY))
        if (state.can.desk) {
            add(PMTourStep(id = "arrivals", title = Words.Tour.ARRIVALS_TITLE, body = Words.Tour.ARRIVALS_BODY))
            add(PMTourStep(id = "book", title = Words.Tour.BOOK_TITLE, body = Words.Tour.BOOK_BODY))
        }
        add(PMTourStep(id = "help", title = Words.Tour.HELP_TITLE, body = Words.Tour.HELP_BODY))
    }
    PMTour(
        steps = steps,
        open = visible && !toured && app.sheets.visitId == null,
        onEnd = {
            step = 0.0
            app.desk.dispatch(Action.Toured(me.id, true))
        },
        step = step,
        onStepChange = { step = it },
        messages = PMTourMessages(
            next = Words.Tour.NEXT,
            previous = Words.Tour.PREVIOUS,
            done = Words.Tour.DONE,
            close = Words.Tour.CLOSE,
            position = { position, count -> Words.Tour.position(position.toInt(), count.toInt()) },
        ),
    )
}
