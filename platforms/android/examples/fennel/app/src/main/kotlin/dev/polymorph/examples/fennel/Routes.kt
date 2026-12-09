// The app code of each emitted screen: it builds the screen's model from the
// store and hands the store's functions to its actions. The screens themselves
// (`SignInScreen.kt`, `InvoicesScreen.kt`, `ClientsScreen.kt`,
// `AccountScreen.kt`) are written by `pnpm emit:examples`.

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMLoadStatus
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* Sign in ------------------------------------------------------------------- */

@Composable
fun SignInRoute(app: Fennel) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var failure by rememberSaveable { mutableStateOf(SignInModel.Failure.None) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var providerOpen by rememberSaveable { mutableStateOf(false) }
    var providerWorking by remember { mutableStateOf(false) }
    var resetOpen by rememberSaveable { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val emailError = if (submitted && email.isBlank()) Words.SignIn.EMAIL_MISSING else null
    val passwordError = if (submitted && password.isEmpty()) Words.SignIn.PASSWORD_MISSING else null
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = SignInWords(),
            failure = failure,
            email = email,
            emailError = emailError,
            password = password,
            passwordError = passwordError,
            providerOpen = providerOpen,
            providerWorking = providerWorking,
            resetOpen = resetOpen,
        ),
        actions = object : SignInActions {
            override fun onEmailChange(value: String) {
                email = value
                failure = SignInModel.Failure.None
            }

            override fun onPasswordChange(value: String) {
                password = value
                failure = SignInModel.Failure.None
            }

            override fun onSignIn() {
                submitted = true
                if (email.isBlank() || password.isEmpty()) return
                failure = when (app.store.signIn(email, password)) {
                    SignInResult.Ok -> {
                        app.enter()
                        app.notify(Words.SignIn.welcome(app.store.me?.name.orEmpty()))
                        SignInModel.Failure.None
                    }
                    SignInResult.Wrong -> SignInModel.Failure.Wrong
                    SignInResult.ProviderOnly -> SignInModel.Failure.Provider
                }
            }

            override fun onBack() {
                app.router.resetEntry()
            }

            override fun onForgot(href: String) = app.router.enter(Entry.Reset)

            override fun onSignUp(href: String) = app.router.enter(Entry.SignUp)

            override fun onProviderAsk() {
                providerOpen = true
            }

            override fun onProviderOpenChange(open: Boolean) {
                providerOpen = open
            }

            override fun onProviderCancel() {
                providerOpen = false
            }

            override fun onProvider() {
                providerWorking = true
                scope.launch {
                    delay(WORK_MILLIS)
                    app.store.signInWithProvider(null)
                    providerWorking = false
                    providerOpen = false
                    app.enter()
                }
            }

            override fun onDemo() {
                app.signInAs(Seeds.DEMO_ID)
                app.notify(Words.SignIn.welcome(app.store.me?.name.orEmpty()))
            }

            override fun onResetAsk() {
                resetOpen = true
            }

            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }

            override fun onReset() {
                resetOpen = false
                email = ""
                password = ""
                failure = SignInModel.Failure.None
                app.resetDemo(Words.SignIn.RESET_DONE)
            }
        },
    )
}
