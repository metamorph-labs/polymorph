// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device. The test moves the app through its stores, because the checks
// read what is drawn and not how a person got there, and fails with the list
// of what the framework reports as an error.

package dev.polymorph.examples.outbound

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

    private val app: Outbound
        get() = ViewModelProvider(rule.activity)[OutboundViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Outbound.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        val data = app.data
        val stay = data.stays.first()
        val trip = data.trips.first()

        check("Sign in")
        show("Sign in, refused") { session.sendCode() }
        show("Sign in, code") {
            session.setPhone("+442079460958")
            session.sendCode()
        }
        show("Explore") { session.signInWithProvider() }
        show("Explore, no results") { explore.setQuery("nowhere at all") }
        show("A stay") {
            explore.setQuery("")
            router.open(Destination.StayDetail(stay.id))
        }
        show("Book, dates") {
            booking.start(stay, session.state.value, null, null, 2)
            router.open(Destination.Book(stay.id))
        }
        show("Book, dates refused") { booking.next() }
        show("Book, room") {
            booking.edit { copy(checkIn = data.today.plusDays(5), checkOut = data.today.plusDays(9)) }
            booking.next()
        }
        show("Book, details") {
            booking.edit { copy(roomId = stay.rooms.first().id) }
            booking.next()
        }
        show("Book, confirm") { booking.submit() }
        show("Trips, loading") {
            booking.close()
            router.select(Tab.Trips)
        }
        rule.waitUntil(5_000) { !app.trips.state.value.loading }
        check("Trips")
        show("Trips, past") { trips.setFilter(TripFilter.Past) }
        show("Itinerary") {
            trips.setFilter(TripFilter.Upcoming)
            router.open(Destination.Itinerary(trip.id))
        }
        show("Budget") { router.open(Destination.TripBudget(trip.id)) }
        show("Assistant, empty") { router.select(Tab.Assistant) }
        show("Assistant, streaming") { assistant.send(data.assistant.suggestions.first().prompt) }
        rule.waitUntil(120_000) { !app.assistant.state.value.streaming }
        check("Assistant, answered")
        show("Settings") { router.select(Tab.Settings) }
        show("Settings, dark") { session.setMode(ModeChoice.Dark) }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }
}
