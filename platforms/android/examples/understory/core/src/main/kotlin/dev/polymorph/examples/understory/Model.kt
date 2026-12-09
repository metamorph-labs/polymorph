// What Understory holds. A workspace is projects, and each project has sources,
// conversations and the artifacts Fern or the person wrote. The types follow the
// web app's (`apps/research/src/data/types.ts`) field for field, so the bundled
// seed reads straight into them.

package dev.polymorph.examples.understory

import java.time.Instant
import kotlinx.serialization.json.JsonElement

data class Person(val id: String, val name: String, val role: String)

data class Project(
    val id: String,
    val name: String,
    /** One or two sentences: what the project is trying to find out. */
    val summary: String,
    /** An icon role's name, as the web writes it. */
    val icon: String,
    val createdAt: Instant,
)

enum class SourceKind(val value: String) {
    Report("report"),
    Interview("interview"),
    Dataset("dataset"),
    Paper("paper"),
    Memo("memo"),
    Upload("upload"),
    ;

    companion object {
        fun of(value: String?): SourceKind = entries.firstOrNull { it.value == value } ?: Upload
    }
}

data class Source(
    val id: String,
    val projectId: String,
    val title: String,
    val kind: SourceKind,
    val author: String,
    /** When the source was written, as a person reads it: "March 2025". */
    val published: String,
    /** Where it came from, shortened: a host or a file name. */
    val origin: String,
    val addedAt: Instant,
    /** The text, a paragraph each. A citation names one by its position. */
    val paragraphs: List<String>,
    /** A seeded source whose first read in a launch fails, so the reader's failed state can be seen. */
    val fails: Boolean = false,
)

/** One passage a reply rests on: a paragraph of a source, counted from 0. */
data class Cite(val sourceId: String, val paragraph: Int)

enum class ArtifactKind(val value: String) {
    Document("document"),
    Code("code"),
    Table("table"),
    Chart("chart"),
    Screen("screen"),
    ;

    companion object {
        fun of(value: String?): ArtifactKind = entries.firstOrNull { it.value == value } ?: Document
    }
}

/** A code artifact's language, a chart's form (`bar` or `line`) and its unit. */
data class ArtifactMeta(val language: String? = null, val form: String? = null, val unit: String? = null) {
    /** This meta with every field `other` sets taken from it. */
    fun with(other: ArtifactMeta?): ArtifactMeta = if (other == null) {
        this
    } else {
        ArtifactMeta(other.language ?: language, other.form ?: form, other.unit ?: unit)
    }
}

/**
 * One version of an artifact. Every kind is held as text: markdown for a document, the code
 * itself, comma-separated rows for a table and a chart, and the screen spec for a screen.
 */
data class Version(
    val number: Int,
    val at: Instant,
    /** `assistant` or `person`. */
    val by: String,
    /** What changed, in a line. */
    val note: String,
    val text: String,
    val meta: ArtifactMeta,
    /** The version is still being written. */
    val streaming: Boolean = false,
    /** The reply that wrote it was stopped before the version was whole. */
    val partial: Boolean = false,
)

data class Artifact(
    val id: String,
    val projectId: String,
    /** The conversation it was written in. */
    val conversationId: String,
    val title: String,
    val kind: ArtifactKind,
    val versions: List<Version>,
) {
    val latest: Version? get() = versions.lastOrNull()
}

data class Attachment(
    val id: String,
    val name: String,
    val size: Long,
    /** The source the file became, when its text could be read. */
    val sourceId: String? = null,
)

enum class StepStatus(val value: String) {
    Pending("pending"),
    Running("running"),
    Done("done"),
    Error("error"),
    Skipped("skipped"),
    Stopped("stopped"),
    ;

    companion object {
        fun of(value: String?): StepStatus = entries.firstOrNull { it.value == value } ?: Pending
    }
}

enum class ToolStatus(val value: String) {
    Running("running"),
    Done("done"),
    Error("error"),
    Denied("denied"),
    Approval("approval"),
    Stopped("stopped"),
    ;

    companion object {
        fun of(value: String?): ToolStatus = entries.firstOrNull { it.value == value } ?: Done
    }
}

enum class Decision(val value: String) {
    Approved("approved"),
    Denied("denied"),
    ;

    companion object {
        fun of(value: String?): Decision? = entries.firstOrNull { it.value == value }
    }
}

data class PlanStep(val id: String, val title: String, val status: StepStatus, val description: String? = null)

/** A part of a reply, in the order the reply wrote it. */
sealed interface Part {
    /** Reasoning; `seconds` is null while it arrives. */
    data class Reasoning(val text: String, val seconds: Int?) : Part

    data class Plan(val steps: List<PlanStep>) : Part

    data class Tool(
        val id: String,
        val name: String,
        val summary: String,
        val icon: String,
        val status: ToolStatus,
        val input: JsonElement? = null,
        val output: String? = null,
        val duration: String? = null,
        val message: String? = null,
    ) : Part

    data class Text(val text: String) : Part

    data class ArtifactRef(val artifactId: String, val version: Int) : Part

    data class Approval(
        val id: String,
        val title: String,
        val description: String,
        /** What will run or be sent, verbatim. */
        val detail: String,
        /** `neutral` or `warning`. */
        val tone: String,
        val approveLabel: String,
        val denyLabel: String,
        val decision: Decision? = null,
    ) : Part
}

enum class MessageStatus(val value: String) {
    Streaming("streaming"),
    Waiting("waiting"),
    Complete("complete"),
    Stopped("stopped"),
    Error("error"),
    ;

    val running: Boolean get() = this == Streaming || this == Waiting

    companion object {
        fun of(value: String?): MessageStatus = entries.firstOrNull { it.value == value } ?: Complete
    }
}

/** What a prompt was asked about, kept so another answer to it is asked the same way. */
data class PromptContext(
    /** The artifact that was open beside the conversation. */
    val artifactId: String? = null,
    /** The prompt came from the artifact's own field, so it is a change whatever its words. */
    val change: Boolean? = null,
    /** The sources the prompt names. */
    val mentioned: List<String>? = null,
)

data class Message(
    val id: String,
    /** The message this one answers or follows. Null for a conversation's first. */
    val parentId: String?,
    /** `user` or `assistant`. */
    val role: String,
    val at: Instant,
    /** A person's words. An assistant's are in its parts. */
    val text: String,
    val attachments: List<Attachment> = emptyList(),
    val parts: List<Part> = emptyList(),
    /** The passages the reply cites, in the order `[n]` numbers them. */
    val cites: List<Cite> = emptyList(),
    val status: MessageStatus = MessageStatus.Complete,
    /** `helpful`, `unhelpful` or null. */
    val feedback: String? = null,
    val about: PromptContext? = null,
) {
    val fromPerson: Boolean get() = role == "user"

    /** Everything the message says, as one text: a person's words, or a reply's prose. */
    val spoken: String
        get() = if (fromPerson) text else parts.filterIsInstance<Part.Text>().joinToString("\n\n") { it.text }
}

data class Conversation(
    val id: String,
    val projectId: String,
    val title: String,
    val createdAt: Instant,
    val updatedAt: Instant,
    val pinned: Boolean,
    val archivedAt: Instant?,
    /** Every message of every branch. */
    val messages: List<Message>,
    /** The last message of the branch being read. */
    val leafId: String?,
)

enum class Tone(val value: String) {
    Plain("plain"),
    Warm("warm"),
    Formal("formal"),
    ;

    companion object {
        fun of(value: String?): Tone = entries.firstOrNull { it.value == value } ?: Plain
    }
}

enum class Length(val value: String) {
    Brief("brief"),
    Standard("standard"),
    Thorough("thorough"),
    ;

    companion object {
        fun of(value: String?): Length = entries.firstOrNull { it.value == value } ?: Standard
    }
}

/** How closely rows and controls sit. `System` follows the pairing. */
enum class Density(val value: String) {
    System("system"),
    Compact("compact"),
    Standard("standard"),
    Comfortable("comfortable"),
    ;

    companion object {
        fun of(value: String?): Density = entries.firstOrNull { it.value == value } ?: System
    }
}

data class Preferences(
    val tone: Tone = Tone.Plain,
    val length: Length = Length.Standard,
    val showReasoning: Boolean = true,
    /** What the person asks Fern to keep in mind, in their words. */
    val instructions: String = "",
    val density: Density = Density.System,
)

data class Account(val personId: String, val preferences: Preferences)

/** What the store and the assistant change together. */
data class Workspace(
    val projects: List<Project>,
    val sources: List<Source>,
    val artifacts: List<Artifact>,
    val conversations: List<Conversation>,
) {
    fun project(id: String?): Project? = projects.firstOrNull { it.id == id }
    fun source(id: String?): Source? = sources.firstOrNull { it.id == id }
    fun artifact(id: String?): Artifact? = artifacts.firstOrNull { it.id == id }
    fun conversation(id: String?): Conversation? = conversations.firstOrNull { it.id == id }
    fun sourcesOf(projectId: String): List<Source> = sources.filter { it.projectId == projectId }

    companion object {
        val EMPTY = Workspace(emptyList(), emptyList(), emptyList(), emptyList())
    }
}

/* The playbooks: what Fern knows how to write for each seeded project. ---------- */

data class Point(val label: String, val text: String, val cite: Cite)

data class SummaryPlay(val lead: String, val points: List<Point>, val close: String)

data class BriefPlay(val title: String, val markdown: String, val cites: List<Cite>, val reply: String, val questions: List<String>)

data class TablePlay(val title: String, val columns: List<String>, val rows: List<List<String>>, val cites: List<Cite>, val reply: String)

data class ChartPlay(
    val title: String,
    val form: String,
    val unit: String,
    val columns: List<String>,
    val rows: List<List<String>>,
    /** The query Fern asks to run before it draws the chart. */
    val query: String,
    val table: String,
    val cites: List<Cite>,
    val reply: String,
)

data class CodePlay(val title: String, val language: String, val text: String, val test: String, val reply: String)

/** A form Fern draws, its spec held as the text a screen artifact keeps. */
data class ScreenPlay(val title: String, val spec: String, val reply: String)

data class SendPlay(val to: String, val subject: String, val body: String)

data class Playbook(
    val projectId: String,
    /** The prompts an empty conversation offers. */
    val prompts: List<String>,
    val summary: SummaryPlay,
    val brief: BriefPlay,
    val table: TablePlay,
    val chart: ChartPlay,
    val code: CodePlay,
    val screen: ScreenPlay,
    val send: SendPlay,
)

/** The bundled seed: the workspace, the stand-in people and their accounts, and the playbooks. */
data class Seed(
    val workspace: Workspace,
    val people: List<Person>,
    val accounts: List<Account>,
    val playbooks: List<Playbook>,
)
