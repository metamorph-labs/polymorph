// The store sides of `MoreScreen` and `SettingsScreen`.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import kotlinx.coroutines.launch

/** A page More opens. */
data class MorePage(val id: String, val label: String, val help: String)

@Composable
fun MoreRoute(app: LindenDeskModel, state: AppState) {
    val desk = app.desk
    val pages = buildList {
        add(MorePage("rota", Words.Nav.ROTA, Words.More.ROTA_HELP))
        add(MorePage("clinics", Words.Nav.CLINICS, Words.More.CLINICS_HELP))
        if (state.can.manage) add(MorePage("insights", Words.Nav.INSIGHTS, Words.More.INSIGHTS_HELP))
        add(MorePage("settings", Words.Nav.SETTINGS, Words.More.SETTINGS_HELP))
    }
    MoreScreen(
        model = MoreModel(loadStatus = PMLoadStatus.Ready, words = Words.More, pages = pages),
        actions = object : MoreActions {
            override fun onOpen(page: String) = when (page) {
                "rota" -> desk.router.open(Destination.Rota)
                "clinics" -> desk.router.open(Destination.Clinics)
                "insights" -> desk.router.open(Destination.Insights)
                else -> desk.router.open(Destination.Settings)
            }
        },
    )
}

private fun pinErrors(current: String, next: String, repeat: String, pin: String): Map<String, String> = buildMap {
    when {
        current.isBlank() -> put("pin-current", Words.Settings.PIN_CURRENT_REQUIRED)
        current != pin -> put("pin-current", Words.Settings.PIN_CURRENT_WRONG)
    }
    when {
        next.isBlank() -> put("pin-next", Words.Settings.PIN_NEXT_REQUIRED)
        !Regex("^\\d{4,6}$").matches(next) -> put("pin-next", Words.Settings.PIN_NEXT_SHAPE)
        next == pin -> put("pin-next", Words.Settings.PIN_NEXT_SAME)
        next.toSet().size == 1 -> put("pin-next", Words.Settings.PIN_NEXT_WEAK)
    }
    when {
        repeat.isBlank() -> put("pin-repeat", Words.Settings.PIN_REPEAT_REQUIRED)
        repeat != next -> put("pin-repeat", Words.Settings.PIN_REPEAT_DIFFERS)
    }
}

@Composable
fun SettingsRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val scope = rememberCoroutineScope()
    val prefs = state.prefs
    val me = state.me
    val format = state.format
    var pinOpen by rememberSaveable { mutableStateOf(false) }
    var current by rememberSaveable { mutableStateOf("") }
    var next by rememberSaveable { mutableStateOf("") }
    var repeat by rememberSaveable { mutableStateOf("") }
    var pinTried by rememberSaveable { mutableStateOf(false) }
    var resetOpen by rememberSaveable { mutableStateOf(false) }
    var signOutOpen by rememberSaveable { mutableStateOf(false) }
    val pin = state.pins[me.id] ?: AppState.SEEDED_PIN
    val errors = if (pinTried) pinErrors(current, next, repeat, pin) else emptyMap()
    fun set(change: (Prefs) -> Prefs) = desk.dispatch(Action.SetPrefs(change))
    val weekdayNames = (0..6).associateWith { format.weekday(it, long = true) }
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.Settings,
            name = me.name,
            role = Words.role(me.role),
            ownClinic = me.clinicIds.mapNotNull { state.clinic(it)?.name }.joinToString(", ").ifBlank { Words.Common.ALL_CLINICS },
            pairing = prefs.pairing,
            pairingOptions = Pairings.options,
            mode = when (prefs.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(light = Words.Settings.MODE_LIGHT, dark = Words.Settings.MODE_DARK, system = Words.Settings.MODE_SYSTEM),
            density = prefs.density?.value ?: "theme",
            densityOptions = options(
                "theme" to Words.Settings.DENSITY_THEME,
                Density.Compact.value to Words.Settings.DENSITY_COMPACT,
                Density.Standard.value to Words.Settings.DENSITY_STANDARD,
                Density.Comfortable.value to Words.Settings.DENSITY_COMFORTABLE,
            ),
            region = prefs.region.value,
            regionOptions = options(Region.GB.value to Words.Settings.REGION_GB, Region.US.value to Words.Settings.REGION_US),
            clock = prefs.clock.value,
            clockOptions = options(
                ClockChoice.Region.value to Words.Settings.CLOCK_REGION,
                ClockChoice.H12.value to Words.Settings.CLOCK_12,
                ClockChoice.H24.value to Words.Settings.CLOCK_24,
            ),
            weekStart = prefs.weekStart.value,
            weekStartOptions = options(
                WeekStartChoice.Region.value to Words.Settings.CLOCK_REGION,
                WeekStartChoice.Monday.value to weekdayNames.getValue(1),
                WeekStartChoice.Sunday.value to weekdayNames.getValue(0),
                WeekStartChoice.Saturday.value to weekdayNames.getValue(6),
            ),
            sample = Words.Settings.sampleText(format.longDay(now.day), format.time(now.minute), weekdayNames.getValue(format.firstDay)),
            clinic = prefs.clinicId ?: "own",
            clinicOptions = options(listOf("own" to Words.Settings.OWN_CLINIC) + state.clinics.map { it.id to it.name }),
            pinOpen = pinOpen,
            pinDescription = Words.Settings.pinDescription(AppState.SEEDED_PIN),
            pinErrors = errors.map { (id, text) -> PMErrorSummaryError(text, id) },
            pinCurrent = current,
            pinCurrentError = errors["pin-current"],
            pinNext = next,
            pinNextError = errors["pin-next"],
            pinRepeat = repeat,
            pinRepeatError = errors["pin-repeat"],
            resetOpen = resetOpen,
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onRetry() = Unit
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> set { it.copy(pairing = pairing) } }
            }

            override fun onModeChange(value: PMModePreference) = set {
                it.copy(
                    mode = when (value) {
                        PMModePreference.System -> ModeChoice.System
                        PMModePreference.Light -> ModeChoice.Light
                        PMModePreference.Dark -> ModeChoice.Dark
                    },
                )
            }

            override fun onDensityChange(value: String?) = set { prefs -> prefs.copy(density = Density.entries.firstOrNull { it.value == value }) }
            override fun onRegionChange(value: String?) = set { prefs -> prefs.copy(region = Region.entries.firstOrNull { it.value == value } ?: Region.GB) }
            override fun onClockChange(value: String?) = set { prefs -> prefs.copy(clock = ClockChoice.entries.firstOrNull { it.value == value } ?: ClockChoice.Region) }
            override fun onWeekStartChange(value: String?) = set { prefs -> prefs.copy(weekStart = WeekStartChoice.entries.firstOrNull { it.value == value } ?: WeekStartChoice.Region) }
            override fun onClinicChange(value: String?) = set { it.copy(clinicId = value?.takeUnless { id -> id == "own" }) }

            override fun onTour() {
                desk.dispatch(Action.Toured(me.id, false))
                desk.router.select(Tab.Today)
            }

            override fun onLock() = desk.dispatch(Action.Lock(true))

            override fun onPinOpenChange(open: Boolean) {
                pinOpen = open
                if (!open) {
                    current = ""
                    next = ""
                    repeat = ""
                    pinTried = false
                }
            }

            override fun onPinAsk() {
                pinOpen = true
            }

            override fun onPinCurrentChange(value: String) {
                current = value
            }

            override fun onPinNextChange(value: String) {
                next = value
            }

            override fun onPinRepeatChange(value: String) {
                repeat = value
            }

            override fun onPinSave() {
                pinTried = true
                if (pinErrors(current, next, repeat, pin).isEmpty()) {
                    desk.dispatch(Action.Pin(me.id, next))
                    desk.notify(Words.Settings.PIN_SAVED)
                    onPinOpenChange(false)
                }
            }

            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }

            override fun onResetAsk() {
                resetOpen = true
            }

            override fun onReset() {
                resetOpen = false
                scope.launch {
                    desk.reset()
                    app.sheets.close()
                    desk.notify(Words.Settings.RESET_DONE)
                }
            }

            override fun onSignOutOpenChange(open: Boolean) {
                signOutOpen = open
            }

            override fun onSignOutAsk() {
                signOutOpen = true
            }

            override fun onSignOut() {
                signOutOpen = false
                app.sheets.close()
                desk.signOut()
            }
        },
    )
}
