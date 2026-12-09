// Runs the Accessibility Test Framework's checks over every screen of the app on a device. The
// test moves the app through its state and router, because the checks read what is drawn and not
// how a person got there, and fails with the list of what the framework reports as an error.

package dev.polymorph.examples.lindendesk

import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.tryPerformAccessibilityChecks
import androidx.lifecycle.ViewModelProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType
import com.google.android.apps.common.testing.accessibility.framework.integrations.espresso.AccessibilityValidator
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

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

    private val app: LindenDeskModel
        get() = ViewModelProvider(rule.activity)[LindenDeskModel::class.java]

    private val desk: Desk get() = app.desk

    private val state: AppState get() = desk.state.value!!

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: LindenDeskModel.() -> Unit) {
        rule.runOnUiThread { app.change() }
        // Each data screen loads once, so the check waits for what it shows when loaded.
        rule.waitUntil(20_000) { desk.loads.state.value.loaded.isNotEmpty() || desk.loads.state.value.hold != null }
        Thread.sleep(800)
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        rule.waitUntil(20_000) { desk.state.value != null }
        rule.runOnUiThread {
            desk.signOut()
            desk.dispatch(Action.SetBookingDraft(null))
            desk.dispatch(Action.SetPatientDraft(null))
        }

        check("Sign in")
        show("Today, with the tour") { desk.dispatch(Action.SignIn("priya")) }
        show("Today") { desk.dispatch(Action.Toured("priya", true)) }
        val visit = state.appointments.first { it.day == desk.now.value.day && it.clinicId == state.clinicShown(desk.now.value.day) && it.status == AppointmentStatus.Booked }
        show("The visit sheet") { sheets.open(visit.id) }
        show("Cancel a visit") { sheets.cancelling = true }
        show("Move a visit") {
            sheets.cancelling = false
            sheets.moving = true
        }
        show("Calendar") {
            sheets.close()
            desk.router.select(Tab.Calendar)
        }
        show("Patients") { desk.router.select(Tab.Patients) }
        val patient = state.patients.first { !it.flaky }
        show("A patient's record") { desk.router.open(Destination.PatientRecord(patient.id)) }
        show("A record that is gone") { desk.router.open(Destination.PatientRecord("p-9999")) }
        show("Register a patient") {
            desk.dispatch(Action.SetPatientDraft(PatientDraft(tried = true)))
            desk.router.open(Destination.Intake)
        }
        show("Book, the patient") {
            desk.dispatch(Action.SetPatientDraft(null))
            desk.dispatch(Action.SetBookingDraft(BookingDraft()))
            desk.router.open(Destination.Book)
        }
        show("Book, the service") { desk.dispatch(Action.SetBookingDraft(BookingDraft(step = 1, patientId = patient.id, clinicId = patient.clinicId))) }
        show("Book, the practitioner") { desk.dispatch(Action.SetBookingDraft(BookingDraft(step = 2, patientId = patient.id, clinicId = "harbour", serviceId = "physio"))) }
        show("Book, the time") { desk.dispatch(Action.SetBookingDraft(BookingDraft(step = 3, patientId = patient.id, clinicId = "harbour", serviceId = "physio"))) }
        show("Waiting list") {
            desk.dispatch(Action.SetBookingDraft(null))
            desk.router.select(Tab.Waiting)
        }
        show("A waiting-list entry") { waitingId = state.waitlist.first().id }
        show("More") { desk.router.select(Tab.More) }
        show("Settings") { desk.router.open(Destination.Settings) }
        show("Settings, dark") { desk.dispatch(Action.SetPrefs { it.copy(mode = ModeChoice.Dark) }) }
        show("Rota") { desk.router.open(Destination.Rota) }
        show("Clinics") { desk.router.open(Destination.Clinics) }
        show("Insights, as the practice manager") {
            desk.dispatch(Action.SignIn("helen"))
            desk.dispatch(Action.Toured("helen", true))
            desk.router.select(Tab.More)
            desk.router.open(Destination.Insights)
        }
        show("Rota, as the practice manager") { desk.router.open(Destination.Rota) }
        show("Today, as a practitioner") {
            desk.dispatch(Action.SignIn("tomas"))
            desk.dispatch(Action.Toured("tomas", true))
            desk.router.select(Tab.Today)
        }
        show("The locked desk") { desk.dispatch(Action.Lock(true)) }
        rule.runOnUiThread {
            desk.dispatch(Action.Lock(false))
            desk.dispatch(Action.SetPrefs { it.copy(mode = ModeChoice.System) })
            desk.signOut()
        }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }
}
