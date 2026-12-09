// Settings (`screens/SettingsPage.tsx`): the store side of `SettingsScreen`. The system and the
// palette are one choice, since the Compose themes carry each system with its own palette.

package dev.polymorph.examples.plumbline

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

/** The days without activity a person may choose before an open deal counts as stalled. */
private val STALLED_CHOICES = listOf(7, 10, 14, 21, 30)

@Composable
fun SettingsRoute(store: PlumblineStore, state: AppState, onSignOut: () -> Unit) {
    val words = Words.SettingsPage
    val settings = state.settings
    val scope = rememberCoroutineScope()
    var resetting by rememberSaveable { mutableStateOf(false) }
    val me = state.person(state.accountId)
    val today = store.today()
    fun settle(change: (Settings) -> Settings) = store.dispatch(Action.SetSettings(change))
    val named = Periods.quarterName(Periods.quarterOf(today, settings.fiscalStart), settings.fiscalStart)

    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = words,
            mode = when (settings.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(light = words.LIGHT, dark = words.DARK, system = words.SYSTEM_MODE),
            pairing = settings.pairing,
            pairingOptions = Pairings.options,
            density = settings.density.key,
            densityOptions = options(Density.entries.map { it.key to words.density(it) }),
            fiscal = settings.fiscalStart.toString(),
            fiscalOptions = options(words.MONTHS.mapIndexed { index, month -> index.toString() to month }),
            fiscalHelp = words.fiscalHelp(Words.Common.quarter(named.first, named.second, settings.fiscalStart != 0)),
            stalled = settings.stalledDays.toString(),
            stalledOptions = options(STALLED_CHOICES.map { it.toString() to words.stalledDays(it) }),
            load = settings.load.key,
            loadOptions = LoadSpeed.entries.map { PMSegmentedControlOption(value = it.key, label = words.load(it)) },
            resetOpen = resetting,
            name = me?.name ?: "",
            title = me?.title ?: "",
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

            override fun onFiscalChange(value: String?) {
                value?.toIntOrNull()?.let { month -> settle { it.copy(fiscalStart = month) } }
            }

            override fun onStalledChange(value: String?) {
                value?.toIntOrNull()?.let { days -> settle { it.copy(stalledDays = days) } }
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
