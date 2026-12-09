// The app's frame: the pairing, mode and density the person chose around
// everything, what the members ask the app to provide (pictures, the encoder, the
// file picker, the media player), sign-in before the frame, AppShell with the five
// tabs as its bar on a phone, the screens opened over a tab, the system's Back,
// and the notice above the bar.

package dev.polymorph.examples.fernlight

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import dev.polymorph.ui.LocalPMAudioEngine
import dev.polymorph.ui.LocalPMFilePicker
import dev.polymorph.ui.LocalPMImageEncoder
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.LocalPMToday
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellCompactNavigation
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMDensityScope
import dev.polymorph.ui.PMDensityScopeValue
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color
import java.io.File

@Composable
fun FernlightRoot(app: Fernlight, onDark: (Boolean) -> Unit = {}) {
    val state by app.studio.state.collectAsState()
    val look = state.look
    val theme = Pairings.theme(look.pairing)
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (look.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val context = LocalContext.current
    val loader = remember(context) { Pictures.loader(context.assets, app.files) }
    val sounds = remember(app) { Platforms.sounds(app, File(app.cache ?: context.cacheDir, "sounds")) }
    val picker = remember(context) { arrayOfNulls<Picker>(1) }
    val choose = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris: List<Uri> ->
        picker[0]?.chosen(uris)
    }
    if (picker[0] == null) picker[0] = Picker(context.contentResolver) { types -> choose.launch(types) }
    Platforms.picker = picker[0]
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(
            LocalPMToday provides app.today.calendar(),
            LocalPMImageLoader provides loader,
            LocalPMImageEncoder provides Pictures.encoder,
            LocalPMFilePicker provides picker[0],
            LocalPMAudioEngine provides sounds,
        ) {
            Density(if (state.me != null) state.prefs.density else null) {
                if (state.me != null) {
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

/** The app's media player and file picker, held once for the screens that drive them directly. */
object Platforms {
    var sounds: Sounds? = null
    var picker: Picker? = null

    fun sounds(app: Fernlight, dir: File): Sounds = sounds ?: Sounds(app, dir).also { sounds = it }
}

/**
 * The density Settings chose, over the whole app. A DensityScope is rung 2 of the exception
 * ladder: the person asks for more or less room, as the web app's spacing setting does.
 */
@Composable
private fun Density(density: Density?, content: @Composable () -> Unit) {
    val value = when (density) {
        null, Density.System -> null
        Density.Compact -> PMDensityScopeValue.Compact
        Density.Standard -> PMDensityScopeValue.Standard
        Density.Comfortable -> PMDensityScopeValue.Comfortable
    }
    if (value == null) content() else PMDensityScope(value = value) { content() }
}

/** The notice the app shows once, over the page and above the frame's bar. */
@Composable
private fun Notice(app: Fernlight) {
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
            onDismiss = app::clearNotice,
        )
    }
}

private val tabs = listOf(
    Triple(Tab.Home, Words.Shell.HOME, PMIconRole.Home),
    Triple(Tab.Library, Words.Shell.LIBRARY, PMIconRole.Folder),
    Triple(Tab.Albums, Words.Shell.ALBUMS, PMIconRole.Archive),
    Triple(Tab.Episodes, Words.Shell.EPISODES, PMIconRole.Volume),
    Triple(Tab.Settings, Words.Shell.SETTINGS, PMIconRole.Settings),
)

/** The five tabs, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Fernlight) {
    val place by app.router.place.collectAsState()
    BackHandler(enabled = place.stack.isNotEmpty() || place.tab != Tab.Home) { app.router.back() }
    val top = place.top
    PMAppShell(
        compactNavigation = PMAppShellCompactNavigation.Bar,
        sidebar = {
            tabs.forEach { (tab, label, icon) ->
                PMAppShellNavItem(
                    label = label,
                    icon = icon,
                    current = tab == place.tab,
                    onSelect = { app.router.select(tab) },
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
                    Tab.Library -> LibraryRoute(app)
                    Tab.Albums -> AlbumsRoute(app)
                    Tab.Episodes -> EpisodesRoute(app)
                    Tab.Settings -> SettingsRoute(app)
                }
                is Destination.Photo -> PhotoRoute(app, top.pictureId)
                is Destination.Edit -> EditRoute(app, top)
                is Destination.Add -> AddRoute(app, top.albumId)
                is Destination.AlbumView -> AlbumRoute(app, top.albumId)
                is Destination.EpisodeView -> EpisodeRoute(app, top.episodeId, top.tab)
                is Destination.NewEpisode -> NewEpisodeRoute(app)
            }
            Notice(app)
        }
    }
}
