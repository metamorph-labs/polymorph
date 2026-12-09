// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.understory

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val description: String,
    val accountsLabel: String,
    /** The stand-in accounts, each with how Fern answers that person. */
    val accounts: List<PMChoiceCardOption>,
    /** The account chosen, the first until another is. */
    val account: String,
    val scriptedTitle: String,
    val scripted: String,
    val continueLabel: String,
    val footer: String,
    /** The address of the picture of the forest floor. */
    val art: String,
    val artAlt: String,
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
    /** Signs in as the chosen account. */
    fun onContinue()
}

/**
 * The way in: one of the three stand-in accounts, the note that Fern follows a script, and
 * Continue.
 */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.title,
        onSubmit = actions::onContinue,
        footer = {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.footer) }
        },
        description = { Text(model.description) },
        illustration = {
            PMImage(
                src = model.art,
                alt = model.artAlt,
                aspectRatio = 1.3333,
                fit = PMImageFit.Cover,
            )
        },
    ) {
        PMChoiceCard(
            options = model.accounts,
            label = model.accountsLabel,
            value = model.account,
            onChange = actions::onAccountChange,
        )
        PMAlert(tone = PMAlertTone.Info, title = model.scriptedTitle) { Text(model.scripted) }
        PMButton(
            label = model.continueLabel,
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
    override fun onContinue() {}
}
