// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device, and presses through the flows that change the wiki. The checks
// move the app through its store and router, because they read what is drawn
// and not how a person got there; the flows press what a person presses.

package dev.polymorph.examples.brindle

import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.accessibility.enableAccessibilityChecks
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.tryPerformAccessibilityChecks
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onFirst
import androidx.lifecycle.ViewModelProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType
import com.google.android.apps.common.testing.accessibility.framework.integrations.espresso.AccessibilityValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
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

    private val app: Brindle
        get() = ViewModelProvider(rule.activity)[BrindleViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Brindle.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Brindle.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(WAIT_MILLIS) { key in app.loads.state.value.loaded || key in app.loads.state.value.failed }
        check(name)
    }

    private fun fresh(account: String? = null) = rule.runOnUiThread {
        app.signOut()
        app.wiki.reset()
        app.wiki.setLook { Look() }
        account?.let { app.signIn(it) }
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        fresh()
        val page = "eng-incident"
        check("Sign in")
        loaded("Home", "home") { signIn(seed.accountIds.first()) }
        show("Home, a newcomer") {
            signOut()
            signIn(seed.accountIds.last())
        }
        loaded("Spaces", "spaces") { router.select(Tab.Spaces) }
        loaded("A space", "space:engineering") { router.open(Destination.SpaceDetail("engineering")) }
        show("A space, a page picked") { pageShown.value = page }
        loaded("A page", "page:$page") {
            pageShown.value = null
            router.open(Destination.PageView(page))
        }
        show("An old version") { router.replace(Destination.PageView(page, 2)) }
        loaded("A page that fails", "page:hb-vendors") { router.replace(Destination.PageView("hb-vendors")) }
        show("A missing page") { router.replace(Destination.PageView("no-such-page")) }
        show("Edit") { router.replace(Destination.Edit(page)) }
        loaded("History", "history:$page") { router.replace(Destination.History(page)) }
        show("History, a version") { versionShown.value = 3 }
        show("New page") {
            versionShown.value = null
            router.replace(Destination.NewPage(spaceId = "handbook"))
        }
        loaded("Search", "search") { router.select(Tab.Search) }
        show("Search, results") { search.value = Query(text = "incident") }
        show("Search, nothing found") { search.value = Query(text = "no page says this") }
        loaded("Changes", "changes") { router.select(Tab.Changes) }
        show("More") { router.select(Tab.More) }
        loaded("People", "people") { router.open(Destination.People) }
        loaded("A person", "person:tomas") { router.open(Destination.Profile("tomas")) }
        loaded("Templates", "templates") {
            router.back()
            router.replace(Destination.Templates)
        }
        loaded("Archive", "archive") { router.replace(Destination.Archive) }
        show("Help") { router.replace(Destination.Help) }
        show("Settings") { router.replace(Destination.Settings) }
        show("Settings, dark") { wiki.setLook { it.copy(mode = ModeChoice.Dark) } }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // A submit Button inside a FormPage runs the page's onSubmit after its own onClick, so a
    // button that carried both would act twice. One press of Start writing makes one draft and
    // opens it; one press of Publish the page makes one page.
    @Test
    fun oneCreatePressMakesOnePage() {
        fresh(account = "priya")
        val before = rule.runOnUiThread {
            app.router.open(Destination.NewPage(spaceId = "handbook"))
            app.wiki.state.value.pages.size
        }
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("Bike storage")
        rule.onNode(hasText(Words.New.SUBMIT), true).performScrollTo().performClick()
        rule.waitForIdle()
        assertEquals(Destination.Edit(null), app.router.place.value.top)
        assertNotNull(app.wiki.state.value.account.drafts[NEW_DRAFT])
        rule.onAllNodes(hasSetTextAction())[1].performTextInput("The racks are by the east door.")
        rule.onNode(hasText(Words.Edit.PUBLISH_NEW), true).performScrollTo().performClick()
        rule.waitForIdle()
        val state = app.wiki.state.value
        assertEquals(before + 1, state.pages.size)
        assertNull(state.account.drafts[NEW_DRAFT])
        assertEquals("Bike storage", state.pages.last().title)
    }

    // Deleting a page asks first, and the notice after it puts the page back.
    @Test
    fun aDeletedPageComesBackWithUndo() {
        fresh(account = "priya")
        rule.runOnUiThread { app.router.open(Destination.PageView("eng-setup")) }
        rule.waitUntil(WAIT_MILLIS) { "page:eng-setup" in app.loads.state.value.loaded }
        rule.onNode(hasContentDescription(Words.Page.MORE), true).performClick()
        rule.onNode(hasText(Words.Page.DELETE), true).performClick()
        rule.onNode(hasText(Words.Page.DELETE_CONFIRM), true).performClick()
        rule.waitForIdle()
        assertNull(app.wiki.state.value.page("eng-setup"))
        rule.onNode(hasText(Words.Shell.UNDO), true).performClick()
        rule.waitForIdle()
        assertNotNull(app.wiki.state.value.page("eng-setup"))
    }
}
