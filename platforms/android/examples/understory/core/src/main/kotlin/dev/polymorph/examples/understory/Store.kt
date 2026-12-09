// Everything a person changes in Understory: the projects, their sources, the
// conversations and the artifacts, what belongs to each account and how the app
// looks. It starts from the seed, is kept in a file and survives a relaunch. The
// store also plays Fern's replies: each is a coroutine that applies a script's
// events in time, waits on an approval, and stops when asked.

package dev.polymorph.examples.understory

import java.time.Instant
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

enum class ModeChoice { System, Light, Dark }

/** How the app looks on this phone, whoever is signed in: the pairing and the mode. */
data class Look(val pairing: String = "desktop/azure", val mode: ModeChoice = ModeChoice.System)

data class AppState(
    /** The person signed in, or null. */
    val me: String?,
    val people: List<Person>,
    val accounts: List<Account>,
    val workspace: Workspace,
    val look: Look,
) {
    fun person(id: String?): Person? = people.firstOrNull { it.id == id }

    /** The signed-in account's preferences. */
    val preferences: Preferences get() = accounts.firstOrNull { it.personId == me }?.preferences ?: Preferences()
}

/** Where the state is kept between launches. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

object Seeds {
    fun bundledText(): String =
        checkNotNull(Seeds::class.java.getResourceAsStream("/understory/data.json.txt")) { "understory/data.json.txt is not bundled" }
            .bufferedReader()
            .use { it.readText() }

    fun bundled(now: Instant): Seed = Codec.seed(bundledText(), now)
}

/** What a prompt carries besides its words. */
data class Prompt(
    val projectId: String,
    /** The conversation it joins, which the first prompt creates. */
    val conversationId: String,
    val text: String,
    val attachments: List<Attachment> = emptyList(),
    /** Sources the prompt's files became, added before the reply reads the library. */
    val sources: List<Source> = emptyList(),
    /** The message it follows, when it is not the end of the branch being read. Null starts a first branch. */
    val parentId: String? = null,
    val branch: Boolean = false,
    val about: PromptContext? = null,
)

class Store(
    val seed: Seed,
    private val storage: Storage?,
    private val scope: CoroutineScope,
    private val clock: () -> Instant = Instant::now,
    /** Multiplies every wait of a reply. A test passes a small one. */
    private val pace: Double = 1.0,
) {
    private val mutable = MutableStateFlow(initial())
    val state: StateFlow<AppState> = mutable.asStateFlow()

    private class Run(val ref: Ref, val job: Job, val decision: CompletableDeferred<Decision>)

    /** The replies being written, by conversation. */
    private val runs = mutableMapOf<String, Run>()
    private var persisting: Job? = null
    private var serial = 0

    private fun initial(): AppState {
        val stored = storage?.read()?.let { Codec.stored(it, clock()) }
        if (stored == null) return AppState(null, seed.people, seed.accounts, seed.workspace, Look())
        // A reply that was arriving when the app closed cannot go on, because its run is gone.
        var workspace = stored.workspace
        for (conversation in workspace.conversations) {
            for (message in conversation.messages) {
                if (message.status.running) workspace = Events.settle(workspace, Ref(conversation.id, message.id), MessageStatus.Stopped)
            }
        }
        return AppState(stored.me, seed.people, stored.accounts.ifEmpty { seed.accounts }, workspace, stored.look)
    }

    private fun update(change: (AppState) -> AppState) {
        val before = mutable.value
        val next = change(before)
        if (next == before) return
        mutable.value = next
        persist()
    }

    private fun onWorkspace(change: (Workspace) -> Workspace) = update { it.copy(workspace = change(it.workspace)) }

    /** The state is written once it has been still for a moment, so a streaming reply is written at its end. */
    private fun persist() {
        val storage = storage ?: return
        persisting?.cancel()
        persisting = scope.launch {
            delay(STORE_MILLIS)
            val now = mutable.value
            storage.write(Codec.write(Codec.Stored(now.me, now.look, now.accounts, now.workspace)))
        }
    }

    /** Writes a change that is still waiting, as when the app leaves the screen. */
    fun flush() {
        val storage = storage ?: return
        if (persisting?.isActive != true) return
        persisting?.cancel()
        val now = mutable.value
        storage.write(Codec.write(Codec.Stored(now.me, now.look, now.accounts, now.workspace)))
    }

    /** An id nothing else in the launch has. */
    fun newId(prefix: String): String {
        serial += 1
        return "$prefix-${clock().toEpochMilli().toString(36)}${serial.toString(36)}"
    }

    fun playbookOf(projectId: String): Playbook? = seed.playbooks.firstOrNull { it.projectId == projectId }

    /* The session and the look ----------------------------------------------------- */

    fun signIn(personId: String) = update { it.copy(me = personId) }

    fun signOut() {
        stopAll()
        update { it.copy(me = null) }
    }

    fun setLook(change: (Look) -> Look) = update { it.copy(look = change(it.look)) }

    fun setPreferences(change: (Preferences) -> Preferences) = update { state ->
        val me = state.me ?: return@update state
        val held = state.accounts.firstOrNull { it.personId == me }
        val next = Account(me, change(held?.preferences ?: Preferences()))
        state.copy(accounts = if (held == null) state.accounts + next else state.accounts.map { if (it.personId == me) next else it })
    }

    /** Puts back the seeded workspace and the seeded preferences. The look stays. */
    fun reset() {
        stopAll()
        update { it.copy(workspace = seed.workspace, accounts = seed.accounts) }
    }

    /** Puts back what an act removed. Something that is there already is left as it is. */
    fun restore(removed: Workspace) = onWorkspace { held ->
        fun <T> merge(list: List<T>, back: List<T>, id: (T) -> String): List<T> = list + back.filter { item -> list.none { id(it) == id(item) } }
        Workspace(
            projects = merge(held.projects, removed.projects) { it.id },
            sources = merge(held.sources, removed.sources) { it.id },
            artifacts = merge(held.artifacts, removed.artifacts) { it.id },
            conversations = merge(held.conversations, removed.conversations) { it.id },
        )
    }

    /* Fern ----------------------------------------------------------------------------- */

    private fun begin(ref: Ref) {
        val now = mutable.value
        val ask = askFor(now, ref) ?: return
        val script = Library.scriptFor(ask)
        val decision = CompletableDeferred<Decision>()
        val job = scope.launch {
            for (timed in script.steps) {
                delay((timed.wait * pace).toLong())
                emit(ref, timed.event)
            }
            val after = script.after ?: return@launch
            val answer = decision.await()
            for (timed in after[answer].orEmpty()) {
                delay((timed.wait * pace).toLong())
                emit(ref, timed.event)
            }
        }
        runs[ref.conversationId] = Run(ref, job, decision)
        job.invokeOnCompletion { if (runs[ref.conversationId]?.job === job) runs.remove(ref.conversationId) }
    }

    private fun emit(ref: Ref, event: TurnEvent) = onWorkspace { Events.apply(it, ref, event, clock()) }

    /** What the library needs to answer a reply's prompt, or null when the reply or its prompt is gone. */
    fun askFor(state: AppState, ref: Ref): Ask? {
        val workspace = state.workspace
        val conversation = workspace.conversation(ref.conversationId) ?: return null
        val reply = conversation.messages.firstOrNull { it.id == ref.messageId } ?: return null
        val prompt = conversation.messages.firstOrNull { it.id == reply.parentId } ?: return null
        val project = workspace.project(conversation.projectId) ?: return null
        val about = prompt.about
        return Ask(
            prompt = prompt.text,
            project = project,
            sources = workspace.sourcesOf(project.id),
            playbook = playbookOf(project.id),
            preferences = state.preferences,
            attachments = prompt.attachments,
            open = about?.artifactId?.let { workspace.artifact(it) },
            change = about?.change == true,
            mentioned = about?.mentioned.orEmpty(),
            attempt = Tree.siblings(conversation, reply).indexOfFirst { it.id == reply.id },
        )
    }

    private fun emptyReply(id: String, parentId: String, at: Instant) =
        Message(id = id, parentId = parentId, role = "assistant", at = at, text = "", status = MessageStatus.Streaming)

    /** Sends a prompt and starts its reply. A conversation writes one reply at a time, so a new prompt ends the one before. */
    fun send(prompt: Prompt) {
        stop(prompt.conversationId)
        val at = clock()
        val userId = newId("u")
        val replyId = newId("r")
        onWorkspace { held ->
            var workspace = held
            if (workspace.conversation(prompt.conversationId) == null) {
                workspace = workspace.copy(
                    conversations = workspace.conversations + Conversation(prompt.conversationId, prompt.projectId, "", at, at, false, null, emptyList(), null),
                )
            }
            if (prompt.sources.isNotEmpty()) workspace = workspace.copy(sources = workspace.sources + prompt.sources)
            workspace.copy(
                conversations = workspace.conversations.map { conversation ->
                    if (conversation.id != prompt.conversationId) return@map conversation
                    val parentId = if (prompt.branch) prompt.parentId else conversation.leafId
                    val message = Message(userId, parentId, "user", at, prompt.text, prompt.attachments, about = prompt.about)
                    val first = conversation.messages.isEmpty()
                    val next = Tree.append(Tree.append(conversation, message), emptyReply(replyId, userId, at))
                    val named = first && conversation.title.isEmpty()
                    if (named) next.copy(title = Tree.titleFrom(prompt.text.trim().ifEmpty { prompt.attachments.firstOrNull()?.name ?: "" })) else next
                },
            )
        }
        begin(Ref(prompt.conversationId, replyId))
    }

    /** Starts another reply to a prompt, beside the ones it has. */
    fun regenerate(conversationId: String, promptId: String) {
        stop(conversationId)
        val replyId = newId("r")
        val at = clock()
        onWorkspace { workspace ->
            workspace.copy(conversations = workspace.conversations.map { if (it.id == conversationId) Tree.append(it, emptyReply(replyId, promptId, at)) else it })
        }
        begin(Ref(conversationId, replyId))
    }

    /** Sends an earlier message again with new words, as a branch beside it. */
    fun edit(conversationId: String, messageId: String, text: String) {
        val conversation = mutable.value.workspace.conversation(conversationId) ?: return
        val original = conversation.messages.firstOrNull { it.id == messageId } ?: return
        send(
            Prompt(
                projectId = conversation.projectId,
                conversationId = conversationId,
                text = text,
                attachments = original.attachments,
                parentId = original.parentId,
                branch = true,
                about = original.about,
            ),
        )
    }

    /** Stops the reply a conversation is writing or waiting on. */
    fun stop(conversationId: String) {
        val held = runs.remove(conversationId)
        held?.job?.cancel()
        val conversation = mutable.value.workspace.conversation(conversationId) ?: return
        for (message in conversation.messages.filter { it.status.running }) {
            onWorkspace { Events.settle(it, Ref(conversationId, message.id), MessageStatus.Stopped) }
        }
    }

    private fun stopAll() {
        runs.values.forEach { it.job.cancel() }
        runs.clear()
    }

    /** Answers the approval a reply waits on. A reply with no run, as after a relaunch, ends there. */
    fun answer(ref: Ref, decision: Decision) {
        onWorkspace { Events.decide(it, ref, decision) }
        val held = runs[ref.conversationId]
        if (held != null && held.ref == ref) {
            held.decision.complete(decision)
        } else {
            emit(ref, TurnEvent.Done)
        }
    }

    /** Reads the branch that holds a message. */
    fun showBranch(conversationId: String, messageId: String) = onConversation(conversationId) { Tree.showBranch(it, messageId) }

    fun feedback(ref: Ref, value: String?) = onConversation(ref.conversationId) { conversation ->
        Tree.amend(conversation, ref.messageId) { it.copy(feedback = if (it.feedback == value) null else value) }
    }

    /* Conversations ---------------------------------------------------------------------- */

    private fun onConversation(id: String, change: (Conversation) -> Conversation) = onWorkspace { workspace ->
        workspace.copy(conversations = workspace.conversations.map { if (it.id == id) change(it) else it })
    }

    fun renameConversation(id: String, title: String) = onConversation(id) { it.copy(title = title) }

    fun pinConversation(id: String, pinned: Boolean) = onConversation(id) { it.copy(pinned = pinned) }

    fun archiveConversation(id: String, archived: Boolean) {
        if (archived) stop(id)
        onConversation(id) { it.copy(archivedAt = if (archived) clock() else null, pinned = if (archived) false else it.pinned) }
    }

    /** Deletes a conversation and what Fern wrote in it, and returns what was removed. */
    fun deleteConversation(id: String): Workspace {
        stop(id)
        val held = mutable.value.workspace
        val removed = Workspace(emptyList(), emptyList(), held.artifacts.filter { it.conversationId == id }, held.conversations.filter { it.id == id })
        onWorkspace { workspace ->
            workspace.copy(conversations = workspace.conversations.filter { it.id != id }, artifacts = workspace.artifacts.filter { it.conversationId != id })
        }
        return removed
    }

    /* Projects ---------------------------------------------------------------------------- */

    fun newProject(name: String, summary: String): Project {
        val project = Project(newId("p"), name, summary, "folder", clock())
        onWorkspace { it.copy(projects = it.projects + project) }
        return project
    }

    fun editProject(id: String, name: String, summary: String) = onWorkspace { workspace ->
        workspace.copy(projects = workspace.projects.map { if (it.id == id) it.copy(name = name, summary = summary) else it })
    }

    /** Deletes a project with everything in it, and returns what was removed. */
    fun deleteProject(id: String): Workspace {
        val held = mutable.value.workspace
        held.conversations.filter { it.projectId == id }.forEach { stop(it.id) }
        val removed = Workspace(
            held.projects.filter { it.id == id },
            held.sources.filter { it.projectId == id },
            held.artifacts.filter { it.projectId == id },
            held.conversations.filter { it.projectId == id },
        )
        onWorkspace { workspace ->
            Workspace(
                workspace.projects.filter { it.id != id },
                workspace.sources.filter { it.projectId != id },
                workspace.artifacts.filter { it.projectId != id },
                workspace.conversations.filter { it.projectId != id },
            )
        }
        return removed
    }

    /* Sources ------------------------------------------------------------------------------ */

    fun addSources(sources: List<Source>) = onWorkspace { it.copy(sources = it.sources + sources) }

    /** Removes a source from its library, and returns what was removed. */
    fun deleteSource(id: String): Workspace {
        val removed = Workspace(emptyList(), mutable.value.workspace.sources.filter { it.id == id }, emptyList(), emptyList())
        onWorkspace { workspace -> workspace.copy(sources = workspace.sources.filter { it.id != id }) }
        return removed
    }

    /* Artifacts ------------------------------------------------------------------------------ */

    /** Saves a person's text as a new version. A restore keeps the form of the version it restores. */
    fun saveVersion(artifactId: String, text: String, note: String, meta: ArtifactMeta? = null) = onWorkspace { workspace ->
        workspace.copy(
            artifacts = workspace.artifacts.map { artifact ->
                if (artifact.id != artifactId) return@map artifact
                val last = artifact.latest
                artifact.copy(
                    versions = artifact.versions + Version(
                        number = (last?.number ?: 0) + 1,
                        at = clock(),
                        by = "person",
                        note = note,
                        text = text,
                        meta = meta ?: last?.meta ?: ArtifactMeta(),
                    ),
                )
            },
        )
    }

    fun renameArtifact(id: String, title: String) = onWorkspace { workspace ->
        workspace.copy(artifacts = workspace.artifacts.map { if (it.id == id) it.copy(title = title) else it })
    }

    /** Deletes an artifact with every version, and returns what was removed. */
    fun deleteArtifact(id: String): Workspace {
        val removed = Workspace(emptyList(), emptyList(), mutable.value.workspace.artifacts.filter { it.id == id }, emptyList())
        onWorkspace { workspace -> workspace.copy(artifacts = workspace.artifacts.filter { it.id != id }) }
        return removed
    }

    companion object {
        const val STORE_MILLIS = 400L
    }
}
