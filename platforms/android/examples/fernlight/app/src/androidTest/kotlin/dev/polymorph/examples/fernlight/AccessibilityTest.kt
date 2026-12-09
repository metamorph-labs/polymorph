// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device, and presses through the flows that change the studio. The checks
// move the app through its store and router, because they read what is drawn
// and not how a person got there; the flows press what a person presses.

package dev.polymorph.examples.fernlight

import androidx.compose.ui.test.hasContentDescription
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

    private val app: Fernlight
        get() = ViewModelProvider(rule.activity)[FernlightViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Fernlight.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Fernlight.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(WAIT_MILLIS) { key in app.loads.state.value.loaded || key in app.loads.state.value.failed }
        check(name)
    }

    private fun fresh(account: String? = null) = rule.runOnUiThread {
        app.signOut()
        app.reset()
        app.studio.setLook { Look() }
        account?.let { app.signIn(it) }
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        fresh()
        check("Sign in")
        loaded("Home", "home") { signIn("mara") }
        loaded("Library", "library") { router.select(Tab.Library) }
        show("Library, selecting") { library.value = library.value.copy(selecting = true, selected = setOf("night-tarn")) }
        show("Library, nothing found") {
            library.value = LibraryView()
            setQuery { it.copy(text = "no picture shows this") }
        }
        loaded("A picture", "photo") {
            setQuery { Query() }
            router.open(Destination.Photo("night-tarn"))
        }
        show("A lost picture") { router.replace(Destination.Photo("harbour-crane")) }
        show("A missing picture") { router.replace(Destination.Photo("no-such-picture")) }
        show("Edit") { router.replace(Destination.Edit("night-tarn")) }
        show("Add") { router.replace(Destination.Add()) }
        loaded("Albums", "albums") { router.select(Tab.Albums) }
        show("An album") { router.open(Destination.AlbumView("tideline")) }
        loaded("Episodes", "episodes") { router.select(Tab.Episodes) }
        loaded("An episode", "episode") { router.open(Destination.EpisodeView("kelp-forest")) }
        for (tab in listOf("notes", "transcript", "takes", "release")) {
            show("An episode, $tab") { router.replace(Destination.EpisodeView("kelp-forest", tab)) }
        }
        show("A draft episode") { router.replace(Destination.EpisodeView("storm-glass")) }
        show("New episode") { router.replace(Destination.NewEpisode) }
        show("Settings") { router.select(Tab.Settings) }
        show("Settings, dark") { studio.setLook { it.copy(mode = ModeChoice.Dark) } }
        show("Home, dark") { router.select(Tab.Home) }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // A submit Button inside a FormPage runs the page's onSubmit after its own onClick, so a
    // button that carried both would act twice. One press of Start the episode makes one episode.
    @Test
    fun oneStartPressMakesOneEpisode() {
        fresh(account = "mara")
        val before = rule.runOnUiThread {
            app.router.show(Tab.Episodes, Destination.NewEpisode)
            app.studio.state.value.episodes.size
        }
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("Gannets off the stack")
        rule.onNode(hasText(Words.NewEpisode.SUBMIT), true).performScrollTo().performClick()
        rule.waitForIdle()
        val state = rule.runOnUiThread { app.studio.state.value }
        assertEquals(before + 1, state.episodes.size)
        val made = state.episodes.single { it.title == "Gannets off the stack" }
        assertEquals(Destination.EpisodeView(made.id), app.router.place.value.top)
    }

    // Deleting an episode asks first, and the notice after it puts the episode back.
    @Test
    fun aDeletedEpisodeComesBackWithUndo() {
        fresh(account = "mara")
        rule.runOnUiThread { app.router.show(Tab.Episodes, Destination.EpisodeView("last-ferry")) }
        rule.waitUntil(WAIT_MILLIS) { "episode" in app.loads.state.value.loaded }
        rule.onNode(hasText(Words.Episode.MORE), true).performClick()
        rule.onNode(hasText(Words.Episode.DELETE), true).performClick()
        rule.onAllNodes(hasText(Words.Episode.DELETE), true).onLast().performClick()
        rule.waitForIdle()
        assertNull(app.studio.state.value.episode("last-ferry"))
        rule.onNode(hasText(Words.Shell.UNDO), true).performClick()
        rule.waitForIdle()
        assertNotNull(app.studio.state.value.episode("last-ferry"))
    }

    // Starring from a picture's page changes the picture, and the label says what a press does next.
    @Test
    fun starringAPictureTurnsTheButtonToUnstar() {
        fresh(account = "mara")
        rule.runOnUiThread { app.router.show(Tab.Library, Destination.Photo("kelp-cove")) }
        rule.waitUntil(WAIT_MILLIS) { "photo" in app.loads.state.value.loaded }
        val was = app.studio.state.value.picture("kelp-cove")!!.starred
        rule.onNode(hasContentDescription(if (was) Words.Photo.UNSTAR else Words.Photo.STAR)).performClick()
        rule.waitForIdle()
        assertEquals(!was, app.studio.state.value.picture("kelp-cove")!!.starred)
    }
}
