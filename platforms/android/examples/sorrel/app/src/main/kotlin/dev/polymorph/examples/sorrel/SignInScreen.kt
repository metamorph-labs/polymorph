// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: SignInWords,
    /** The stand-in mailboxes, each with the person's role and what the mailbox holds. */
    val personas: List<PMChoiceCardOption>,
    /** The mailbox chosen. */
    val persona: String,
) {
    /**
     * The app extends it with values of its own: `SignInModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `SignInScreen`, one function per action. */
interface SignInActions {
    fun onPersonaChange(value: String)
    /** Opens the chosen mailbox. */
    fun onContinue()
}

/**
 * Sorrel's way in: the two stand-in mailboxes as a choice, and the button that opens the chosen
 * one.
 */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.TITLE,
        onSubmit = actions::onContinue,
        footer = {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.words.FOOTER) }
        },
        description = { PMText(tone = PMTextTone.Secondary) { Text(model.words.DESCRIPTION) } },
    ) {
        PMChoiceCard(
            options = model.personas,
            label = model.words.CHOOSE,
            value = model.persona,
            onChange = actions::onPersonaChange,
            columns = PMChoiceCardColumns.Columns1,
        )
        PMButton(label = model.words.CONTINUE, icon = PMIconRole.Signin, type = PMButtonType.Submit)
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object SignInInert : SignInActions {
    override fun onPersonaChange(value: String) {}
    override fun onContinue() {}
}
