// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device, and presses through the flows that change the workspace. The
// checks move the app through its store and router, because they read what is
// drawn and not how a person got there; the flows press what a person presses.

package dev.polymorph.examples.understory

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
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

private const val WAIT_MILLIS = 20_000L

/** A whole scripted reply takes several seconds of timed events; a slow emulator takes longer. */
private const val REPLY_MILLIS = 90_000L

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

    private val app: Understory
        get() = ViewModelProvider(rule.activity)[UnderstoryViewModel::class.java].app

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Understory.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits for the screen's first load, which every data screen has, and checks it. */
    private fun loaded(name: String, key: String, change: Understory.() -> Unit) {
        show("$name, loading", change)
        rule.waitUntil(WAIT_MILLIS) { key in app.loads.state.value.loaded || key in app.loads.state.value.failed }
        check(name)
    }

    private fun fresh(account: String? = null) = rule.runOnUiThread {
        app.signOut()
        app.store.reset()
        app.store.setLook { Look() }
        account?.let { app.signIn(it) }
    }

    private fun idle(conversationId: String) =
        rule.waitUntil(REPLY_MILLIS) { app.store.state.value.workspace.conversation(conversationId)?.let { Tree.running(it) } == null }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        fresh()
        check("Sign in")
        loaded("Projects", "projects") { signIn("imani") }
        loaded("A project", "project:night-buses") { router.open(Destination.ProjectView("night-buses")) }
        show("A project's sources") { router.replace(Destination.ProjectView("night-buses", ProjectTab.Sources)) }
        show("A project's artifacts") { router.replace(Destination.ProjectView("night-buses", ProjectTab.Artifacts)) }
        loaded("A conversation", "chat:council-brief") { router.open(Destination.Chat("council-brief", "night-buses")) }
        show("A conversation's passages") { router.open(Destination.SourceView("rider-survey", 1)) }
        loaded("A source", "source:rider-survey") {}
        loaded("A source that fails", "source:lifecycle-paper") { router.replace(Destination.SourceView("lifecycle-paper")) }
        show("A missing source") { router.replace(Destination.SourceView("no-such-source")) }
        show("Add sources") { router.replace(Destination.AddSources("night-buses")) }
        loaded("A document", "artifact:art-council-brief-r0") { router.replace(Destination.ArtifactView("art-council-brief-r0")) }
        loaded("A table", "artifact:art-fare-options-r0") { router.replace(Destination.ArtifactView("art-fare-options-r0")) }
        loaded("A chart", "artifact:art-fare-options-r2") { router.replace(Destination.ArtifactView("art-fare-options-r2")) }
        loaded("Code", "artifact:art-headway-script-r0") { router.replace(Destination.ArtifactView("art-headway-script-r0")) }
        loaded("A form", "artifact:art-intercept-survey-r0") { router.replace(Destination.ArtifactView("art-intercept-survey-r0")) }
        show("A missing artifact") { router.replace(Destination.ArtifactView("no-such-artifact")) }
        show("New project") { router.replace(Destination.ProjectForm()) }
        show("Edit a project") { router.replace(Destination.ProjectForm("night-buses")) }
        show("A new conversation") {
            router.back()
            newConversation("cold-chain")
        }
        show("A missing conversation") { router.replace(Destination.Chat("no-such-chat", "night-buses")) }
        loaded("An archived conversation", "chat:logger-script") { router.replace(Destination.Chat("logger-script", "cold-chain")) }
        loaded("Artifacts", "artifacts") { router.select(Tab.Artifacts) }
        loaded("History", "history") { router.select(Tab.History) }
        show("Settings") { router.select(Tab.Settings) }
        show("Settings, dark") { store.setLook { it.copy(mode = ModeChoice.Dark) } }
        loaded("Projects, dark", "projects") { router.select(Tab.Projects) }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }

    // A submit Button inside a FormPage runs the page's onSubmit, so one press makes one project.
    @Test
    fun oneCreatePressMakesOneProject() {
        fresh(account = "imani")
        val before = rule.runOnUiThread {
            app.router.open(Destination.ProjectForm())
            app.store.state.value.workspace.projects.size
        }
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("Library late hours")
        rule.onNode(hasText(Words.ProjectForm.CREATE), true).performScrollTo().performClick()
        rule.waitForIdle()
        val projects = app.store.state.value.workspace.projects
        assertEquals(before + 1, projects.size)
        assertEquals("Library late hours", projects.last().name)
        assertEquals(Destination.ProjectView(projects.last().id), app.router.place.value.top)
    }

    // A prompt sent from the composer gets Fern's scripted reply, cited from the project's sources.
    @Test
    fun aPromptGetsACitedReply() {
        fresh(account = "imani")
        rule.runOnUiThread { app.newConversation("night-buses") }
        val id = (app.router.place.value.top as Destination.Chat).conversationId
        rule.waitUntil(WAIT_MILLIS) { "chat:$id" in app.loads.state.value.loaded }
        rule.onNode(hasSetTextAction(), true).performTextInput("Summarise what the sources say")
        rule.onNode(hasContentDescription(Words.Chat.SEND), true).performClick()
        rule.waitUntil(WAIT_MILLIS) { app.store.state.value.workspace.conversation(id) != null }
        idle(id)
        val thread = Tree.thread(app.store.state.value.workspace.conversation(id)!!)
        assertEquals(2, thread.size)
        assertEquals(MessageStatus.Complete, thread.last().status)
        assertTrue(thread.last().cites.isNotEmpty())
    }

    // Deleting a conversation asks first, and the notice after it puts the conversation back.
    @Test
    fun aDeletedConversationComesBackWithUndo() {
        fresh(account = "imani")
        rule.runOnUiThread { app.router.open(Destination.Chat("fare-options", "night-buses")) }
        rule.waitUntil(WAIT_MILLIS) { "chat:fare-options" in app.loads.state.value.loaded }
        rule.onNode(hasContentDescription(Words.Chat.MORE), true).performClick()
        rule.onNode(hasText(Words.Chat.REMOVE), true).performClick()
        rule.onNode(hasText(Words.Conversations.DELETE_CONFIRM), true).performClick()
        rule.waitForIdle()
        assertNull(app.store.state.value.workspace.conversation("fare-options"))
        rule.onNode(hasText(Words.Shell.UNDO), true).performClick()
        rule.waitForIdle()
        assertNotNull(app.store.state.value.workspace.conversation("fare-options"))
    }

    // A chart asks before it runs its query; allowing it writes the chart as an artifact.
    @Test
    fun aChartWaitsForApproval() {
        fresh(account = "imani")
        rule.runOnUiThread { app.newConversation("night-buses") }
        val id = (app.router.place.value.top as Destination.Chat).conversationId
        rule.waitUntil(WAIT_MILLIS) { "chat:$id" in app.loads.state.value.loaded }
        val before = app.store.state.value.workspace.artifacts.size
        rule.onNode(hasSetTextAction(), true).performTextInput("Chart the boardings by hour")
        rule.onNode(hasContentDescription(Words.Chat.SEND), true).performClick()
        rule.waitUntil(REPLY_MILLIS) {
            app.store.state.value.workspace.conversation(id)?.messages?.any { it.status == MessageStatus.Waiting } == true
        }
        rule.onAllNodes(hasText("Run the query"), true).onFirst().performScrollTo().performClick()
        idle(id)
        assertEquals(before + 1, app.store.state.value.workspace.artifacts.size)
    }

    // The form Fern drew hands its values over on its button, and sending them asks Fern to read them back.
    @Test
    fun aFormSendsItsAnswersToFern() {
        fresh(account = "imani")
        rule.runOnUiThread { app.router.open(Destination.ArtifactView("art-intercept-survey-r0")) }
        rule.waitUntil(WAIT_MILLIS) { "artifact:art-intercept-survey-r0" in app.loads.state.value.loaded }
        rule.onNode(hasText("Record this answer"), true).performScrollTo().performClick()
        rule.onNode(hasText(Words.Artifact.SEND), true).performScrollTo().performClick()
        rule.waitForIdle()
        idle("intercept-survey")
        val thread = Tree.thread(app.store.state.value.workspace.conversation("intercept-survey")!!)
        assertTrue(thread[thread.size - 2].text.startsWith("Form answers"))
        assertEquals(MessageStatus.Complete, thread.last().status)
    }
}
