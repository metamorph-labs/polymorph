// Sign-in and the locked desk, drawn before the frame.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMLoadStatus

/** The three stand-in accounts, one for each role. */
val ACCOUNTS = listOf("priya", "tomas", "helen")

@Composable
fun SignInRoute(app: LindenDeskModel, state: AppState) {
    var chosen by rememberSaveable { mutableStateOf(ACCOUNTS.first()) }
    val people = ACCOUNTS.mapNotNull { id -> state.staff.firstOrNull { it.id == id } }
    val person = people.firstOrNull { it.id == chosen } ?: people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.SignIn,
            picture = Pictures.DESK,
            accounts = people.map {
                PMChoiceCardOption(
                    value = it.id,
                    label = it.name,
                    description = Words.SignIn.accountDetail(Words.role(it.role), state.clinic(it.clinicIds.firstOrNull())?.name ?: Words.Common.ALL_CLINICS),
                )
            },
            accountId = person.id,
            submitLabel = Words.SignIn.continueAs(Format.firstName(person.name)),
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                chosen = value
            }

            override fun onSignIn() {
                app.desk.router.reset()
                app.desk.dispatch(Action.SignIn(person.id))
            }
        },
    )
}

@Composable
fun LockRoute(app: LindenDeskModel, state: AppState) {
    val me = state.me
    var pin by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    LockScreen(
        model = LockModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.Lock,
            title = Words.Lock.title(Format.firstName(me.name)),
            name = me.name,
            hint = Words.Lock.hint(AppState.SEEDED_PIN),
            pin = pin,
            pinError = error,
        ),
        actions = object : LockActions {
            override fun onPinChange(value: String) {
                pin = value
                error = null
            }

            override fun onUnlock() {
                val expected = state.pins[me.id] ?: AppState.SEEDED_PIN
                error = when {
                    pin.isBlank() -> Words.Lock.REQUIRED
                    pin != expected -> Words.Lock.WRONG
                    else -> null
                }
                if (error == null) {
                    pin = ""
                    app.desk.dispatch(Action.Lock(false))
                    app.desk.notify(Words.Lock.UNLOCKED)
                }
            }

            override fun onSignOut() {
                pin = ""
                app.sheets.close()
                app.desk.signOut()
            }
        },
    )
}
