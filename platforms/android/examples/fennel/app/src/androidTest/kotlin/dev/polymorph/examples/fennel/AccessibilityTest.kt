// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device, and presses through the flows that change an account. The checks
// move the app through its store and router, because they read what is drawn
// and not how a person got there; the flows press what a person presses.

package dev.polymorph.examples.fennel

import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.tryPerformAccessibilityChecks
import androidx.lifecycle.ViewModelProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType
import com.google.android.apps.common.testing.accessibility.framework.integrations.espresso.AccessibilityValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

private const val WAIT_MILLIS = 15_000L

@RunWith(AndroidJUnit4::class)
class AccessibilityTest {
    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    private var screen = ""
    private val errors = mutableListOf<String>()
    private val warnings = mutableListOf<String>()

    // The validator reports to the listener and throws nothing, so one run reads every screen.
    private val validator = AccessibilityValidator()
        .setRunChecksFromRootView(true)
        .setThrowExceptionFor(null)
        .addCheckListener { _, results ->
            for (result in results) {
                val line = "$screen: ${result.sourceCheckClass.simpleName}: ${result.message}"
                when (result.type) {
                    AccessibilityCheckResultType.ERROR -> errors += line
                    AccessibilityCheckResultType.WARNING -> warnings += line
                    else -> Unit
                }
            }
        }

    private val app: Fennel
        get() = ViewModelProvider(rule.activity)[FennelViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Fennel.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Fennel.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(WAIT_MILLIS) { key in app.loads.state.value.loaded || key in app.loads.state.value.failed }
        check(name)
    }

    /** Back to the seed, signed out on the welcome, or signed in as Marta with her tour already seen. */
    private fun fresh(marta: Boolean = false) = rule.runOnUiThread {
        app.store.resetDemo()
        app.store.setLook { Look() }
        app.router.resetEntry()
        app.clearNotice()
        if (marta) {
            app.signInAs(Seeds.DEMO_ID)
            app.store.setTour(TourState.Finished)
        }
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        fresh()
        check("Welcome")
        show("Sign up") { router.enter(Entry.SignUp) }
        show("Verify") {
            store.signUp("Ana Lima", "ana@lima.example", "Ferry-Lantern-58", null)
            router.replaceEntry(Entry.Verify)
        }
        show("Sign in") {
            store.signOut()
            router.resetEntry(Entry.SignIn)
        }
        show("Reset") { router.enter(Entry.Reset) }
        show("Reset, the code") { store.startReset("marta@osei.studio") }
        show("Setup") {
            store.dropPending()
            store.signInWithProvider(null)
            enter()
        }
        for (step in 1..Store.SETUP_LAST) {
            show("Setup, step ${step + 1}") { store.reachStep(step) }
        }
        rule.runOnUiThread { app.store.resetDemo() }
        fresh(marta = true)
        loaded("Home", "home") { router.reset(Tab.Home) }
        show("Home, the tour") { tourOpen.value = true }
        show("Home, after the tour") { tourOpen.value = false }
        loaded("Invoices", "invoices") { router.select(Tab.Invoices) }
        show("Invoices, nothing found") { invoiceFilter.value = InvoiceFilter(query = "nothing is called this") }
        loaded("An invoice", "invoice") {
            invoiceFilter.value = InvoiceFilter()
            router.open(Destination.InvoiceView("inv-2026-048"))
        }
        show("A draft") { router.replace(Destination.InvoiceView("inv-2026-059")) }
        show("A missing invoice") { router.replace(Destination.InvoiceView("no-such-invoice")) }
        show("Edit an invoice") { router.replace(Destination.InvoiceEdit(invoiceId = "inv-2026-059")) }
        show("New invoice") { router.replace(Destination.InvoiceEdit()) }
        loaded("Clients", "clients") { router.select(Tab.Clients) }
        show("A client") { router.open(Destination.ClientEdit("cl-quince")) }
        show("New client") { router.replace(Destination.ClientEdit(null)) }
        loaded("Account", "account") { router.select(Tab.Account) }
        loaded("Plan", "plans") { router.open(Destination.Plans) }
        show("Checkout") { router.open(Destination.Checkout(PlanId.Studio, Period.Yearly)) }
        show("Password") { router.replace(Destination.Password) }
        show("Account, dark") {
            router.select(Tab.Account)
            store.setLook { it.copy(mode = ModeChoice.Dark) }
        }
        show("Home, dark") { router.select(Tab.Home) }
        show("Home, a new account") {
            store.signInWithProvider(null)
            enter()
            setupLater.value = true
            store.setTour(TourState.Finished)
        }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // The code step signs a new account in, and setup opens for it.
    @Test
    fun signingUpWithTheCodeOpensSetup() {
        fresh()
        rule.runOnUiThread { app.router.enter(Entry.SignUp) }
        val fields = rule.onAllNodes(hasSetTextAction())
        fields[0].performTextInput("Ana Lima")
        fields[1].performTextInput("ana@lima.example")
        fields[2].performTextInput("Ferry-Lantern-58")
        // The terms box is the last toggle: the password field's show button comes first.
        rule.onAllNodes(isToggleable(), true).onLast().performScrollTo().performClick()
        rule.onNode(hasText(Words.SignUp.SUBMIT), true).performScrollTo().performClick()
        rule.waitUntil(WAIT_MILLIS) { app.router.entry.value.last() == Entry.Verify }
        val code = app.store.state.value.pending!!.code
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput(code)
        rule.waitUntil(WAIT_MILLIS) { app.store.me != null }
        assertEquals("ana@lima.example", app.store.me!!.email)
        assertTrue(!app.store.me!!.setup.finished)
    }

    // A submit Button inside a FormPage runs the page's onSubmit, so one press of Save draft
    // makes one invoice, and the new draft opens.
    @Test
    fun onePressOfSaveMakesOneDraft() {
        fresh(marta = true)
        val before = rule.runOnUiThread {
            app.router.show(Tab.Invoices, Destination.InvoiceEdit(clientId = "cl-quince"))
            app.store.me!!.invoices.size
        }
        // The fields that take text: the client, a line's description, quantity and rate, and the note.
        rule.onAllNodes(hasSetTextAction())[1].performTextInput("Spring issue cover")
        rule.onAllNodes(hasSetTextAction())[3].performTextInput("400")
        rule.onNode(hasText(Words.Editor.SAVE), true).performScrollTo().performClick()
        rule.waitForIdle()
        val account = app.store.me!!
        assertEquals(before + 1, account.invoices.size)
        val made = account.invoices.single { invoice -> invoice.lines.any { it.description == "Spring issue cover" } }
        assertEquals(Destination.InvoiceView(made.id), app.router.place.value.top)
    }

    // Marking a sent invoice as paid changes it, and the notice's Undo puts it back.
    @Test
    fun markingPaidCanBeUndone() {
        fresh(marta = true)
        rule.runOnUiThread { app.router.show(Tab.Invoices, Destination.InvoiceView("inv-2026-048")) }
        rule.waitUntil(WAIT_MILLIS) { "invoice" in app.loads.state.value.loaded }
        rule.onNode(hasText(Words.Invoice.PAID), true).performClick()
        rule.waitForIdle()
        assertEquals(InvoiceStatus.Paid, app.store.me!!.invoice("inv-2026-048")!!.status)
        rule.onNode(hasText(Words.Shell.UNDO), true).performClick()
        rule.waitForIdle()
        assertEquals(InvoiceStatus.Sent, app.store.me!!.invoice("inv-2026-048")!!.status)
    }

    // Deleting the draft asks first, and the notice after it puts the draft back.
    @Test
    fun aDeletedDraftComesBackWithUndo() {
        fresh(marta = true)
        rule.runOnUiThread { app.router.show(Tab.Invoices, Destination.InvoiceView("inv-2026-059")) }
        rule.waitUntil(WAIT_MILLIS) { "invoice" in app.loads.state.value.loaded }
        rule.onNode(hasContentDescription(Words.Invoice.MORE), true).performClick()
        rule.onNode(hasText(Words.Invoice.DELETE), true).performClick()
        rule.onAllNodes(hasText(Words.Invoice.DELETE), true).onLast().performClick()
        rule.waitForIdle()
        assertNull(app.store.me!!.invoice("inv-2026-059"))
        rule.onNode(hasText(Words.Shell.UNDO), true).performClick()
        rule.waitForIdle()
        assertNotNull(app.store.me!!.invoice("inv-2026-059"))
    }
}
