// Emitted from a screen spec (`polymorph-screen/1`): `SignInCodeScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMOTPInput
import dev.polymorph.ui.PMOTPInputLength

/** What `SignInCodeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInCodeModel(
    val loadStatus: PMLoadStatus,
    val words: SignInWords,
    val backLabel: String,
    /** The digits typed so far. */
    val code: String,
    /** What a refused step lacks, or null. */
    val codeError: String?,
) {
    /**
     * The app extends it with values of its own: `SignInCodeModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SignInCodeScreen`, one function per action. */
interface SignInCodeActions {
    fun onCodeChange(value: String)
    fun onVerify()
    /** Returns to the phone number. */
    fun onBack()
}

/** Outbound's sign-in, second step: the six-digit code sent to the phone. */
@Composable
fun SignInCodeScreen(model: SignInCodeModel, actions: SignInCodeActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        backAction = {
            PMButton(
                label = model.backLabel,
                appearance = PMButtonAppearance.GhostNeutral,
                icon = PMIconRole.Back,
                onClick = actions::onBack,
            )
        },
        onSubmit = actions::onVerify,
    ) {
        PMFormField(
            label = model.words.codeLabel,
            description = model.words.codeHint,
            error = model.codeError,
            required = true,
        ) {
            PMOTPInput(
                length = PMOTPInputLength.Length6,
                value = model.code,
                onChange = actions::onCodeChange,
            )
        }
        PMButton(label = model.words.verify, type = PMButtonType.Submit)
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SignInCodeInert : SignInCodeActions {
    override fun onCodeChange(value: String) {}
    override fun onVerify() {}
    override fun onBack() {}
}
