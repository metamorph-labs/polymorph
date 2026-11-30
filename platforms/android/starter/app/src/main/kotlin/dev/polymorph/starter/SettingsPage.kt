// The second destination: the theme and the mode the app is drawn in.

package dev.polymorph.starter

import androidx.compose.runtime.Composable
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup

/** Every pairing the token package carries, `plain/neutral` read as "Plain, neutral". */
private val pairings = PMThemes.catalogue.map {
    PMSelectOptionEntry.Option(
        PMSelectOption(value = it.id, label = "${it.pairing.system.replaceFirstChar(Char::uppercase)}, ${it.pairing.palette}"),
    )
}

@Composable
fun SettingsPage(store: Store) {
    PMSettingsPage(loadStatus = store.status(empty = false), onRetry = store::retry, title = "Settings") {
        PMSettingsRowGroup(title = "Appearance") {
            PMSettingsRow(
                label = "Theme",
                control = {
                    PMSelect(options = pairings, value = store.pairing, onChange = { it?.let { id -> store.pairing = id } })
                },
            )
            PMSettingsRow(
                label = "Mode",
                control = { PMModeSwitch(label = "Mode", value = store.mode, onChange = { store.mode = it }) },
            )
        }
    }
}
