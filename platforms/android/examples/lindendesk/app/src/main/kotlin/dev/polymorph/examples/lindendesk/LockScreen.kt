// Emitted from a screen spec (`polymorph-screen/1`): `LockScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPasswordInputAutoComplete

/** What `LockScreen` shows. `loadStatus` says which of the four load states it is in. */
data class LockModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Lock`. */
    val words: LockWords,
    /** The desk is locked, by the person's first name. */
    val title: String,
    /** The signed-in person's full name, for their avatar. */
    val name: String,
    /** The PIN a demonstration starts with. */
    val hint: String,
    val pin: String,
    /** Why the PIN was refused, or null. */
    val pinError: String?,
) {
    /**
     * The app extends it with values of its own: `LockModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `LockScreen`, one function per action. */
interface LockActions {
    fun onPinChange(value: String)
    fun onUnlock()
    fun onSignOut()
}

/**
 * The locked desk: the person's work kept as it was, behind their desk PIN, with signing out as the
 * way past it.
 */
@Composable
fun LockScreen(model: LockModel, actions: LockActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.title,
        brand = { PMAvatar(name = model.name, size = PMControlSize.Lg) },
        onSubmit = actions::onUnlock,
        cardFooter = {
            PMButton(
                label = model.words.SIGN_OUT,
                appearance = PMButtonAppearance.GhostNeutral,
                icon = PMIconRole.Signout,
                onClick = actions::onSignOut,
            )
        },
        description = { Text(model.words.DESCRIPTION) },
    ) {
        PMFormField(
            label = model.words.PIN,
            description = model.hint,
            error = model.pinError,
            required = true,
        ) {
            PMPasswordInput(
                toggleLabel = model.words.SHOW,
                value = model.pin,
                onChange = actions::onPinChange,
                autoComplete = PMPasswordInputAutoComplete.CurrentPassword,
            )
        }
        PMButton(
            label = model.words.SUBMIT,
            appearance = PMButtonAppearance.SolidAccent,
            icon = PMIconRole.Unlocked,
            type = PMButtonType.Submit,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object LockInert : LockActions {
    override fun onPinChange(value: String) {}
    override fun onUnlock() {}
    override fun onSignOut() {}
}
