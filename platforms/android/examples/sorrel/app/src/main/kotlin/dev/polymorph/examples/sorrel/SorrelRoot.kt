// The app's frame: the pairing and mode the person chose around everything,
// sign-in before the frame, AppShell with the folders, the labels, Contacts and
// Settings in its drawer, Search in its topbar, Compose in its dock on a
// mailbox, the out-of-office Banner, the screen open over the drawer's
// destination, the system's Back, and the toast above the frame's foot.

package dev.polymorph.examples.sorrel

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
import dev.polymorph.ui.LocalPMFilePicker
import dev.polymorph.ui.LocalPMImageLoader
import dev.polymorph.ui.PMFilePicker
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMAppShell
import dev.polymorph.ui.PMAppShellNavItem
import dev.polymorph.ui.PMAppShellTopbar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMToast
import dev.polymorph.ui.PMToastAction
import dev.polymorph.ui.PMToastTone
import dev.polymorph.ui.ProvidePMTheme
import dev.polymorph.ui.color

@Composable
fun SorrelRoot(app: Sorrel, picker: PMFilePicker? = null, onDark: (Boolean) -> Unit = {}) {
    val state by app.store.state.collectAsState()
    val theme = Pairings.theme(state.pairing)
    // System is the pairing's own mode, which for most pairings is the device's.
    val dark = when (state.mode) {
        ModeChoice.System -> theme.preferredDark
        ModeChoice.Light -> false
        ModeChoice.Dark -> true
    }
    val assets = LocalContext.current.assets
    val loader = remember(assets) { Pictures.loader(assets) }
    ProvidePMTheme(theme, dark = dark) {
        val drawnDark = PM.dark
        SideEffect { onDark(drawnDark) }
        CompositionLocalProvider(LocalPMImageLoader provides loader, LocalPMFilePicker provides picker) {
            if (state.signedIn) {
                Frame(app)
            } else {
                // Sign-in is drawn before the frame, so it keeps clear of the system bars itself.
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(PM.theme.colors.bgApp.color)
                        .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
                        .windowInsetsPadding(WindowInsets.navigationBars.only(WindowInsetsSides.Bottom)),
                ) {
                    SignInRoute(app)
                    Notice(app)
                }
            }
        }
    }
}

/** The notice the app shows once, over the page and above the frame's foot. */
@Composable
private fun Notice(app: Sorrel) {
    val notice by app.notice.collectAsState()
    notice?.let {
        PMToast(
            id = it.id.toString(),
            title = it.title,
            tone = if (it.success) PMToastTone.Success else PMToastTone.Info,
            action = it.action?.let { label ->
                PMToastAction(label) {
                    app.clearNotice()
                    it.onAction?.invoke()
                }
            },
            onDismiss = app::clearNotice,
        )
    }
}

private val folderIcons = mapOf(
    Folder.Inbox to PMIconRole.Inbox,
    Folder.Starred to PMIconRole.Favorite,
    Folder.Snoozed to PMIconRole.Time,
    Folder.Drafts to PMIconRole.Edit,
    Folder.Scheduled to PMIconRole.Calendar,
    Folder.Sent to PMIconRole.Send,
    Folder.Archive to PMIconRole.Archive,
    Folder.Trash to PMIconRole.Delete,
    Folder.All to PMIconRole.Mail,
)

/** The drawer's destinations, the screen open over the current one, and the system's Back through the router. */
@Composable
private fun Frame(app: Sorrel) {
    val spot by app.router.spot.collectAsState()
    val state by app.store.state.collectAsState()
    BackHandler(enabled = spot != Spot()) { app.router.back() }
    val now = state.now
    val conversations = state.conversations
    val root = spot.root
    PMAppShell(
        sidebar = {
            Folder.entries.forEach { folder ->
                val view = View.Of(folder)
                val count = when (folder) {
                    Folder.Inbox -> Mailbox.unreadIn(conversations, view, now, state.account)
                    Folder.Drafts -> app.store.writtenDrafts(state).size
                    else -> 0
                }
                PMAppShellNavItem(
                    label = Words.folder(folder),
                    icon = folderIcons.getValue(folder),
                    current = root == Root.Mail(view),
                    onSelect = { app.router.show(Root.Mail(view)) },
                    end = if (count > 0) {
                        { PMBadge(tone = if (folder == Folder.Inbox) PMBadgeTone.Accent else PMBadgeTone.Neutral, count = count.toDouble()) }
                    } else {
                        null
                    },
                )
            }
            if (state.labels.isNotEmpty()) {
                PMStack(px = PMSpaceStep.S3, py = PMSpaceStep.S3) {
                    PMText(Words.Shell.LABELS, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                }
                state.labels.forEach { label ->
                    val view = View.Labelled(label.id)
                    PMAppShellNavItem(
                        label = label.name,
                        icon = PMIconRole.Tag,
                        current = root == Root.Mail(view),
                        onSelect = { app.router.show(Root.Mail(view)) },
                    )
                }
                PMStack(py = PMSpaceStep.S2) {}
            }
            PMAppShellNavItem(
                label = Words.Shell.CONTACTS,
                icon = PMIconRole.Team,
                current = root == Root.Contacts,
                onSelect = { app.router.show(Root.Contacts) },
            )
            PMAppShellNavItem(
                label = Words.Shell.SETTINGS,
                icon = PMIconRole.Settings,
                current = root == Root.Settings,
                onSelect = { app.router.show(Root.Settings) },
            )
        },
        // The search screen has its own field, so the topbar's Search button is not drawn over it.
        topbar = PMAppShellTopbar(
            trailing = if (spot.top == Destination.Search) null else {
                {
                    PMButton(
                        label = Words.Shell.SEARCH,
                        icon = PMIconRole.Search,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        onClick = { app.router.open(Destination.Search) },
                    )
                }
            },
        ),
        banner = state.preferences?.outOfOffice?.takeIf { it.on && !it.end.isBefore(app.store.whenText.date(now)) }?.let { away ->
            {
                val started = !away.start.isAfter(app.store.whenText.date(now))
                PMBanner(
                    text = if (started) Words.Shell.awayOn(app.store.whenText.day(away.end)) else Words.Shell.awayPlanned(app.store.whenText.day(away.start)),
                    tone = PMBannerTone.Info,
                    action = {
                        PMButton(
                            label = Words.Shell.AWAY_TURN_OFF,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = dev.polymorph.ui.PMControlSize.Sm,
                            onClick = {
                                app.store.preferences { it.copy(outOfOffice = it.outOfOffice.copy(on = false)) }
                                app.notify(Words.Shell.AWAY_TURNED_OFF)
                            },
                        )
                    },
                )
            }
        },
        dock = if (spot.top == null && root is Root.Mail) {
            {
                PMButton(
                    label = Words.Shell.COMPOSE,
                    icon = PMIconRole.Edit,
                    onClick = { app.openDraft(app.store.newDraft()) },
                )
            }
        } else {
            null
        },
        transitionKey = spot.key,
    ) {
        // The toast is the content's, beside the page, so it sits above the frame's foot.
        Box(Modifier.fillMaxSize()) {
            when (val top = spot.top) {
                null -> when (root) {
                    is Root.Mail -> MailboxRoute(app, root.view)
                    Root.Contacts -> ContactsRoute(app)
                    Root.Settings -> SettingsRoute(app)
                }
                is Destination.Thread -> ThreadRoute(app, top.conversationId)
                is Destination.Compose -> ComposeRoute(app, top.draftId)
                Destination.Search -> SearchRoute(app)
                is Destination.Person -> ContactRoute(app, top.contactId)
                is Destination.PersonForm -> ContactFormRoute(app, top.contactId)
                Destination.Labels -> LabelsRoute(app)
                Destination.Replies -> RepliesRoute(app)
                Destination.Filters -> FiltersRoute(app)
            }
            Notice(app)
        }
        Sheets(app)
    }
}
