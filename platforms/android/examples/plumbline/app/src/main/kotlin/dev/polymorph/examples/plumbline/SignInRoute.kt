// Sign in: one of three stand-in accounts. Nothing is sent anywhere; signing in only changes the
// state, and the frame follows.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus

/** The people the sign-in screen offers, in its order. */
private val SIGN_IN_IDS = listOf("mara", "tobias", "priya")

@Composable
fun SignInRoute(store: PlumblineStore, state: AppState) {
    val people = SIGN_IN_IDS.mapNotNull(state::person)
    var chosen by rememberSaveable { mutableStateOf(SIGN_IN_IDS.first()) }
    val person = state.person(chosen) ?: people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.SignIn,
            brand = Words.Shell.BRAND,
            picture = ClimbPicture.SRC,
            accounts = people.map {
                PMChoiceCardOption(value = it.id, label = it.name, description = it.title, icon = PMIconRole.User)
            },
            accountId = person.id,
            submitLabel = Words.SignIn.submit(person.first),
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                chosen = value
            }

            override fun onSignIn() {
                store.router.reset()
                store.dispatch(Action.SignIn(person.id))
            }
        },
    )
}
