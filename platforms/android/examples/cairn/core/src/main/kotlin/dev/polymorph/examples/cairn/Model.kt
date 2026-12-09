// The workspace's types: the people, the projects, the cycles, the issues with
// their activity and comments, the saved views and the notifications. A day is a
// `LocalDate` and a moment a `LocalDateTime` on the device's clock, as the web
// app reads its moments in the reader's own zone.

package dev.polymorph.examples.cairn

import java.time.LocalDate
import java.time.LocalDateTime
import kotlinx.serialization.json.JsonElement

/** The six places an issue can be, in the order the board draws them. */
enum class Status(val key: String) {
    Backlog("backlog"),
    Todo("todo"),
    InProgress("in-progress"),
    InReview("in-review"),
    Done("done"),
    Cancelled("cancelled");

    /** The statuses that still ask for work. */
    val open: Boolean get() = this != Done && this != Cancelled

    companion object {
        fun of(key: String): Status? = entries.firstOrNull { it.key == key }
    }
}

/** Most pressing first, which is the order a sort by priority uses. */
enum class Priority(val key: String) {
    Urgent("urgent"),
    High("high"),
    Medium("medium"),
    Low("low"),
    None("none");

    companion object {
        fun of(key: String): Priority? = entries.firstOrNull { it.key == key }
    }
}

data class Person(
    val id: String,
    val name: String,
    val role: String,
    val team: String,
    val email: String,
    val place: String,
    val about: String,
) {
    /** The name a mention is typed with: `@Tomasz`. */
    val firstName: String get() = name.substringBefore(' ')
}

/** One product area of a project. An area with children is a branch of the component tree. */
data class Component(val id: String, val name: String, val children: List<Component> = emptyList())

data class Project(
    val id: String,
    /** The prefix of its issues' keys: `MOB`. */
    val key: String,
    val name: String,
    val summary: String,
    val leadId: String,
    val memberIds: List<String>,
    val components: List<Component>,
    val startedOn: LocalDate,
)

data class Cycle(val id: String, val number: Int, val name: String, val start: LocalDate, val end: LocalDate)

/** The fields whose changes the activity records, with the words the activity names them by. */
enum class Field(val key: String, val label: String) {
    Status("status", "status"),
    Priority("priority", "priority"),
    Assignee("assignee", "assignee"),
    Labels("labels", "labels"),
    Estimate("estimate", "estimate"),
    Due("due", "due date"),
    Title("title", "title"),
    Description("description", "description"),
    Parent("parent", "parent issue"),
    Cycle("cycle", "cycle"),
    Component("component", "component");

    companion object {
        fun of(key: String): Field? = entries.firstOrNull { it.key == key }
    }
}

sealed interface Activity {
    val id: String
    val at: LocalDateTime
    val actorId: String

    data class Created(override val id: String, override val at: LocalDateTime, override val actorId: String) : Activity
    data class Commented(override val id: String, override val at: LocalDateTime, override val actorId: String) : Activity
    data class Changed(
        override val id: String,
        override val at: LocalDateTime,
        override val actorId: String,
        val field: Field,
        /** The value before and after, as a person reads it. Empty for "none". */
        val from: String,
        val to: String,
    ) : Activity
}

/** A comment, or a reply to one. A reply has no replies of its own. */
data class Comment(
    val id: String,
    val authorId: String,
    val at: LocalDateTime,
    /** A rich-text document (`polymorph-rich-text/1`). */
    val body: JsonElement,
    val edited: Boolean,
    val replies: List<Comment> = emptyList(),
)

data class Issue(
    /** The key a person reads: `MOB-142`. */
    val id: String,
    val projectId: String,
    val number: Int,
    val title: String,
    /** A rich-text document (`polymorph-rich-text/1`). */
    val description: JsonElement,
    val status: Status,
    val priority: Priority,
    val assigneeId: String?,
    val reporterId: String,
    val labels: List<String>,
    /** Points, or null when nobody has estimated it. */
    val estimate: Int?,
    val due: LocalDate?,
    val parentId: String?,
    val cycleId: String?,
    val componentId: String?,
    val createdAt: LocalDateTime,
    val updatedAt: LocalDateTime,
    val completedAt: LocalDateTime?,
    val activity: List<Activity>,
    val comments: List<Comment>,
    /** The issue whose first open fails, so the failed state can be seen. */
    val flaky: Boolean = false,
) {
    val open: Boolean get() = status.open
}

enum class DueFilter(val key: String) {
    Overdue("overdue"),
    Week("week"),
    None("none");

    companion object {
        fun of(key: String?): DueFilter? = entries.firstOrNull { it.key == key }
    }
}

/** The filter's assignee: anyone (null), the person signed in, nobody, or one person. */
object Assignee {
    const val ME = "me"
    const val UNASSIGNED = "unassigned"
}

/** The status filter's word for every status that still asks for work. */
const val OPEN = "open"

/** What the issue list is narrowed by. Null and the empty string narrow nothing. */
data class Filters(
    val query: String = "",
    val projectId: String? = null,
    /** A status's key, or `open`. */
    val status: String? = null,
    val priority: Priority? = null,
    /** A person's id, `me`, `unassigned`, or null for anyone. */
    val assigneeId: String? = null,
    val label: String? = null,
    val cycleId: String? = null,
    val due: DueFilter? = null,
)

enum class SortKey(val key: String) {
    Id("id"),
    Title("title"),
    Status("status"),
    Priority("priority"),
    Assignee("assignee"),
    Estimate("estimate"),
    Due("due"),
    Updated("updated");

    companion object {
        fun of(key: String): SortKey? = entries.firstOrNull { it.key == key }
    }
}

data class Sort(val key: SortKey, val ascending: Boolean)

data class View(val id: String, val name: String, val filters: Filters, val sort: Sort)

enum class NotificationKind(val key: String) {
    Assigned("assigned"),
    Mentioned("mentioned"),
    Commented("commented"),
    Status("status");

    companion object {
        fun of(key: String): NotificationKind? = entries.firstOrNull { it.key == key }
    }
}

data class Notification(
    val id: String,
    /** Whose inbox it is in. */
    val personId: String,
    val at: LocalDateTime,
    val kind: NotificationKind,
    val issueId: String,
    val actorId: String,
    /** What happened, a sentence fragment after the actor's name. */
    val summary: String,
    val read: Boolean,
)

/** Everything the app starts from, every date resolved against `today`. */
data class Seed(
    val today: LocalDate,
    val people: List<Person>,
    /** The accounts the sign-in screen offers. */
    val accountIds: List<String>,
    val projects: List<Project>,
    val cycles: List<Cycle>,
    val issues: List<Issue>,
    val views: List<View>,
    val notifications: List<Notification>,
) {
    fun person(id: String?): Person? = people.firstOrNull { it.id == id }

    fun project(id: String?): Project? = projects.firstOrNull { it.id == id }

    fun cycle(id: String?): Cycle? = cycles.firstOrNull { it.id == id }
}
