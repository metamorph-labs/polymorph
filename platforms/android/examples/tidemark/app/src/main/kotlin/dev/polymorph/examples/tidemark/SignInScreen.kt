// Emitted from a screen spec (`polymorph-screen/1`): `SignInScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.tidemark

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMAuthPageLayout
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `SignInScreen` shows. `loadStatus` says which of the four load states it is in. */
data class SignInModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.SignIn`. */
    val words: SignInWords,
    /** The words a phone says in place of the web's, from `AppWords`. */
    val phone: PhoneWords,
    /** The product's name, which the badge over the title shows. */
    val brand: String,
    /** The tide picture's address, which the app's image loader draws in the theme's colours. */
    val picture: String,
    /** One card for each stand-in account: the name, then the title. */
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
 * Tidemark's sign-in: the three stand-in accounts on Ferrule's growth team, with the tide picture
 * beside them.
 */
@Composable
fun SignInScreen(model: SignInModel, actions: SignInActions) {
    PMAuthPage(
        loadStatus = model.loadStatus,
        title = model.words.TITLE,
        brand = {
            PMBadge(
                variant = PMBadgeVariant.Solid,
                tone = PMBadgeTone.Accent,
                icon = PMIconRole.Watch,
                children = model.brand,
            )
        },
        onSubmit = actions::onSignIn,
        footer = {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.words.FOOTER) }
        },
        description = {
            PMText(tone = PMTextTone.Secondary) { Text(model.phone.SIGN_IN_DESCRIPTION) }
        },
        layout = PMAuthPageLayout.Illustrated,
        illustration = {
            PMImage(
                src = model.picture,
                alt = model.words.ART,
                aspectRatio = 0.8,
                fit = PMImageFit.Cover,
            )
        },
    ) {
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
            icon = PMIconRole.Signin,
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
