// Emitted from a screen spec (`polymorph-screen/1`): `MoreScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `MoreScreen` shows. `loadStatus` says which of the four load states it is in. */
data class MoreModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: MoreWords,
    val signedInAs: String,
    val archiveNote: String,
    val signOutOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `MoreModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `MoreScreen`, one function per action. */
interface MoreActions {
    fun onProfile()
    fun onPeople()
    fun onTemplates()
    fun onArchive()
    fun onHelp()
    fun onSettings()
    fun onSignOutAsk()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOut()
}

/**
 * The rest of Brindle: the person's profile, everyone, the templates, the archive, help, settings
 * and signing out.
 */
@Composable
fun MoreScreen(model: MoreModel, actions: MoreActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        emptyState = PMEmptyStateProps(title = model.words.title),
        description = model.words.description,
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            PMList(label = model.words.list) {
                PMListItem(
                    title = model.words.profile,
                    description = model.signedInAs,
                    onSelect = actions::onProfile,
                    leading = { PMIcon(name = PMIconRole.User) },
                )
                PMListItem(
                    title = model.words.people,
                    description = model.words.peopleNote,
                    onSelect = actions::onPeople,
                    leading = { PMIcon(name = PMIconRole.Team) },
                )
                PMListItem(
                    title = model.words.templates,
                    description = model.words.templatesNote,
                    onSelect = actions::onTemplates,
                    leading = { PMIcon(name = PMIconRole.Duplicate) },
                )
                PMListItem(
                    title = model.words.archive,
                    description = model.archiveNote,
                    onSelect = actions::onArchive,
                    leading = { PMIcon(name = PMIconRole.Archive) },
                )
                PMListItem(
                    title = model.words.help,
                    description = model.words.helpNote,
                    onSelect = actions::onHelp,
                    leading = { PMIcon(name = PMIconRole.Help) },
                )
                PMListItem(
                    title = model.words.settings,
                    description = model.words.settingsNote,
                    onSelect = actions::onSettings,
                    leading = { PMIcon(name = PMIconRole.Settings) },
                )
            }
            PMInline {
                PMButton(
                    label = model.words.signOut,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    icon = PMIconRole.Signout,
                    onClick = actions::onSignOutAsk,
                )
            }
            PMConfirmDialog(
                title = model.words.signOutTitle,
                confirmLabel = model.words.signOut,
                onConfirm = actions::onSignOut,
                description = model.words.signOutBody,
                tone = PMConfirmDialogTone.Accent,
                cancelLabel = model.words.signOutCancel,
                open = model.signOutOpen,
                onOpenChange = actions::onSignOutOpenChange,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object MoreInert : MoreActions {
    override fun onProfile() {}
    override fun onPeople() {}
    override fun onTemplates() {}
    override fun onArchive() {}
    override fun onHelp() {}
    override fun onSettings() {}
    override fun onSignOutAsk() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOut() {}
}
