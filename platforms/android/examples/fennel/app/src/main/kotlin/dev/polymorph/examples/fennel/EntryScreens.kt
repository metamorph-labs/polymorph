// The account steps written by hand: sign up, the six-digit code, and a new
// password in two steps, each an AuthPage, and the stand-in provider's sheet.
// Sign-in is emitted from its spec (`SignInScreen.kt`) and wired in `Routes.kt`.

package dev.polymorph.examples.fennel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAuthPage
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMOTPInput
import dev.polymorph.ui.PMOTPInputLength
import dev.polymorph.ui.PMProviderButton
import dev.polymorph.ui.PMProviderButtonProvider
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** How long a step that stands in for a service waits: making an account, a provider, a checkout. */
const val WORK_MILLIS = 900L

/** A ghost Back above an account step's heading, as the web's "Back to the site" link. */
@Composable
fun EntryBack(label: String, onBack: () -> Unit) {
    PMButton(label = label, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Back, onClick = onBack)
}

/** The line under an account step's card that offers the other step. */
@Composable
fun EntryOffer(text: String, link: String, onLink: () -> Unit) {
    PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.Center, align = PMInlineAlign.Center, wrap = true) {
        PMText(text, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        PMLink(children = link, href = "#", onNavigate = { onLink() })
    }
}

/**
 * The stand-in provider: a Google button that opens a sheet saying nobody is contacted, and signs
 * in as Robin Vale, made the first time.
 */
@Composable
fun ProviderSignIn(app: Fennel) {
    var open by rememberSaveable { mutableStateOf(false) }
    var working by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    PMProviderButton(provider = PMProviderButtonProvider.Google, label = Words.Provider.LABEL, onClick = { open = true })
    PMDialog(
        title = Words.Provider.TITLE,
        description = Words.Provider.DESCRIPTION,
        open = open,
        onOpenChange = { open = it },
        closeLabel = Words.Provider.CANCEL,
        footer = {
            PMButton(label = Words.Provider.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { open = false })
            PMButton(
                label = Words.Provider.asPerson(Words.Provider.NAME, Words.Provider.EMAIL),
                appearance = PMButtonAppearance.SolidAccent,
                loading = working,
                onClick = {
                    working = true
                    scope.launch {
                        delay(WORK_MILLIS)
                        app.store.signInWithProvider(app.wanted.value)
                        working = false
                        open = false
                        app.enter()
                    }
                },
            )
        },
    )
}

/* Sign up ---------------------------------------------------------------------- */

@Composable
fun SignUpRoute(app: Fennel) {
    val wanted by app.wanted.collectAsState()
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var terms by rememberSaveable { mutableStateOf(false) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var working by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val faults = if (submitted) app.store.signUpFaults(name, email, password, terms) else emptyMap()
    val plan = wanted?.takeIf { it != PlanId.Free }?.let { app.store.content.plan(it) }
    val submit = submit@{
        submitted = true
        if (app.store.signUpFaults(name, email, password, terms).isNotEmpty() || working) return@submit
        working = true
        scope.launch {
            delay(WORK_MILLIS)
            app.store.signUp(name, email, password, wanted)
            working = false
            app.router.replaceEntry(Entry.Verify)
        }
    }
    PMAuthPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.SignUp.TITLE,
        description = { Text(Words.SignUp.DESCRIPTION) },
        backAction = { EntryBack(Words.Shell.BACK) { app.router.backEntry() } },
        onSubmit = submit,
        cardFooter = { EntryOffer(Words.SignUp.HAVE, Words.SignUp.SIGN_IN) { app.router.enter(Entry.SignIn) } },
    ) {
        if (plan != null) PMAlert(text = Words.SignUp.plan(plan.name), tone = PMAlertTone.Info)
        if (faults.isNotEmpty()) {
            PMErrorSummary(
                title = Words.SignUp.summary(faults.size),
                errors = faults.map { (field, label) -> PMErrorSummaryError(label = label, fieldId = "signup-${field.name.lowercase()}") },
            )
        }
        PMFormField(label = Words.SignUp.NAME, required = true, error = faults[Store.Field.Name], id = "signup-name") {
            PMInput(value = name, onChange = { name = it }, autoComplete = "name", invalid = faults[Store.Field.Name] != null)
        }
        PMFormField(label = Words.SignUp.EMAIL, description = Words.SignUp.EMAIL_HELP, required = true, error = faults[Store.Field.Email], id = "signup-email") {
            PMInput(value = email, onChange = { email = it }, type = PMInputType.Email, autoComplete = "email", invalid = faults[Store.Field.Email] != null)
        }
        PasswordField(Words.SignUp.PASSWORD, password, { password = it }, faults[Store.Field.Password])
        PMStack(gap = PMSpaceStep.S2) {
            PMCheckbox(
                label = Words.SignUp.TERMS,
                checked = if (terms) PMCheckedState.Checked else PMCheckedState.Unchecked,
                onCheckedChange = { terms = it == PMCheckedState.Checked },
                invalid = faults[Store.Field.Terms] != null,
            )
            faults[Store.Field.Terms]?.let { PMText(it, size = PMTextSize.Sm) }
            PMText(Words.SignUp.TERMS_NOTE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMButton(label = Words.SignUp.SUBMIT, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit, loading = working)
            PMSeparator(label = Words.OR)
            ProviderSignIn(app)
        }
    }
}

/* The code ------------------------------------------------------------------------ */

@Composable
fun VerifyRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val pending = state.pending?.takeIf { it.purpose == Purpose.Verify }
    val account = state.accounts.firstOrNull { it.id == pending?.accountId }
    var code by rememberSaveable { mutableStateOf("") }
    var wrong by rememberSaveable { mutableStateOf(false) }
    if (pending == null || account == null) {
        // The code step names no account, as after a reset: sign-up starts again.
        LaunchedEffect(Unit) { app.router.replaceEntry(Entry.SignUp) }
        return
    }
    val check = { typed: String ->
        if (app.store.verify(typed)) app.enter() else wrong = true
    }
    PMAuthPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Verify.TITLE,
        description = { Text(Words.Verify.description(account.email)) },
        transitionKey = "verify",
        onSubmit = { check(code) },
        backAction = {
            EntryBack(Words.Verify.CHANGE) {
                app.store.dropPending()
                app.router.replaceEntry(Entry.SignUp)
            }
        },
    ) {
        PMAlert(
            tone = PMAlertTone.Info,
            title = Words.Verify.DEMO_TITLE,
            text = Words.Verify.demo(Checks.spaced(pending.code)),
            action = { PMCopyButton(value = pending.code, label = Words.Verify.COPY, copiedLabel = Words.Verify.COPIED, size = PMCopyButtonSize.Sm) },
        )
        PMFormField(label = Words.Verify.CODE, required = true, error = if (wrong) Words.Verify.WRONG else null) {
            PMOTPInput(
                length = PMOTPInputLength.Length6,
                value = code,
                onChange = {
                    code = it
                    wrong = false
                },
                onComplete = check,
                invalid = wrong,
            )
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMButton(label = Words.Verify.SUBMIT, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit, disabled = code.length < 6)
            PMButton(
                label = Words.Verify.RESEND,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = {
                    app.store.resend()
                    code = ""
                    wrong = false
                    app.notify(Words.Verify.RESENT)
                },
            )
        }
    }
}

/* A new password ------------------------------------------------------------------- */

@Composable
fun ResetRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val sentTo = state.pending?.takeIf { it.purpose == Purpose.Reset }?.let { pending -> state.accounts.firstOrNull { it.id == pending.accountId }?.email }
    var email by rememberSaveable { mutableStateOf("") }
    var emailError by rememberSaveable { mutableStateOf<String?>(null) }
    var code by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var wrong by rememberSaveable { mutableStateOf(false) }
    val back = {
        app.store.dropPending()
        app.router.backEntry()
        Unit
    }
    if (sentTo == null) {
        PMAuthPage(
            loadStatus = PMLoadStatus.Ready,
            title = Words.Reset.TITLE,
            description = { Text(Words.Reset.DESCRIPTION) },
            backAction = { EntryBack(Words.Reset.BACK, back) },
            transitionKey = "reset-1",
            onSubmit = {
                emailError = when {
                    email.isBlank() -> Words.Reset.EMAIL_MISSING
                    else -> when (app.store.startReset(email)) {
                        ResetStart.Sent -> null
                        ResetStart.Unknown -> Words.Reset.EMAIL_UNKNOWN
                        ResetStart.ProviderOnly -> Words.Reset.PROVIDER_ONLY
                    }
                }
            },
        ) {
            PMFormField(label = Words.Reset.EMAIL, required = true, error = emailError) {
                PMInput(value = email, onChange = { email = it }, type = PMInputType.Email, autoComplete = "email", invalid = emailError != null)
            }
            PMButton(label = Words.Reset.SEND, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
        }
        return
    }
    val pending = state.pending
    val passwordFault = when {
        !submitted -> null
        password.isEmpty() -> Words.SignUp.PASSWORD_MISSING
        password.length < Passwords.MIN_LENGTH -> Words.SignUp.PASSWORD_SHORT
        Passwords.strengthOf(password).score < 2 -> Words.SignUp.PASSWORD_WEAK
        else -> null
    }
    PMAuthPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Reset.STEP2_TITLE,
        description = { Text(Words.Reset.step2(sentTo)) },
        backAction = { EntryBack(Words.Reset.BACK, back) },
        transitionKey = "reset-2",
        onSubmit = submit@{
            submitted = true
            if (password.length < Passwords.MIN_LENGTH || Passwords.strengthOf(password).score < 2) return@submit
            if (app.store.finishReset(code, password)) {
                app.enter()
                app.notify(Words.Reset.DONE)
            } else {
                wrong = true
            }
        },
    ) {
        if (pending != null) {
            PMAlert(
                tone = PMAlertTone.Info,
                title = Words.Verify.DEMO_TITLE,
                text = Words.Verify.demo(Checks.spaced(pending.code)),
                action = { PMCopyButton(value = pending.code, label = Words.Verify.COPY, copiedLabel = Words.Verify.COPIED, size = PMCopyButtonSize.Sm) },
            )
        }
        PMFormField(label = Words.Verify.CODE, required = true, error = if (wrong) Words.Verify.WRONG else null) {
            PMOTPInput(
                length = PMOTPInputLength.Length6,
                value = code,
                onChange = {
                    code = it
                    wrong = false
                },
                invalid = wrong,
            )
        }
        PasswordField(Words.Reset.NEW_PASSWORD, password, { password = it }, passwordFault)
        PMButton(label = Words.Reset.SUBMIT, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
    }
}
