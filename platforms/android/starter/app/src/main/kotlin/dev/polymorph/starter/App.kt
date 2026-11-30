// The app's root: the theme once, AppShell as the frame around the page of the
// destination shown, and the system's Back.

package dev.polymorph.starter

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.ProvidePMTheme

@Composable
fun App(store: Store, onDark: (Boolean) -> Unit) {
    val theme = pairing(store.pairing) ?: PMThemes.default
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (store.mode) {
        PMModePreference.System -> theme.preferredDark
        PMModePreference.Light -> false
        PMModePreference.Dark -> true
    }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        BackHandler(enabled = store.destination != Destination.Home) { store.back() }
        PMAppShell(
            compactNavigation = PMAppShellCompactNavigation.Bar,
            sidebar = {
                PMAppShellNavItem(
                    label = "Home",
                    icon = PMIconRole.Home,
                    current = store.destination == Destination.Home,
                    onSelect = { store.destination = Destination.Home },
                )
                PMAppShellNavItem(
                    label = "Settings",
                    icon = PMIconRole.Settings,
                    current = store.destination == Destination.Settings,
                    onSelect = { store.destination = Destination.Settings },
                )
            },
            transitionKey = store.destination.name,
        ) {
            when (store.destination) {
                Destination.Home -> HomeScreen(
                    model = HomeModel(loadStatus = store.status(empty = items.isEmpty()), items = items),
                    actions = object : HomeActions {
                        override fun onRetry() = store.retry()
                    },
                )
                Destination.Settings -> SettingsPage(store)
            }
        }
    }
}

/** One row of the first page. */
data class Item(val id: String, val title: String, val detail: String)

private val items = listOf("First", "Second", "Third", "Fourth").map {
    Item(id = it.lowercase(), title = "$it item", detail = "A row of the list the app shows first.")
}
