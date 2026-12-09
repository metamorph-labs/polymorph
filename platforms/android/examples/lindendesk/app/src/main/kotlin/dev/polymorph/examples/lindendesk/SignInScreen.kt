// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMAuthPageLayout
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.SignIn`. */
    val words: SignInWords,
    /** The desk picture's address, which the app's image loader reads from its assets. */
    val picture: String,
    /** One card for each stand-in account: the name, then the role and the clinic. */
    val accounts: List<PMChoiceCardOption>,
    /** The account chosen. The first is chosen at the start. */
    val accountId: String,
    /** Continue as the account chosen, by its first name. */
    val submitLabel: String,
) {
    /**
     * The app extends it with values of its own: `SignInModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SignInScreen`, one function per action. */
interface SignInActions {
    fun onAccountChange(value: String)
    fun onSignIn()
}

/**
 * Linden Desk's sign-in: the three stand-in accounts, one for each role, with the desk picture
 * beside them.
 */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.TITLE,
        onSubmit = actions::onSignIn,
        footer = { PMText(tone = PMTextTone.Secondary) { Text(model.words.FOOTER) } },
        description = { Text(model.words.DESCRIPTION) },
        layout = PMAuthPageLayout.Illustrated,
        illustration = {
            PMImage(
                src = model.picture,
                alt = model.words.PICTURE_ALT,
                aspectRatio = 0.8,
                fit = PMImageFit.Cover,
            )
        },
    ) {
        PMAlert(tone = PMAlertTone.Info, title = model.words.DEMO_TITLE) { Text(model.words.DEMO) }
        PMChoiceCard(
            options = model.accounts,
            label = model.words.ACCOUNTS,
            value = model.accountId,
            onChange = actions::onAccountChange,
            columns = PMChoiceCardColumns.Columns1,
        )
        PMButton(
            label = model.submitLabel,
            appearance = PMButtonAppearance.SolidAccent,
            type = PMButtonType.Submit,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SignInInert : SignInActions {
    override fun onAccountChange(value: String) {}
    override fun onSignIn() {}
}
