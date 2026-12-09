// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device. The test moves the app through its stores and router, because
// the checks read what is drawn and not how a person got there, and fails with
// the list of what the framework reports as an error.

package dev.polymorph.examples.cairn

import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithText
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

    private val app: Cairn
        get() = ViewModelProvider(rule.activity)[CairnViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Cairn.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Cairn.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(5_000) { key in app.loads.state.value.loaded }
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        rule.runOnUiThread {
            app.signOut()
            app.tracker.reset()
        }
        val issue = app.seed.issues.first { it.open && !it.flaky && it.comments.isNotEmpty() }
        val project = app.seed.projects.first()

        check("Sign in")
        loaded("My work", "my-work") { signIn(seed.accountIds.first()) }
        loaded("Issues", "issues") { router.select(Tab.Issues) }
        show("Issues, filtered to nothing") { tracker.setFilters(Filters(query = "no issue says this")) }
        show("Issues, selected") {
            tracker.setFilters(Filters())
            tracker.select(setOf(tracker.state.value.issues.first().id))
        }
        loaded("An issue", "issue:${issue.id}") {
            tracker.select(emptySet())
            router.open(Destination.IssueDetail(issue.id))
        }
        show("Write a reply") { router.open(Destination.Write(issue.id, Writing.Reply, issue.comments.first().id)) }
        show("New issue") {
            router.back()
            startIssue(this, Logic.Template.Bug, project.id)
        }
        show("Missing issue") {
            router.back()
            router.open(Destination.IssueDetail("NOPE-1"))
        }
        loaded("Inbox", "inbox") { router.select(Tab.Inbox) }
        show("Inbox, a notification") { noticeShown.value = tracker.state.value.inbox.first().id }
        loaded("Projects", "projects") { router.select(Tab.Projects) }
        loaded("A project", "project:${project.id}") { router.open(Destination.ProjectDetail(project.id)) }
        loaded("Board", "board:${project.id}") { router.open(Destination.Board(project.id)) }
        show("More") { router.select(Tab.More) }
        loaded("Cycles", "cycles") { router.open(Destination.Cycles) }
        show("A cycle") { cycleShown.value = Logic.currentCycle(seed.cycles, today)?.id }
        loaded("Team", "team") {
            router.back()
            router.open(Destination.Team)
        }
        show("Settings") {
            router.back()
            router.open(Destination.Settings)
        }
        show("Settings, dark") { tracker.setPrefs { it.copy(mode = ModeChoice.Dark) } }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // A submit Button inside a FormPage runs the page's onSubmit after its own onClick, so a
    // press that both carry creates the issue twice. One press makes one issue.
    @Test
    fun oneCreatePressMakesOneIssue() {
        val before = rule.runOnUiThread {
            app.signOut()
            app.tracker.reset()
            app.signIn(app.seed.accountIds.first())
            startIssue(app, projectId = app.seed.projects.first().id)
            app.tracker.setDraft(app.tracker.state.value.draft!!.copy(title = "One press, one issue"))
            app.tracker.state.value.issues.size
        }
        rule.onNodeWithText(Words.Create.SUBMIT).performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals(before + 1, app.tracker.state.value.issues.size)
    }
}
