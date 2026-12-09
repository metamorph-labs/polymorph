// Emitted from a screen spec (`polymorph-screen/1`): `SettingsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitch
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `SettingsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SettingsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: SettingsWords,
    val backLabel: String,
    /** The pairing worn, as system/palette. */
    val pairing: String,
    val pairingOptions: List<PMSelectOptionEntry>,
    val mode: PMModePreference,
    val modeMessages: PMModeSwitchMessages,
    val density: String,
    val densityOptions: List<PMSelectOptionEntry>,
    val startPage: String,
    val startPageOptions: List<PMSelectOptionEntry>,
    val homeSpace: String,
    val spaceOptions: List<PMSelectOptionEntry>,
    val textSize: String,
    val textSizeOptions: List<PMSelectOptionEntry>,
    val showContents: Boolean,
    val reviewMonths: String,
    val reviewOptions: List<PMSelectOptionEntry>,
    val showResolved: Boolean,
    val followOnEdit: Boolean,
    val followOnComment: Boolean,
    /** What this phone keeps, counted. */
    val kept: String,
    val searchesHelp: String,
    /** Whether there is no recent search to clear. */
    val noSearches: Boolean,
    val resetOpen: Boolean,
    val signOutHelp: String,
    val signOutOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `SettingsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SettingsScreen`, one function per action. */
interface SettingsActions {
    fun onBack()
    fun onPairingChange(value: String?)
    fun onModeChange(value: PMModePreference)
    fun onDensityChange(value: String?)
    fun onStartPageChange(value: String?)
    fun onHomeSpaceChange(value: String?)
    fun onTextSizeChange(value: String?)
    fun onShowContentsChange(next: Boolean)
    fun onReviewChange(value: String?)
    fun onShowResolvedChange(next: Boolean)
    fun onFollowOnEditChange(next: Boolean)
    fun onFollowOnCommentChange(next: Boolean)
    fun onClearSearches()
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    /** Puts the wiki back to the seed. */
    fun onReset()
    fun onSignOutAsk()
    fun onSignOutOpenChange(open: Boolean)
    fun onSignOut()
}

/**
 * Settings: the look on this phone, where Brindle opens, how pages read, comments and following,
 * the person's data and the demo's reset, and signing out.
 */
@Composable
fun SettingsScreen(model: SettingsModel, actions: SettingsActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        description = model.words.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
    ) {
        PMSettingsRowGroup(title = model.words.appearance) {
            PMSettingsRow(
                label = model.words.theme,
                control = {
                    PMSelect(
                        options = model.pairingOptions,
                        value = model.pairing,
                        onChange = actions::onPairingChange,
                        ariaLabel = model.words.theme,
                    )
                },
                description = model.words.themeHelp,
            )
            PMSettingsRow(
                label = model.words.mode,
                control = {
                    PMModeSwitch(
                        label = model.words.mode,
                        value = model.mode,
                        onChange = actions::onModeChange,
                        messages = model.modeMessages,
                    )
                },
            )
            PMSettingsRow(
                label = model.words.density,
                control = {
                    PMSelect(
                        options = model.densityOptions,
                        value = model.density,
                        onChange = actions::onDensityChange,
                        ariaLabel = model.words.density,
                    )
                },
                description = model.words.densityHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.start) {
            PMSettingsRow(
                label = model.words.startPage,
                control = {
                    PMSelect(
                        options = model.startPageOptions,
                        value = model.startPage,
                        onChange = actions::onStartPageChange,
                        ariaLabel = model.words.startPage,
                    )
                },
                description = model.words.startHelp,
            )
            PMSettingsRow(
                label = model.words.homeSpace,
                control = {
                    PMSelect(
                        options = model.spaceOptions,
                        value = model.homeSpace,
                        onChange = actions::onHomeSpaceChange,
                        ariaLabel = model.words.homeSpace,
                    )
                },
                description = model.words.homeSpaceHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.reading) {
            PMSettingsRow(
                label = model.words.textSize,
                control = {
                    PMSelect(
                        options = model.textSizeOptions,
                        value = model.textSize,
                        onChange = actions::onTextSizeChange,
                        ariaLabel = model.words.textSize,
                    )
                },
                description = model.words.textSizeHelp,
            )
            PMSettingsRow(
                label = model.words.contents,
                control = {
                    PMSwitch(
                        checked = model.showContents,
                        onCheckedChange = actions::onShowContentsChange,
                        ariaLabel = model.words.contents,
                    )
                },
                description = model.words.contentsHelp,
            )
            PMSettingsRow(
                label = model.words.review,
                control = {
                    PMSelect(
                        options = model.reviewOptions,
                        value = model.reviewMonths,
                        onChange = actions::onReviewChange,
                        ariaLabel = model.words.review,
                    )
                },
                description = model.words.reviewHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.comments) {
            PMSettingsRow(
                label = model.words.resolved,
                control = {
                    PMSwitch(
                        checked = model.showResolved,
                        onCheckedChange = actions::onShowResolvedChange,
                        ariaLabel = model.words.resolved,
                    )
                },
                description = model.words.resolvedHelp,
            )
            PMSettingsRow(
                label = model.words.followEdit,
                control = {
                    PMSwitch(
                        checked = model.followOnEdit,
                        onCheckedChange = actions::onFollowOnEditChange,
                        ariaLabel = model.words.followEdit,
                    )
                },
                description = model.words.followEditHelp,
            )
            PMSettingsRow(
                label = model.words.followComment,
                control = {
                    PMSwitch(
                        checked = model.followOnComment,
                        onCheckedChange = actions::onFollowOnCommentChange,
                        ariaLabel = model.words.followComment,
                    )
                },
                description = model.words.followCommentHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.data) {
            PMSettingsRow(
                label = model.words.kept,
                control = { PMText(tone = PMTextTone.Secondary) { Text(model.kept) } },
            )
            PMSettingsRow(
                label = model.words.searches,
                control = {
                    PMButton(
                        label = model.words.clearSearches,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        disabled = model.noSearches,
                        onClick = actions::onClearSearches,
                    )
                },
                description = model.searchesHelp,
            )
            PMSettingsRow(
                label = model.words.reset,
                control = {
                    PMButton(
                        label = model.words.reset,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = actions::onResetAsk,
                    )
                },
                description = model.words.resetHelp,
            )
        }
        PMSettingsRowGroup(title = model.words.account) {
            PMSettingsRow(
                label = model.words.signOut,
                control = {
                    PMButton(
                        label = model.words.signOut,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Signout,
                        onClick = actions::onSignOutAsk,
                    )
                },
                description = model.signOutHelp,
            )
        }
        PMConfirmDialog(
            title = model.words.resetTitle,
            confirmLabel = model.words.resetConfirm,
            onConfirm = actions::onReset,
            description = model.words.resetBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.resetCancel,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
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

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SettingsInert : SettingsActions {
    override fun onBack() {}
    override fun onPairingChange(value: String?) {}
    override fun onModeChange(value: PMModePreference) {}
    override fun onDensityChange(value: String?) {}
    override fun onStartPageChange(value: String?) {}
    override fun onHomeSpaceChange(value: String?) {}
    override fun onTextSizeChange(value: String?) {}
    override fun onShowContentsChange(next: Boolean) {}
    override fun onReviewChange(value: String?) {}
    override fun onShowResolvedChange(next: Boolean) {}
    override fun onFollowOnEditChange(next: Boolean) {}
    override fun onFollowOnCommentChange(next: Boolean) {}
    override fun onClearSearches() {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
    override fun onSignOutAsk() {}
    override fun onSignOutOpenChange(open: Boolean) {}
    override fun onSignOut() {}
}
