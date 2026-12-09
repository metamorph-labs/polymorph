// What a reply is made of. A reply arrives as events, each one a small change to
// the reply's message or to the artifact it is writing, and `apply` makes that
// change (`apps/research/src/logic/engine/events.ts`).

package dev.polymorph.examples.understory

import java.time.Instant
import kotlinx.serialization.json.JsonElement

sealed interface TurnEvent {
    /** Reasoning that arrives. The first one opens the reasoning. */
    data class Reasoning(val text: String) : TurnEvent

    /** The reasoning is over, after this many seconds. */
    data class Reasoned(val seconds: Int) : TurnEvent

    data class Plan(val steps: List<Pair<String, String>>) : TurnEvent

    data class Step(val id: String, val status: StepStatus, val description: String? = null) : TurnEvent

    /** A tool call starts. With `approval`, it waits for the person's answer first. */
    data class Tool(
        val id: String,
        val name: String,
        val summary: String,
        val icon: String? = null,
        val input: JsonElement? = null,
        val approval: Boolean = false,
    ) : TurnEvent

    data class Tooled(
        val id: String,
        val status: ToolStatus,
        val output: String? = null,
        val duration: String? = null,
        val message: String? = null,
    ) : TurnEvent

    /** The passages the reply cites, in the order its `[n]` marks number them. */
    data class Sources(val cites: List<Cite>) : TurnEvent

    data class Text(val text: String) : TurnEvent

    /** An artifact opens: a new one, or with `artifactId` a new version of one that exists. */
    data class OpenArtifact(
        val artifactId: String? = null,
        val title: String,
        val kind: ArtifactKind,
        val meta: ArtifactMeta? = null,
        val note: String,
    ) : TurnEvent

    data class ArtifactText(val text: String) : TurnEvent

    data object ArtifactDone : TurnEvent

    /** A request for the person's permission. The run waits after it. */
    data class Approval(
        val id: String,
        val title: String,
        val description: String,
        val detail: String,
        val tone: String,
        val approveLabel: String,
        val denyLabel: String,
    ) : TurnEvent

    data object Fail : TurnEvent

    data object Done : TurnEvent
}

/** An event and how long after the one before it happens, in milliseconds. */
data class Timed(val wait: Long, val event: TurnEvent)

/** A turn: what happens, and after an approval what happens on each answer. */
data class Script(val intent: Intent, val steps: List<Timed>, val after: Map<Decision, List<Timed>>? = null)

/** The message a turn's events change. */
data class Ref(val conversationId: String, val messageId: String)

object Events {
    private fun Workspace.onConversation(id: String, change: (Conversation) -> Conversation): Workspace {
        var changed = false
        val next = conversations.map {
            if (it.id != id) {
                it
            } else {
                val made = change(it)
                if (made != it) changed = true
                made
            }
        }
        return if (changed) copy(conversations = next) else this
    }

    private fun Workspace.onMessage(ref: Ref, change: (Message) -> Message): Workspace =
        onConversation(ref.conversationId) { Tree.amend(it, ref.messageId, change) }

    fun messageOf(workspace: Workspace, ref: Ref): Message? =
        workspace.conversation(ref.conversationId)?.messages?.firstOrNull { it.id == ref.messageId }

    private fun Message.onParts(change: (Part) -> Part): Message = copy(parts = parts.map(change))

    /** The artifact part a reply wrote last, which is the one its artifact events write to. */
    private fun openArtifact(message: Message): Part.ArtifactRef? = message.parts.lastOrNull { it is Part.ArtifactRef } as? Part.ArtifactRef

    private fun Workspace.onVersion(message: Message?, change: (Artifact, Int) -> Artifact?): Workspace {
        val part = message?.let(::openArtifact) ?: return this
        return copy(artifacts = artifacts.mapNotNull { if (it.id != part.artifactId) it else change(it, part.version) })
    }

    /** The artifact id a reply's new artifact takes. A reply writes at most one new artifact. */
    fun artifactIdFor(messageId: String) = "art-$messageId"

    /** The workspace after one event of a reply. An event for a message that is gone changes nothing. */
    fun apply(workspace: Workspace, ref: Ref, event: TurnEvent, at: Instant): Workspace {
        val message = messageOf(workspace, ref) ?: return workspace
        return when (event) {
            is TurnEvent.Reasoning -> workspace.onMessage(ref) { held ->
                val last = held.parts.lastOrNull()
                if (last is Part.Reasoning && last.seconds == null) {
                    held.copy(parts = held.parts.dropLast(1) + last.copy(text = last.text + event.text))
                } else {
                    held.copy(parts = held.parts + Part.Reasoning(event.text, null))
                }
            }
            is TurnEvent.Reasoned -> workspace.onMessage(ref) { held ->
                held.onParts { if (it is Part.Reasoning && it.seconds == null) it.copy(seconds = event.seconds) else it }
            }
            is TurnEvent.Plan -> workspace.onMessage(ref) { held ->
                held.copy(parts = held.parts + Part.Plan(event.steps.map { (id, title) -> PlanStep(id, title, StepStatus.Pending) }))
            }
            is TurnEvent.Step -> workspace.onMessage(ref) { held ->
                held.onParts { part ->
                    if (part !is Part.Plan) {
                        part
                    } else {
                        part.copy(
                            steps = part.steps.map {
                                if (it.id != event.id) it else it.copy(status = event.status, description = event.description ?: it.description)
                            },
                        )
                    }
                }
            }
            is TurnEvent.Tool -> workspace.onMessage(ref) { held ->
                held.copy(
                    parts = held.parts + Part.Tool(
                        id = event.id,
                        name = event.name,
                        summary = event.summary,
                        icon = event.icon ?: "tool",
                        status = if (event.approval) ToolStatus.Approval else ToolStatus.Running,
                        input = event.input,
                    ),
                )
            }
            is TurnEvent.Tooled -> workspace.onMessage(ref) { held ->
                held.onParts { part ->
                    if (part !is Part.Tool || part.id != event.id) {
                        part
                    } else {
                        part.copy(
                            status = event.status,
                            output = event.output ?: part.output,
                            duration = event.duration ?: part.duration,
                            message = event.message ?: part.message,
                        )
                    }
                }
            }
            is TurnEvent.Sources -> workspace.onMessage(ref) { it.copy(cites = event.cites) }
            is TurnEvent.Text -> workspace.onMessage(ref) { held ->
                val last = held.parts.lastOrNull()
                if (last is Part.Text) {
                    held.copy(parts = held.parts.dropLast(1) + last.copy(text = last.text + event.text))
                } else {
                    held.copy(parts = held.parts + Part.Text(event.text))
                }
            }
            is TurnEvent.OpenArtifact -> {
                val conversation = workspace.conversation(ref.conversationId) ?: return workspace
                val existing = event.artifactId?.let { workspace.artifact(it) }
                val id = existing?.id ?: artifactIdFor(ref.messageId)
                val last = existing?.latest
                val number = (last?.number ?: 0) + 1
                val version = Version(
                    number = number,
                    at = at,
                    by = "assistant",
                    note = event.note,
                    text = "",
                    meta = (last?.meta ?: ArtifactMeta()).with(event.meta),
                    streaming = true,
                )
                val artifacts = if (existing == null) {
                    workspace.artifacts + Artifact(id, conversation.projectId, conversation.id, event.title, event.kind, listOf(version))
                } else {
                    workspace.artifacts.map { if (it.id == id) it.copy(versions = it.versions + version) else it }
                }
                workspace.copy(artifacts = artifacts).onMessage(ref) { it.copy(parts = it.parts + Part.ArtifactRef(id, number)) }
            }
            is TurnEvent.ArtifactText -> workspace.onVersion(message) { artifact, number ->
                artifact.copy(versions = artifact.versions.map { if (it.number == number) it.copy(text = it.text + event.text) else it })
            }
            TurnEvent.ArtifactDone -> workspace.onVersion(message) { artifact, number ->
                artifact.copy(versions = artifact.versions.map { if (it.number == number) it.copy(streaming = false) else it })
            }
            is TurnEvent.Approval -> workspace.onMessage(ref) { held ->
                held.copy(
                    status = MessageStatus.Waiting,
                    parts = held.parts + Part.Approval(event.id, event.title, event.description, event.detail, event.tone, event.approveLabel, event.denyLabel),
                )
            }
            TurnEvent.Fail -> settle(workspace, ref, MessageStatus.Error)
            TurnEvent.Done -> workspace.onMessage(ref) { held ->
                held.onParts { if (it is Part.Reasoning && it.seconds == null) it.copy(seconds = 1) else it }.copy(status = MessageStatus.Complete)
            }
        }
    }

    /**
     * The workspace after a reply ends before its script does: the person stopped it, or it
     * failed. Nothing keeps a running mark. A tool that was running is stopped, a step that was
     * running is stopped and the steps after it are skipped, and a version being written is kept
     * as far as it got, or dropped when nothing of it had arrived.
     */
    fun settle(workspace: Workspace, ref: Ref, status: MessageStatus): Workspace {
        val message = messageOf(workspace, ref) ?: return workspace
        if (!message.status.running) return workspace
        var dropped: Pair<String, Int>? = null
        val closed = workspace.onVersion(message) { artifact, number ->
            val version = artifact.versions.firstOrNull { it.number == number }
            when {
                version == null || !version.streaming -> artifact
                version.text.isBlank() -> {
                    dropped = artifact.id to number
                    val versions = artifact.versions.filter { it.number != number }
                    if (versions.isEmpty()) null else artifact.copy(versions = versions)
                }
                else -> artifact.copy(versions = artifact.versions.map { if (it.number == number) it.copy(streaming = false, partial = true) else it })
            }
        }
        return closed.onMessage(ref) { held ->
            held.copy(
                status = status,
                parts = held.parts
                    .filterNot { it is Part.ArtifactRef && dropped == (it.artifactId to it.version) }
                    .map { part ->
                        when (part) {
                            is Part.Reasoning -> if (part.seconds == null) part.copy(seconds = 1) else part
                            is Part.Tool -> if (part.status == ToolStatus.Running || part.status == ToolStatus.Approval) part.copy(status = ToolStatus.Stopped) else part
                            is Part.Plan -> part.copy(
                                steps = part.steps.map {
                                    when (it.status) {
                                        StepStatus.Running -> it.copy(status = if (status == MessageStatus.Error) StepStatus.Error else StepStatus.Stopped)
                                        StepStatus.Pending -> it.copy(status = StepStatus.Skipped)
                                        else -> it
                                    }
                                },
                            )
                            is Part.Approval -> if (part.decision == null) part.copy(decision = Decision.Denied) else part
                            else -> part
                        }
                    },
            )
        }
    }

    /** The workspace after the person answers the approval a reply waits on. The reply goes on. */
    fun decide(workspace: Workspace, ref: Ref, decision: Decision): Workspace = workspace.onMessage(ref) { held ->
        if (held.status != MessageStatus.Waiting) {
            held
        } else {
            held.onParts { if (it is Part.Approval && it.decision == null) it.copy(decision = decision) else it }.copy(status = MessageStatus.Streaming)
        }
    }

    /** The workspace after a whole script, with no waits. */
    fun play(workspace: Workspace, ref: Ref, script: Script, at: Instant, decision: Decision = Decision.Approved): Workspace {
        var next = workspace
        for (timed in script.steps) next = apply(next, ref, timed.event, at)
        val after = script.after
        if (after != null) {
            next = decide(next, ref, decision)
            for (timed in after[decision].orEmpty()) next = apply(next, ref, timed.event, at)
        }
        return next
    }
}
