// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPhoneInput
import dev.polymorph.ui.PMProviderButton
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from the bundled data. */
    val words: SignInWords,
    val tagline: String,
    /** The number typed so far, as E.164. */
    val phone: String,
    /** The providers that sign in at once, in the order the product lists them. */
    val providers: List<SignInProvider>,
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
    /** Sends the code: the Button, and the keyboard's action key in the number. */
    fun onSendCode()
    /** Any provider signs in at once. */
    fun onProvider()
}

/** Outbound's sign-in, first step: a phone number, or a provider that signs in at once. */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        onSubmit = actions::onSendCode,
        description = { Text(model.tagline) },
    ) {
        PMFormField(label = model.words.phoneLabel, error = model.phoneError, required = true) {
            PMPhoneInput(
                value = model.phone,
                onChange = actions::onPhoneChange,
                defaultCountry = "GB",
            )
        }
        PMButton(label = model.words.sendCode, type = PMButtonType.Submit)
        PMSeparator()
        PMStack(gap = PMSpaceStep.S3) {
            model.providers.forEach { provider ->
                key(provider.label) {
                    PMProviderButton(
                        provider = provider.provider,
                        label = provider.label,
                        onClick = actions::onProvider,
                    )
                }
            }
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
