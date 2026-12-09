// Settings (`screens/SettingsPage.tsx`): the store side of `SettingsScreen`. The web's keyboard
// shortcuts row is left out, since a phone has no shortcuts, and the system and the palette are
// one choice, since the Compose themes carry each system with its own palette.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSegmentedControlOption
import kotlinx.coroutines.launch

@Composable
fun SettingsRoute(store: TidemarkStore, session: Session, onSignOut: () -> Unit) {
    val words = Words.Settings
    val settings = session.state.settings
    val preferences = settings.preferences
    val format = session.format
    val scope = rememberCoroutineScope()
    var resetting by rememberSaveable { mutableStateOf(false) }
    fun settle(change: (Settings) -> Settings) = store.dispatch(Action.SetSettings(change))
    fun prefer(change: (Preferences) -> Preferences) = store.dispatch(Action.SetPreferences(change))

    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = words,
            phone = AppWords,
            mode = when (settings.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(
                light = words.mode(ModeChoice.Light),
                dark = words.mode(ModeChoice.Dark),
                system = words.mode(ModeChoice.System),
            ),
            pairing = settings.pairing,
            pairingOptions = Pairings.options,
            density = settings.density.value,
            densityOptions = options(Density.entries.map { it.value to words.density(it) }),
            weekStart = preferences.weekStart.day.toString(),
            weekStartOptions = listOf(WeekStart.Monday, WeekStart.Sunday, WeekStart.Saturday).map {
                PMSegmentedControlOption(value = it.day.toString(), label = words.weekStart(it))
            },
            currency = preferences.currency.value,
            currencyOptions = options(Currency.entries.map { it.value to "${it.value} · ${words.currency(it)}" }),
            locale = preferences.locale.value,
            localeOptions = options(NumberLocale.entries.map { it.value to words.locale(it) }),
            localeHelp = words.localeHelp(format.value(1_250_000 * format.rate, ValueUnit.Money)),
            zone = preferences.zone,
            zoneOptions = options(Formats.ZONES.map { it.key to it.label }),
            load = settings.load.value,
            loadOptions = LoadSpeed.entries.map { PMSegmentedControlOption(value = it.value, label = words.load(it)) },
            resetOpen = resetting,
            name = session.me.name,
            title = session.me.title,
        ),
        actions = object : SettingsActions {
            override fun onBack() {
                store.router.back()
            }

            override fun onRetry() = Unit

            override fun onModeChange(value: PMModePreference) = settle {
                it.copy(
                    mode = when (value) {
                        PMModePreference.System -> ModeChoice.System
                        PMModePreference.Light -> ModeChoice.Light
                        PMModePreference.Dark -> ModeChoice.Dark
                    },
                )
            }

            override fun onPairingChange(value: String?) {
                value?.let { pairing -> settle { it.copy(pairing = pairing) } }
            }

            override fun onDensityChange(value: String?) {
                keyOf<Density>(value)?.let { density -> settle { it.copy(density = density) } }
            }

            override fun onWeekStartChange(value: String) {
                WeekStart.entries.firstOrNull { it.day.toString() == value }?.let { start -> prefer { it.copy(weekStart = start) } }
            }

            override fun onCurrencyChange(value: String?) {
                keyOf<Currency>(value)?.let { currency -> prefer { it.copy(currency = currency) } }
            }

            override fun onLocaleChange(value: String?) {
                keyOf<NumberLocale>(value)?.let { locale -> prefer { it.copy(locale = locale) } }
            }

            override fun onZoneChange(value: String?) {
                value?.let { zone -> prefer { it.copy(zone = zone) } }
            }

            override fun onLoadChange(value: String) {
                keyOf<LoadSpeed>(value)?.let { load -> settle { it.copy(load = load) } }
            }

            override fun onReset() {
                resetting = true
            }

            override fun onResetOpenChange(open: Boolean) {
                resetting = open
            }

            override fun onResetConfirm() {
                resetting = false
                scope.launch {
                    store.reset()
                    store.notify(words.RESET_DONE)
                }
            }

            override fun onSignOut() = onSignOut()
        },
    )
}
