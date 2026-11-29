// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPhoneInput
import dev.polymorph.ui.PMProviderButton
import dev.polymorph.ui.PMProviderButtonProvider
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from the bundled data. */
    val words: SignInWords,
    val tagline: String,
    /** The number typed so far, as E.164. */
    val phone: String,
    /** The first provider's words. A binding takes no index, so each provider is an input. */
    val appleLabel: String,
    val googleLabel: String,
    /** What a refused step lacks, or null. */
    val phoneError: String?,
) {
    /**
     * The app extends it with values of its own: `SignInModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SignInScreen`, one function per action. */
interface SignInActions {
    fun onPhoneChange(value: String)
    fun onSendCode()
    /** Either provider signs in at once. */
    fun onProvider()
}

/** Outbound's sign-in, first step: a phone number, or a provider that signs in at once. */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        description = { Text(model.tagline) },
        title = model.words.title,
    ) {
        PMFormField(error = model.phoneError, label = model.words.phoneLabel, required = true) {
            PMPhoneInput(
                defaultCountry = "GB",
                onChange = actions::onPhoneChange,
                value = model.phone,
            )
        }
        PMButton(label = model.words.sendCode, onClick = actions::onSendCode)
        PMSeparator()
        PMGrid(columns = PMGridColumns.Columns1, gap = PMSpaceStep.S3) {
            PMButton(
                label = model.appleLabel,
                onClick = actions::onProvider,
                appearance = PMButtonAppearance.OutlineNeutral,
            )
            PMProviderButton(
                label = model.googleLabel,
                onClick = actions::onProvider,
                provider = PMProviderButtonProvider.Google,
            )
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SignInInert : SignInActions {
    override fun onPhoneChange(value: String) {}
    override fun onSendCode() {}
    override fun onProvider() {}
}
