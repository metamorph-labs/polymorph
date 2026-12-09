// Runs the Accessibility Test Framework's checks over every screen of the app on a device, then
// signs in by pressing the button a person would. The test moves the app through its store and
// router, because the checks read what is drawn and not how a person got there, and fails with
// the list of what the framework reports as an error.

package dev.polymorph.examples.tidemark

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.tryPerformAccessibilityChecks
import androidx.lifecycle.ViewModelProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType
import com.google.android.apps.common.testing.accessibility.framework.integrations.espresso.AccessibilityValidator
import dev.polymorph.tokens.PMThemes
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

    private val store: TidemarkStore
        get() = ViewModelProvider(rule.activity)[TidemarkModel::class.java].store

    private val state: AppState get() = store.session.value!!.state

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: TidemarkStore.() -> Unit) {
        rule.runOnUiThread { store.change() }
        // A data screen loads once, and a report is worked out off the main thread; the check
        // waits for both, generously, since a first screen on a loaded machine can take seconds.
        rule.waitUntil(30_000) { store.loads.state.value.loaded.isNotEmpty() || store.loads.state.value.hold != null }
        Thread.sleep(2_500)
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        rule.waitUntil(60_000) { store.session.value != null }
        rule.runOnUiThread { store.signOut() }

        check("Sign in")
        show("Overview") { dispatch(Action.SignIn("noor")) }
        show("Reports") { router.select(Tab.Reports) }
        show("A trend") { router.open(Destination.Report("r-signups")) }
        show("A funnel") { router.replace(Destination.Report("r-funnel")) }
        show("A retention grid") { router.replace(Destination.Report("r-retention")) }
        show("A treemap") { router.replace(Destination.Report("r-treemap")) }
        show("A scatter") { router.replace(Destination.Report("r-scatter")) }
        show("A profile") { router.replace(Destination.Report("r-profile")) }
        show("A report that cannot run") { router.replace(Destination.Report("r-broken")) }
        show("A report that is gone") { router.replace(Destination.Report("r-gone")) }
        show("A new distribution") { router.replace(Destination.NewReport(ReportKind.Distribution)) }
        show("Accounts") { router.select(Tab.Accounts) }
        show("Accounts behind a mark") { dispatch(Action.SetDrill(Drill("Activated", listOf(1, 2, 3)))) }
        show("An account") { router.open(Destination.Account(session.value!!.data.accounts.first().id)) }
        show("An account that is gone") { router.replace(Destination.Account("a-0")) }
        show("Segments") {
            dispatch(Action.SetDrill(null))
            router.select(Tab.Segments)
        }
        show("A segment") { router.open(Destination.SegmentForm(state.segments.first().id)) }
        show("A new segment") { router.replace(Destination.SegmentForm(null)) }
        show("Annotations") { router.select(Tab.Annotations) }
        show("Settings") { router.open(Destination.Settings) }
        show("Search") { router.replace(Destination.Search) }
        show("Settings, dark") {
            dispatch(Action.SetSettings { it.copy(mode = ModeChoice.Dark) })
            router.replace(Destination.Settings)
        }
        show("Overview, dark, in another pairing") {
            val other = PMThemes.catalogue.last().pairing
            dispatch(Action.SetSettings { it.copy(pairing = "${other.system}/${other.palette}") })
            router.select(Tab.Overview)
        }
        rule.runOnUiThread {
            dispatch(Action.SetSettings { it.copy(mode = ModeChoice.System, pairing = "flint/cobalt") })
            store.signOut()
        }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    private fun dispatch(action: Action) = store.dispatch(action)

    @Test
    fun aPersonSignsInWithTheButton() {
        rule.waitUntil(60_000) { store.session.value != null }
        rule.runOnUiThread { store.signOut() }
        rule.waitForIdle()
        val first = Catalog.PEOPLE.first().first
        // The button sits below the fold on a small phone; its click action is what a screen reader
        // calls. Its words are a child of the clickable node, so the unmerged tree finds the pair.
        rule.onNode(hasClickAction() and hasAnyDescendant(hasText(Words.SignIn.submit(first))), useUnmergedTree = true)
            .performSemanticsAction(SemanticsActions.OnClick)
        rule.waitUntil(10_000) { store.session.value?.state?.accountId != null }
        assertEquals(Catalog.PEOPLE.first().id, state.accountId)
        rule.runOnUiThread { store.signOut() }
    }
}
