// Sign in: one of three stand-in accounts. Nothing is sent anywhere; signing in only changes the
// state, and the frame follows.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus

@Composable
fun SignInRoute(store: TidemarkStore, session: Session) {
    var chosen by rememberSaveable { mutableStateOf(Catalog.PEOPLE.first().id) }
    val person = Catalog.person(chosen) ?: Catalog.PEOPLE.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.SignIn,
            phone = AppWords,
            brand = Words.Shell.BRAND,
            picture = TidePicture.SRC,
            accounts = Catalog.PEOPLE.map {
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
