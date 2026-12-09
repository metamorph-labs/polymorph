// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device. The test moves the app through its router and holders, because
// the checks read what is drawn and not how a person got there, and fails with
// the list of what the framework reports as an error.

package dev.polymorph.examples.nightjar

import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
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

    private val app: Nightjar
        get() = ViewModelProvider(rule.activity)[NightjarViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Nightjar.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Nightjar.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(5_000) { key in app.loads.state.value.loaded }
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        rule.runOnUiThread { app.signOut() }
        val state = app.console.state.value
        val service = app.catalog.services.first()
        val deploy = state.deploys.first()
        val incident = state.incidents.first()
        val rule0 = state.rules.first()
        val token = state.tokens.first()

        check("Sign in")
        loaded("Overview", "overview") { signIn(catalog.accounts.first().id) }
        loaded("Services", "services") { router.select(Tab.Services) }
        loaded("A service", "service:${service.id}") { router.open(Destination.ServiceDetail(service.id)) }
        show("Missing service") { router.open(Destination.ServiceDetail("nope")) }
        loaded("Deploys", "deploys") { router.select(Tab.Deploys) }
        show("A deploy") { router.open(Destination.DeployDetail(deploy.id)) }
        show("New deploy") {
            router.back()
            startDeploy(service.id)
        }
        loaded("Incidents", "incidents") {
            router.back()
            router.select(Tab.Incidents)
        }
        show("An incident") { router.open(Destination.IncidentDetail(incident.id)) }
        show("New incident") {
            router.back()
            startIncident(service.id)
        }
        show("More") {
            router.back()
            router.select(Tab.More)
        }
        loaded("Logs", "logs") { router.open(Destination.Logs) }
        show("Logs, a stream") { logStream.value = service.id }
        loaded("Alert rules", "alerts") {
            logStream.value = null
            router.back()
            router.open(Destination.Alerts)
        }
        show("A rule") { startRule(ruleId = rule0.id) }
        loaded("Access", "access") {
            router.back()
            router.back()
            router.open(Destination.Access)
        }
        show("A secret") { secretShown.value = SecretShown(token.id, SecretShown.Kind.Revealed) }
        show("New token") {
            secretShown.value = null
            startToken()
        }
        loaded("Audit trail", "audit") {
            router.back()
            router.back()
            router.open(Destination.Audit)
        }
        show("Settings") {
            router.back()
            router.open(Destination.Settings)
        }
        show("Settings, light") { console.setSettings { it.copy(mode = ModeChoice.Light) } }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // A submit Button inside a FormPage runs the page's onSubmit after its own onClick, so a
    // press that both carry would declare the incident twice. One press declares one.
    @Test
    fun oneDeclarePressDeclaresOneIncident() {
        val before = rule.runOnUiThread {
            app.signOut()
            app.signIn(app.catalog.accounts.first().id)
            val service = app.catalog.services.first()
            app.startIncident(service.id)
            app.incidentDraft.value = app.incidentDraft.value.let {
                it.copy(draft = it.draft.copy(title = "One press, one incident", summary = "Checks the form declares once."))
            }
            app.console.state.value.incidents.size
        }
        rule.onNode(hasText(Words.NewIncident.SUBMIT), true).performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals(before + 1, app.console.state.value.incidents.size)
    }
}
