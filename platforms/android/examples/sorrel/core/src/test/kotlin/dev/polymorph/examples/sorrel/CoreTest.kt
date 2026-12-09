package dev.polymorph.examples.sorrel

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest

@OptIn(ExperimentalCoroutinesApi::class)
class CoreTest {
    private val data = SorrelData.bundled()
    private val start = Instant.parse("2026-12-09T12:00:00Z").toEpochMilli()

    private class Memory(var text: String? = null) : Storage {
        override fun read() = text
        override fun write(text: String) {
            this.text = text
        }
    }

    private fun TestScope.store(storage: Storage? = null, pace: Pace = Pace(arrivalMs = 0, replyMs = 1_000, undoMs = 5_000)) =
        MailStore(data, backgroundScope, ZoneOffset.UTC, { start + testScheduler.currentTime }, storage, pace)

    private fun MailStore.inbox() = Mailbox.conversationsIn(state.value.conversations, View.Inbox, now)

    @Test
    fun theBundledDataHoldsBothMailboxes() {
        val maya = data.seed("maya", start, ZoneOffset.UTC)
        val theo = data.seed("theo", start, ZoneOffset.UTC)
        assertEquals(listOf("maya", "theo"), data.personas.map { it.id })
        val inbox = Mailbox.conversationsIn(maya.conversations, View.Inbox, start)
        // Sixty rest in the inbox, and two of them are snoozed.
        assertEquals(58, inbox.size)
        assertEquals(2, Mailbox.conversationsIn(maya.conversations, View.Of(Folder.Snoozed), start).size)
        assertEquals(18, inbox.count(Mailbox::isUnread))
        assertEquals(3, maya.drafts.size)
        assertEquals(8, maya.arrivals.size)
        assertTrue(maya.conversations.all { conversation -> conversation.messages.all { it.at <= start + 86_400_000 } })
        assertTrue(theo.conversations.size < 10)
        assertTrue(maya.conversations.any { it.fails })
        // The out-of-office reply is written for next week, from the day of launch.
        assertEquals(LocalDate.of(2026, 12, 14), maya.preferences.outOfOffice.start)
        assertTrue("Monday 21 December" in maya.preferences.outOfOffice.subject)
    }

    @Test
    fun anActCanBeUndone() = runTest {
        val store = store()
        store.signIn("maya")
        val first = store.inbox().first()
        store.triage(listOf(first.id), Change.Move(Place.Archive))
        assertTrue(store.inbox().none { it.id == first.id })
        assertTrue(Mailbox.inFolder(store.state.value.conversations.first { it.id == first.id }, Folder.Archive, store.now))
        assertTrue(store.undo())
        assertEquals(first.id, store.inbox().first().id)
        assertFalse(store.undo())
    }

    @Test
    fun aSentMessageWaitsThenLeavesAndIsAnswered() = runTest {
        val store = store()
        var happenings = listOf<Happening>()
        store.onHappening = { happenings = happenings + it }
        store.signIn("maya")
        val thread = store.state.value.conversations.first { it.subject == "Kitchen extension: revised drawings" }
        val draftId = assertNotNull(store.answer(thread.id, DraftMode.Reply))
        store.editDraft(draftId) { it.copy(text = "Thanks, **Dana**.") }
        assertEquals(thread.id, store.send(draftId))
        val sending = store.state.value.conversations.first { it.id == thread.id }.messages.last()
        assertEquals(MessageState.Sending, sending.state)
        assertTrue(Mailbox.conversationsIn(store.state.value.conversations, View.Of(Folder.Sent), store.now).any { it.id == thread.id })
        advanceTimeBy(5_001)
        runCurrent()
        assertEquals(MessageState.Sent, store.state.value.conversations.first { it.id == thread.id }.messages.last().state)
        advanceTimeBy(1_001)
        runCurrent()
        val answered = store.state.value.conversations.first { it.id == thread.id }
        assertEquals(MessageState.Received, answered.messages.last().state)
        assertTrue(Mailbox.isUnread(answered))
        assertEquals(Place.Inbox, answered.place)
        assertTrue(happenings.first() is Happening.Sent)
        assertTrue(happenings.last() is Happening.Arrived)
    }

    @Test
    fun anUndoneSendGivesTheDraftBack() = runTest {
        val store = store()
        store.signIn("maya")
        val draftId = store.newDraft(listOf(Party("Dana Whitfield", "dana.whitfield@larkmail.example")))
        store.editDraft(draftId) { it.copy(subject = "Tiles", text = "Which green?") }
        val conversationId = assertNotNull(store.send(draftId))
        assertEquals(draftId, store.unsend("m-$draftId"))
        assertTrue(store.state.value.conversations.none { it.id == conversationId })
        assertEquals("Which green?", store.state.value.drafts.first { it.id == draftId }.text)
        advanceTimeBy(10_000)
        runCurrent()
        assertTrue(store.state.value.conversations.none { it.id == conversationId })
    }

    @Test
    fun aDraftWithoutARecipientIsNotSent() = runTest {
        val store = store()
        store.signIn("maya")
        val draftId = store.newDraft()
        assertEquals(SendProblem.NoRecipient, Writing.sendProblem(store.state.value.drafts.first { it.id == draftId }))
        assertNull(store.send(draftId))
        // A fresh draft nobody wrote in is dropped when it is left, and is not listed.
        assertTrue(store.writtenDrafts().none { it.id == draftId })
        store.dropIfUntouched(draftId)
        assertTrue(store.state.value.drafts.none { it.id == draftId })
    }

    @Test
    fun aScheduledMessageLeavesAtItsTimeAndASnoozeEnds() = runTest {
        val store = store()
        store.signIn("maya")
        val scheduled = Mailbox.conversationsIn(store.state.value.conversations, View.Of(Folder.Scheduled), store.now)
        assertEquals(1, scheduled.size)
        val snoozed = store.inbox().first()
        store.triage(listOf(snoozed.id), Change.Snooze(store.now + 60_000))
        assertTrue(store.inbox().none { it.id == snoozed.id })
        advanceTimeBy(2 * 86_400_000L)
        runCurrent()
        val back = store.state.value.conversations.first { it.id == snoozed.id }
        assertTrue(back.returned)
        assertTrue(store.inbox().any { it.id == snoozed.id })
        assertTrue(Mailbox.conversationsIn(store.state.value.conversations, View.Of(Folder.Scheduled), store.now).isEmpty())
    }

    @Test
    fun aRefreshBringsTheNextMessageThroughTheFilters() = runTest {
        val store = store()
        store.signIn("maya")
        val before = store.state.value.arrivals.size
        assertTrue(store.fetchNext())
        assertEquals(before - 1, store.state.value.arrivals.size)
        assertTrue(Mailbox.isUnread(store.inbox().first()))
        repeat(before) { store.fetchNext() }
        assertFalse(store.fetchNext())
    }

    @Test
    fun deletingALabelTakesItOffEverythingAndItsFilters() = runTest {
        val store = store()
        store.signIn("maya")
        assertTrue(store.state.value.filters.any { it.labelId == "finance" })
        store.deleteLabel("finance")
        val held = store.state.value
        assertTrue(held.labels.none { it.id == "finance" })
        assertTrue(held.conversations.none { "finance" in it.labels })
        assertTrue(held.filters.none { it.labelId == "finance" })
    }

    @Test
    fun aDeletedContactComesBackOnUndo() = runTest {
        val store = store()
        store.signIn("maya")
        val contact = store.state.value.contacts.first()
        store.deleteContact(contact.id)
        assertTrue(store.state.value.contacts.none { it.id == contact.id })
        store.undo()
        assertTrue(store.state.value.contacts.any { it.id == contact.id })
    }

    @Test
    fun theStateIsKeptAcrossALaunch() = runTest {
        val memory = Memory()
        val store = store(memory)
        store.signIn("maya")
        store.setPairing("journal/umber")
        val first = store.inbox().first()
        store.triage(listOf(first.id), Change.Star(true))
        store.preferences { it.copy(name = "Maya O.") }
        store.flush()
        val again = store(memory)
        val held = again.state.value
        assertTrue(held.signedIn)
        assertEquals("journal/umber", held.pairing)
        assertTrue(held.conversations.first { it.id == first.id }.starred)
        assertEquals("Maya O.", held.preferences?.name)
        assertEquals(store.state.value.conversations.size, held.conversations.size)
        assertEquals(store.state.value.drafts, held.drafts)
    }

    @Test
    fun aReplyGoesToTheSenderAndReplyAllToEveryoneElse() {
        val maya = data.seed("maya", start, ZoneOffset.UTC)
        val thread = maya.conversations.first { it.subject == "Kitchen extension: revised drawings" }
        val mine = listOf("maya@haldenrowe.example", "maya.okafor@fernpost.example")
        val reply = Writing.draftFor(thread, DraftMode.Reply, "d", start, mine)
        assertEquals(1, reply.to.size)
        assertEquals("Re: Kitchen extension: revised drawings", reply.subject)
        val all = Writing.draftFor(thread, DraftMode.ReplyAll, "d", start, mine)
        assertTrue(all.to.size + all.cc.size > 1)
        assertTrue((all.to + all.cc).none { it.email in mine })
        val forward = Writing.draftFor(thread, DraftMode.Forward, "d", start, mine)
        assertTrue(forward.to.isEmpty())
        assertTrue(Writing.isAddress("someone@example.com"))
        assertFalse(Writing.isAddress("someone@example"))
    }

    @Test
    fun searchFindsEveryWordAndHonoursTheFilters() {
        val maya = data.seed("maya", start, ZoneOffset.UTC)
        val invoices = Search.search(maya.conversations, "invoice", SearchFilters())
        assertTrue(invoices.isNotEmpty())
        val withFiles = Search.search(maya.conversations, "invoice", SearchFilters(attachment = true))
        assertTrue(withFiles.size < invoices.size)
        assertTrue(withFiles.all { Mailbox.hasAttachments(it.conversation) })
        assertTrue(Search.search(maya.conversations, "", SearchFilters()).isEmpty())
        assertTrue(Search.search(maya.conversations, "zzzz nothing", SearchFilters()).isEmpty())
    }

    @Test
    fun richTextReadsAndWritesPlainText() {
        val document = RichText.fromText("Hello Dana,\n\nThe island moves.\nSee you Friday.")
        assertEquals("Hello Dana,\n\nThe island moves.\nSee you Friday.", RichText.plainText(document))
        assertEquals("Hello Dana, The…", RichText.excerpt(document, 16))
        assertTrue(RichText.isEmpty(RichText.fromText("  \n ")))
    }

    @Test
    fun backPopsThenReturnsToTheInbox() {
        val router = Router()
        router.show(Root.Contacts)
        router.open(Destination.Person("p"))
        assertTrue(router.back())
        assertEquals(Root.Contacts, router.spot.value.root)
        assertTrue(router.back())
        assertEquals(Spot(), router.spot.value)
        assertFalse(router.back())
    }

    @Test
    fun presetsAreAhead() {
        val zone = ZoneOffset.UTC
        // Wednesday at noon: later today, tomorrow, Saturday and Monday.
        val presets = When(zone).presets(start)
        assertEquals(listOf(PresetId.LaterToday, PresetId.Tomorrow, PresetId.Weekend, PresetId.NextWeek), presets.map { it.id })
        assertTrue(presets.all { it.at > start })
    }
}
