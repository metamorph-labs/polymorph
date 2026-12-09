package dev.polymorph.examples.understory

import java.time.Instant
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest

class MemoryStorage : Storage {
    var text: String? = null
    override fun read(): String? = text
    override fun write(text: String) {
        this.text = text
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class CoreTest {
    private val now: Instant = Instant.parse("2026-12-09T12:00:00Z")
    private val seed = Seeds.bundled(now)

    /** A scope on the test's clock that the test does not wait for, as a reply waiting on an answer never ends. */
    private fun TestScope.loose() = CoroutineScope(coroutineContext + SupervisorJob())

    private fun TestScope.store(storage: Storage? = null): Store =
        Store(seed, storage, loose(), clock = { now }).also { it.signIn("imani") }

    private fun Store.conversation(id: String) = state.value.workspace.conversation(id)!!

    private fun Store.lastReply(id: String) = Tree.thread(conversation(id)).last()

    @Test
    fun theSeedIsTheWebs() {
        val workspace = seed.workspace
        assertEquals(listOf("night-buses", "cold-chain", "onboarding"), workspace.projects.map { it.id })
        assertEquals(20, workspace.sources.size)
        assertEquals(12, workspace.conversations.size)
        assertEquals(17, workspace.artifacts.size)
        assertEquals(setOf(ArtifactKind.Document, ArtifactKind.Code, ArtifactKind.Table, ArtifactKind.Chart, ArtifactKind.Screen), workspace.artifacts.map { it.kind }.toSet())
        assertEquals(listOf("imani", "rafael", "noor"), seed.people.map { it.id })
        assertEquals(Tone.Formal, seed.accounts.first { it.personId == "rafael" }.preferences.tone)
        assertEquals(3, seed.playbooks.size)
        assertTrue(workspace.sources.any { it.fails })
        // Every instant is in the past, and the words are a phone's.
        assertTrue(workspace.conversations.all { it.updatedAt <= now && it.messages.all { message -> message.at <= now } })
        assertFalse(Seeds.bundledText().contains("browser"))
        // Every conversation reads to its leaf, and every reply is finished.
        workspace.conversations.forEach { conversation ->
            assertTrue(Tree.thread(conversation).isNotEmpty(), conversation.id)
            assertTrue(conversation.messages.none { it.status.running }, conversation.id)
        }
    }

    @Test
    fun aPromptPicksItsTurnByItsWords() {
        val project = seed.workspace.projects.first()
        fun intent(prompt: String, open: Artifact? = null) =
            Library.intentOf(Ask(prompt, project, seed.workspace.sourcesOf(project.id), seed.playbooks.first(), Preferences(), open = open))
        assertEquals(Intent.Brief, intent("Draft a brief for the council from these sources"))
        assertEquals(Intent.Summary, intent("What do the sources say riders want most?"))
        assertEquals(Intent.Table, intent("Compare the three fare options in a table"))
        assertEquals(Intent.Chart, intent("Chart boardings by hour of the night"))
        assertEquals(Intent.Send, intent("Send a summary to the team"))
        assertEquals(Intent.Fetch, intent("Look up the latest news"))
        assertEquals(Intent.Help, intent("What can you do?"))
        assertEquals(Intent.Search, intent("lighting at stops"))
        assertEquals(Intent.Change, intent("Make it shorter", seed.workspace.artifacts.first()))
    }

    @Test
    fun aReplyPlaysItsScriptToTheEnd() = runTest {
        val store = store()
        store.send(Prompt("night-buses", "c1", "Draft a brief for the council from these sources"))
        advanceTimeBy(2_000)
        assertEquals(MessageStatus.Streaming, store.lastReply("c1").status)
        advanceUntilIdle()
        val reply = store.lastReply("c1")
        assertEquals(MessageStatus.Complete, reply.status)
        assertEquals("Draft a brief for the council from…", store.conversation("c1").title)
        val ref = reply.parts.filterIsInstance<Part.ArtifactRef>().single()
        val artifact = store.state.value.workspace.artifact(ref.artifactId)!!
        assertEquals(ArtifactKind.Document, artifact.kind)
        assertFalse(artifact.versions.single().streaming)
        assertTrue(artifact.versions.single().text.startsWith("# "))
        assertTrue(reply.cites.isNotEmpty())
        assertTrue(reply.parts.filterIsInstance<Part.Plan>().single().steps.all { it.status == StepStatus.Done })
    }

    @Test
    fun stopSettlesWhatWasRunning() = runTest {
        val store = store()
        store.send(Prompt("night-buses", "c1", "Draft a brief for the council from these sources"))
        advanceTimeBy(6_000)
        store.stop("c1")
        advanceUntilIdle()
        val reply = store.lastReply("c1")
        assertEquals(MessageStatus.Stopped, reply.status)
        val plan = reply.parts.filterIsInstance<Part.Plan>().single()
        assertTrue(plan.steps.none { it.status == StepStatus.Running || it.status == StepStatus.Pending })
        assertTrue(reply.parts.filterIsInstance<Part.Tool>().none { it.status == ToolStatus.Running })
    }

    @Test
    fun aChartWaitsForItsApproval() = runTest {
        val store = store()
        store.send(Prompt("night-buses", "c1", "Chart boardings by hour of the night"))
        advanceUntilIdle()
        val waiting = store.lastReply("c1")
        assertEquals(MessageStatus.Waiting, waiting.status)
        assertNotNull(waiting.parts.filterIsInstance<Part.Approval>().single())
        store.answer(Ref("c1", waiting.id), Decision.Approved)
        advanceUntilIdle()
        val done = store.lastReply("c1")
        assertEquals(MessageStatus.Complete, done.status)
        assertEquals(Decision.Approved, done.parts.filterIsInstance<Part.Approval>().single().decision)
        val chart = store.state.value.workspace.artifact(done.parts.filterIsInstance<Part.ArtifactRef>().single().artifactId)!!
        assertEquals("bar", chart.latest!!.meta.form)
        assertTrue(TextKit.readSheet(chart.latest!!.text).rows.isNotEmpty())
    }

    @Test
    fun aDeniedSendSendsNothing() = runTest {
        val store = store()
        store.send(Prompt("night-buses", "c1", "Send a summary to the council"))
        advanceUntilIdle()
        val waiting = store.lastReply("c1")
        store.answer(Ref("c1", waiting.id), Decision.Denied)
        advanceUntilIdle()
        val done = store.lastReply("c1")
        assertEquals(ToolStatus.Denied, done.parts.filterIsInstance<Part.Tool>().single().status)
        assertTrue(done.spoken.contains("Not sent"))
    }

    @Test
    fun regenerateAndEditKeepBothBranches() = runTest {
        val store = store()
        store.send(Prompt("night-buses", "c1", "What do the sources say riders want most?"))
        advanceUntilIdle()
        val first = store.lastReply("c1")
        val prompt = store.conversation("c1").messages.first()
        store.regenerate("c1", prompt.id)
        advanceUntilIdle()
        val second = store.lastReply("c1")
        assertEquals(Tree.Standing(2, 2, first.id, null), Tree.standing(store.conversation("c1"), second))
        assertTrue(second.spoken != first.spoken)
        store.showBranch("c1", first.id)
        assertEquals(first.id, store.lastReply("c1").id)

        store.edit("c1", prompt.id, "Compare the three fare options in a table")
        advanceUntilIdle()
        val conversation = store.conversation("c1")
        val edited = Tree.thread(conversation).first()
        assertEquals("Compare the three fare options in a table", edited.text)
        assertEquals(Tree.Standing(2, 2, prompt.id, null), Tree.standing(conversation, edited))
        assertEquals(5, conversation.messages.size)
    }

    @Test
    fun aChangeWritesANewVersion() = runTest {
        val store = store()
        val artifact = seed.workspace.artifacts.first { it.kind == ArtifactKind.Document }
        store.send(
            Prompt(artifact.projectId, artifact.conversationId, "Make it shorter", about = PromptContext(artifactId = artifact.id, change = true)),
        )
        advanceUntilIdle()
        val next = store.state.value.workspace.artifact(artifact.id)!!
        assertEquals(artifact.versions.size + 1, next.versions.size)
        assertTrue(next.latest!!.note.isNotEmpty())
        assertTrue(next.latest!!.text != artifact.latest!!.text)
    }

    @Test
    fun revisionsChangeEachKind() {
        fun revise(kind: ArtifactKind, prompt: String): Revision? {
            val artifact = seed.workspace.artifacts.first { it.kind == kind }
            return Revise.revise(artifact, artifact.latest!!, prompt, seed.playbooks.firstOrNull { it.projectId == artifact.projectId })
        }
        assertNotNull(revise(ArtifactKind.Chart, "Switch it to lines"))
        assertNotNull(revise(ArtifactKind.Table, "Add a total row"))
        assertNotNull(revise(ArtifactKind.Code, "Add a test"))
        val screen = revise(ArtifactKind.Screen, "Add a rating")
        assertNotNull(screen)
        assertTrue(screen.text.contains("\"component\": \"Rating\""))
        assertTrue(Revise.shorten("# T\n\nOne. Two. Three.\n").contains("One."))
    }

    @Test
    fun aSearchFindsPassagesAndConversations() {
        val sources = seed.workspace.sourcesOf("night-buses")
        val hits = Search.passages(sources, "lighting at the stops", 3)
        assertTrue(hits.isNotEmpty())
        assertTrue(hits.groupBy { it.sourceId }.values.all { it.size <= 2 })
        assertTrue(Search.conversations(seed.workspace.conversations, "council").isNotEmpty())
        assertEquals(listOf(4 to 12), Search.marks("The lighting", "light"))
    }

    @Test
    fun theStateIsKeptAndReadBack() = runTest {
        val storage = MemoryStorage()
        val store = store(storage)
        store.setLook { it.copy(pairing = "press/carmine", mode = ModeChoice.Dark) }
        store.setPreferences { it.copy(tone = Tone.Warm) }
        store.send(Prompt("cold-chain", "c1", "Summarise what the sources say"))
        advanceUntilIdle()
        assertNotNull(storage.text)
        val again = Store(seed, storage, loose(), clock = { now })
        assertEquals("imani", again.state.value.me)
        assertEquals("press/carmine", again.state.value.look.pairing)
        assertEquals(Tone.Warm, again.state.value.preferences.tone)
        assertEquals(store.state.value.workspace, again.state.value.workspace)
    }

    @Test
    fun aReplyLeftRunningIsReadAsStopped() = runTest {
        val storage = MemoryStorage()
        val store = store(storage)
        store.send(Prompt("night-buses", "c1", "Draft a brief for the council from these sources"))
        advanceTimeBy(3_000)
        val again = Store(seed, storage, loose(), clock = { now })
        val reply = Tree.thread(again.state.value.workspace.conversation("c1")!!).last()
        assertEquals(MessageStatus.Stopped, reply.status)
    }

    @Test
    fun deletesAreUndone() = runTest {
        val store = store()
        val before = store.state.value.workspace
        val removed = store.deleteProject("night-buses")
        assertNull(store.state.value.workspace.project("night-buses"))
        assertTrue(store.state.value.workspace.sourcesOf("night-buses").isEmpty())
        store.restore(removed)
        val after = store.state.value.workspace
        assertEquals(before.projects.map { it.id }.toSet(), after.projects.map { it.id }.toSet())
        assertEquals(before.sources.size, after.sources.size)
        assertEquals(before.conversations.size, after.conversations.size)
        assertEquals(before.artifacts.size, after.artifacts.size)

        val conversation = store.deleteConversation("council-brief")
        assertTrue(conversation.artifacts.isNotEmpty())
        store.restore(conversation)
        assertNotNull(store.state.value.workspace.conversation("council-brief"))
    }

    @Test
    fun aNewProjectGetsAnImprovisedPlaybook() = runTest {
        val store = store()
        val project = store.newProject("Bike lanes", "Where to put them.")
        store.send(Prompt(project.id, "c1", "Summarise what the sources say"))
        advanceUntilIdle()
        assertTrue(store.lastReply("c1").spoken.contains("no sources yet"))
        val source = Source("s1", project.id, "Counts", SourceKind.Upload, "You", "", "counts.txt", now, listOf("Cyclists counted on Mill Road were 1,200 a day.", "Most rode at rush hour."))
        store.addSources(listOf(source))
        store.send(Prompt(project.id, "c1", "Draft a brief from these sources"))
        advanceUntilIdle()
        val reply = store.lastReply("c1")
        val artifact = store.state.value.workspace.artifact(reply.parts.filterIsInstance<Part.ArtifactRef>().single().artifactId)!!
        assertEquals("Notes on Bike lanes", artifact.title)
    }

    @Test
    fun theRouterKeepsAStackForEachTab() {
        val router = Router()
        router.open(Destination.ProjectView("night-buses"))
        router.select(Tab.History)
        router.open(Destination.Chat("council-brief", "night-buses"))
        assertTrue(router.back())
        assertEquals(Tab.History, router.place.value.tab)
        assertTrue(router.back())
        assertEquals(Tab.Projects, router.place.value.tab)
        assertEquals(listOf(Destination.ProjectView("night-buses")), router.place.value.stack)
        assertTrue(router.back())
        assertFalse(router.back())
    }

    @Test
    fun aSheetIsReadAndWritten() {
        val text = TextKit.writeSheet(listOf("Name", "Count"), listOf(listOf("A, B", "2"), listOf("C", "10")))
        assertEquals("Name,Count\n\"A, B\",2\nC,10\n", text)
        val sheet = TextKit.readSheet(text)
        assertEquals(listOf(false, true), sheet.numeric)
        assertEquals("A, B", sheet.rows.first().first())
        assertEquals(1, TextKit.readSheet("Name,Count\nA,1\nB,", streaming = true).rows.size)
    }
}
