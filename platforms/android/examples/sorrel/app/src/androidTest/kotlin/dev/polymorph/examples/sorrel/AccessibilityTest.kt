// Runs the Accessibility Test Framework's checks over every screen of the app
// on a device. The test moves the app through its stores and its router,
// because the checks read what is drawn and not how a person got there, and
// fails with the list of what the framework reports as an error.

package dev.polymorph.examples.sorrel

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
                val bounds = result.element?.boundsInScreen
                val line = "$screen: ${result.sourceCheckClass.simpleName}: ${result.message} at $bounds"
                when (result.type) {
                    AccessibilityCheckResultType.ERROR -> errors += line
                    AccessibilityCheckResultType.WARNING -> warnings += line
                    else -> Unit
                }
            }
        }

    private val app: Sorrel
        get() = checkNotNull(ViewModelProvider(rule.activity)[SorrelViewModel::class.java].app.value)

    /** Checks what is drawn now, in the window drawn last: a dialog or sheet when one is open. */
    private fun check(name: String) {
        screen = name
        rule.waitForIdle()
        rule.onAllNodes(isRoot()).onLast().tryPerformAccessibilityChecks()
    }

    private fun show(name: String, change: Sorrel.() -> Unit) {
        rule.runOnUiThread { app.change() }
        check(name)
    }

    /** Waits out a data screen's load, so the check reads the screen and not its Skeletons. */
    private fun loaded(name: String, key: String) {
        rule.waitUntil(10_000) { key in app.loads.state.value.loaded }
        check(name)
    }

    @Test
    fun everyScreenPassesTheFrameworksChecks() {
        rule.enableAccessibilityChecks(validator)
        rule.waitUntil(30_000) { ViewModelProvider(rule.activity)[SorrelViewModel::class.java].app.value != null }
        rule.runOnUiThread {
            app.signOut()
            app.loads.hold(null)
        }
        check("Sign in")
        show("Inbox, loading") {
            router.reset()
            store.signIn("maya")
        }
        loaded("Inbox", "mail")
        val conversation = Mailbox.conversationsIn(app.store.state.value.conversations, View.Inbox, app.store.now).first()
        show("Inbox, selecting") { store.toggle(conversation.id) }
        show("Snooze sheet") { acts.ask(Sheet.Snooze(setOf(conversation.id))) }
        show("Labels sheet") { acts.ask(Sheet.Labels(setOf(conversation.id))) }
        show("Trash") {
            acts.ask(null)
            store.select(emptySet())
            router.show(Root.Mail(View.Of(Folder.Trash)))
        }
        loaded("Trash, loaded", "mail")
        show("Empty the trash") { acts.ask(Sheet.EmptyTrash) }
        show("Drafts") {
            acts.ask(null)
            router.show(Root.Mail(View.Of(Folder.Drafts)))
        }
        show("Conversation") {
            router.show(Root.Mail(View.Inbox))
            openThread(conversation.id)
        }
        loaded("Conversation, loaded", "thread")
        show("A missing conversation") { router.replace(Destination.Thread("nowhere")) }
        show("Compose") { openDraft(store.answer(conversation.id, DraftMode.Reply) ?: store.newDraft()) }
        loaded("Compose, loaded", "compose")
        show("Search") { router.open(Destination.Search) }
        loaded("Search, loaded", "search")
        show("Contacts") { router.show(Root.Contacts) }
        loaded("Contacts, loaded", "contacts")
        val contact = app.store.state.value.contacts.first()
        show("A contact") { router.open(Destination.Person(contact.id)) }
        loaded("A contact, loaded", "contact")
        show("Editing a contact") { router.open(Destination.PersonForm(contact.id)) }
        loaded("Editing a contact, loaded", "contact-form")
        show("A missing contact") { router.replace(Destination.Person("nobody")) }
        show("Settings") { router.show(Root.Settings) }
        loaded("Settings, loaded", "settings")
        show("Labels") { router.open(Destination.Labels) }
        loaded("Labels, loaded", "labels")
        show("Signatures and replies") { router.replace(Destination.Replies) }
        loaded("Signatures and replies, loaded", "replies")
        show("Filters") { router.replace(Destination.Filters) }
        loaded("Filters, loaded", "filters")
        show("Settings, dark") {
            router.show(Root.Settings)
            store.setMode(ModeChoice.Dark)
        }
        show("Inbox, empty") {
            store.setMode(ModeChoice.System)
            loads.hold(Hold.Empty)
            router.show(Root.Mail(View.Inbox))
        }
        show("Settings, signed out") {
            loads.hold(null)
            signOut()
        }

        println("Accessibility warnings (${warnings.size}):\n" + warnings.distinct().joinToString("\n"))
        assertEquals("The framework's errors:\n" + errors.distinct().joinToString("\n"), 0, errors.size)
    }
}
