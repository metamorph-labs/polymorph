// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fennel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPasswordInputAutoComplete
import dev.polymorph.ui.PMProviderButton
import dev.polymorph.ui.PMProviderButtonProvider
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: SignInWords,
    /** Why the last press of Sign in did not sign in. */
    val failure: Failure,
    val email: String,
    val emailError: String?,
    val password: String,
    val passwordError: String?,
    val providerOpen: Boolean,
    val providerWorking: Boolean,
    val resetOpen: Boolean,
) {
    enum class Failure(val value: String) {
        None("none"),
        Wrong("wrong"),
        Provider("provider"),
    }

    /**
     * The app extends it with values of its own: `SignInModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SignInScreen`, one function per action. */
interface SignInActions {
    fun onEmailChange(value: String)
    fun onPasswordChange(value: String)
    /** Checks the address and the password, and signs in when they match. */
    fun onSignIn()
    /** Back to the welcome. */
    fun onBack()
    /** Opens the reset. */
    fun onForgot(href: String)
    /** Opens sign-up. */
    fun onSignUp(href: String)
    fun onProviderAsk()
    fun onProviderOpenChange(open: Boolean)
    fun onProviderCancel()
    /** Signs in as the stand-in provider's person. */
    fun onProvider()
    /** Signs in as Marta Osei. */
    fun onDemo()
    fun onResetAsk()
    fun onResetOpenChange(open: Boolean)
    /** Puts the seed back. */
    fun onReset()
}

/**
 * Fennel's sign-in: an email address and a password, the stand-in Google, Marta's account for a
 * visitor who is just looking, and the way to put the demo back.
 */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.title,
        backAction = {
            PMButton(
                label = model.words.back,
                appearance = PMButtonAppearance.GhostNeutral,
                size = PMControlSize.Sm,
                icon = PMIconRole.Back,
                onClick = actions::onBack,
            )
        },
        onSubmit = actions::onSignIn,
        cardFooter = {
            PMInline(
                gap = PMSpaceStep.S2,
                align = PMInlineAlign.Center,
                justify = PMInlineJustify.Center,
                wrap = true,
            ) {
                PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.words.none) }
                PMLink(
                    href = "#sign-up",
                    onNavigate = actions::onSignUp,
                    children = model.words.signUp,
                )
            }
        },
        description = { Text(model.words.description) },
    ) {
        when (model.failure) {
            SignInModel.Failure.Wrong -> {
                PMAlert(tone = PMAlertTone.Danger, title = model.words.wrongTitle) {
                    Text(model.words.wrongBody)
                }
            }
            SignInModel.Failure.Provider -> {
                PMAlert(tone = PMAlertTone.Info, title = model.words.providerTitle) {
                    Text(model.words.providerBody)
                }
            }
            else -> {}
        }
        PMFormField(label = model.words.email, error = model.emailError, required = true) {
            PMInput(
                value = model.email,
                onChange = actions::onEmailChange,
                type = PMInputType.Email,
                autoComplete = "email",
            )
        }
        PMFormField(
            label = model.words.password,
            labelEnd = {
                PMLink(
                    href = "#reset",
                    onNavigate = actions::onForgot,
                    children = model.words.forgot,
                )
            },
            error = model.passwordError,
            required = true,
        ) {
            PMPasswordInput(
                toggleLabel = model.words.showPassword,
                value = model.password,
                onChange = actions::onPasswordChange,
                autoComplete = PMPasswordInputAutoComplete.CurrentPassword,
            )
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMButton(
                label = model.words.submit,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Signin,
                type = PMButtonType.Submit,
            )
            PMSeparator(label = model.words.or)
            PMProviderButton(
                provider = PMProviderButtonProvider.Google,
                label = model.words.provider,
                onClick = actions::onProviderAsk,
            )
        }
        PMCard(title = model.words.demoTitle, description = model.words.demoBody) {
            PMButton(
                label = model.words.demoAction,
                appearance = PMButtonAppearance.OutlineAccent,
                onClick = actions::onDemo,
            )
        }
        PMInline(justify = PMInlineJustify.Center) {
            PMButton(
                label = model.words.resetTrigger,
                appearance = PMButtonAppearance.GhostNeutral,
                size = PMControlSize.Sm,
                icon = PMIconRole.Refresh,
                onClick = actions::onResetAsk,
            )
        }
        PMDialog(
            title = model.words.providerSheetTitle,
            open = model.providerOpen,
            onOpenChange = actions::onProviderOpenChange,
            description = model.words.providerSheetBody,
            footer = {
                PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End, wrap = true) {
                    PMButton(
                        label = model.words.providerCancel,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onProviderCancel,
                    )
                    PMButton(
                        label = model.words.providerContinue,
                        appearance = PMButtonAppearance.SolidAccent,
                        loading = model.providerWorking,
                        onClick = actions::onProvider,
                    )
                }
            },
            closeLabel = model.words.providerCancel,
        )
        PMConfirmDialog(
            title = model.words.resetTitle,
            confirmLabel = model.words.resetConfirm,
            onConfirm = actions::onReset,
            description = model.words.resetBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.cancel,
            open = model.resetOpen,
            onOpenChange = actions::onResetOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SignInInert : SignInActions {
    override fun onEmailChange(value: String) {}
    override fun onPasswordChange(value: String) {}
    override fun onSignIn() {}
    override fun onBack() {}
    override fun onForgot(href: String) {}
    override fun onSignUp(href: String) {}
    override fun onProviderAsk() {}
    override fun onProviderOpenChange(open: Boolean) {}
    override fun onProviderCancel() {}
    override fun onProvider() {}
    override fun onDemo() {}
    override fun onResetAsk() {}
    override fun onResetOpenChange(open: Boolean) {}
    override fun onReset() {}
}
