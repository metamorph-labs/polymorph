// Reads and writes the workspace as JSON. The bundled seed writes each date as
// an offset (`data.json.txt`: a day as whole days from today, a moment as whole
// minutes from today's midnight); the stored state writes it as an ISO string.
// The reader takes either, so one reader serves both.

package dev.polymorph.examples.cairn

import java.time.LocalDate
import java.time.LocalDateTime
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

/** Resolves a date written either way: an offset from `today`, or an ISO string. */
class Dates(val today: LocalDate) {
    fun day(value: JsonElement?): LocalDate? {
        val primitive = value as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        primitive.longOrNull?.let { return today.plusDays(it) }
        return primitive.contentOrNull?.let(LocalDate::parse)
    }

    fun moment(value: JsonElement?): LocalDateTime? {
        val primitive = value as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        primitive.longOrNull?.let { return today.atStartOfDay().plusMinutes(it) }
        return primitive.contentOrNull?.let(LocalDateTime::parse)
    }
}

object Codec {
    val json = Json { ignoreUnknownKeys = true }

    /* Reading ------------------------------------------------------------------ */

    private fun JsonObject.text(key: String): String = this[key]?.jsonPrimitive?.contentOrNull ?: ""

    private fun JsonObject.textOrNull(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull

    private fun JsonObject.list(key: String): List<JsonObject> =
        (this[key] as? JsonArray)?.map { it.jsonObject } ?: emptyList()

    private fun JsonObject.strings(key: String): List<String> =
        (this[key] as? JsonArray)?.mapNotNull { it.jsonPrimitive.contentOrNull } ?: emptyList()

    fun person(o: JsonObject) = Person(
        id = o.text("id"),
        name = o.text("name"),
        role = o.text("role"),
        team = o.text("team"),
        email = o.text("email"),
        place = o.text("place"),
        about = o.text("about"),
    )

    private fun component(o: JsonObject): Component =
        Component(o.text("id"), o.text("name"), o.list("children").map(::component))

    fun project(o: JsonObject, dates: Dates) = Project(
        id = o.text("id"),
        key = o.text("key"),
        name = o.text("name"),
        summary = o.text("summary"),
        leadId = o.text("leadId"),
        memberIds = o.strings("memberIds"),
        components = o.list("components").map(::component),
        startedOn = dates.day(o["startedOn"]) ?: dates.today,
    )

    fun cycle(o: JsonObject, dates: Dates) = Cycle(
        id = o.text("id"),
        number = o["number"]?.jsonPrimitive?.intOrNull ?: 0,
        name = o.text("name"),
        start = dates.day(o["start"]) ?: dates.today,
        end = dates.day(o["end"]) ?: dates.today,
    )

    private fun activity(o: JsonObject, dates: Dates): Activity? {
        val at = dates.moment(o["at"]) ?: return null
        val id = o.text("id")
        val actor = o.text("actorId")
        return when (o.text("kind")) {
            "created" -> Activity.Created(id, at, actor)
            "commented" -> Activity.Commented(id, at, actor)
            "changed" -> Field.of(o.text("field"))?.let { Activity.Changed(id, at, actor, it, o.text("from"), o.text("to")) }
            else -> null
        }
    }

    private fun comment(o: JsonObject, dates: Dates): Comment = Comment(
        id = o.text("id"),
        authorId = o.text("authorId"),
        at = dates.moment(o["at"]) ?: dates.today.atStartOfDay(),
        body = o["body"] ?: RichText.empty(),
        edited = o["edited"]?.jsonPrimitive?.booleanOrNull ?: false,
        replies = o.list("replies").map { comment(it, dates) },
    )

    fun issue(o: JsonObject, dates: Dates): Issue {
        val created = dates.moment(o["createdAt"]) ?: dates.today.atStartOfDay()
        return Issue(
            id = o.text("id"),
            projectId = o.text("projectId"),
            number = o["number"]?.jsonPrimitive?.intOrNull ?: 0,
            title = o.text("title"),
            description = o["description"] ?: RichText.empty(),
            status = Status.of(o.text("status")) ?: Status.Backlog,
            priority = Priority.of(o.text("priority")) ?: Priority.None,
            assigneeId = o.textOrNull("assigneeId"),
            reporterId = o.text("reporterId"),
            labels = o.strings("labels"),
            estimate = (o["estimate"] as? JsonPrimitive)?.intOrNull,
            due = dates.day(o["due"]),
            parentId = o.textOrNull("parentId"),
            cycleId = o.textOrNull("cycleId"),
            componentId = o.textOrNull("componentId"),
            createdAt = created,
            updatedAt = dates.moment(o["updatedAt"]) ?: created,
            completedAt = dates.moment(o["completedAt"]),
            activity = o.list("activity").mapNotNull { activity(it, dates) },
            comments = o.list("comments").map { comment(it, dates) },
            flaky = o["flaky"]?.jsonPrimitive?.booleanOrNull ?: false,
        )
    }

    fun filters(o: JsonObject?): Filters = if (o == null) {
        Filters()
    } else {
        Filters(
            query = o.text("query"),
            projectId = o.textOrNull("projectId"),
            status = o.textOrNull("status"),
            priority = o.textOrNull("priority")?.let(Priority::of),
            assigneeId = o.textOrNull("assigneeId"),
            label = o.textOrNull("label"),
            cycleId = o.textOrNull("cycleId"),
            due = DueFilter.of(o.textOrNull("due")),
        )
    }

    fun sort(o: JsonObject?): Sort = Sort(
        key = o?.textOrNull("key")?.let(SortKey::of) ?: SortKey.Updated,
        ascending = o?.textOrNull("direction") == "asc",
    )

    fun view(o: JsonObject) = View(o.text("id"), o.text("name"), filters(o["filters"]?.jsonObject), sort(o["sort"]?.jsonObject))

    fun notification(o: JsonObject, dates: Dates) = Notification(
        id = o.text("id"),
        personId = o.text("personId"),
        at = dates.moment(o["at"]) ?: dates.today.atStartOfDay(),
        kind = NotificationKind.of(o.text("kind")) ?: NotificationKind.Commented,
        issueId = o.text("issueId"),
        actorId = o.text("actorId"),
        summary = o.text("summary"),
        read = o["read"]?.jsonPrimitive?.booleanOrNull ?: false,
    )

    /** The bundled seed, its offsets resolved against `today`. */
    fun seed(text: String, today: LocalDate): Seed {
        val root = json.parseToJsonElement(text).jsonObject
        val dates = Dates(today)
        return Seed(
            today = today,
            people = root.list("people").map(::person),
            accountIds = root.strings("accountIds"),
            projects = root.list("projects").map { project(it, dates) },
            cycles = root.list("cycles").map { cycle(it, dates) },
            issues = root.list("issues").map { issue(it, dates) },
            views = root.list("views").map(::view),
            notifications = root.list("notifications").map { notification(it, dates) },
        )
    }

    /* Writing ------------------------------------------------------------------ */

    private fun day(value: LocalDate?): JsonElement = value?.let { JsonPrimitive(it.toString()) } ?: JsonNull

    private fun moment(value: LocalDateTime?): JsonElement = value?.let { JsonPrimitive(it.toString()) } ?: JsonNull

    private fun text(value: String?): JsonElement = value?.let(::JsonPrimitive) ?: JsonNull

    fun write(person: Person): JsonObject = buildJsonObject {
        put("id", person.id)
        put("name", person.name)
        put("role", person.role)
        put("team", person.team)
        put("email", person.email)
        put("place", person.place)
        put("about", person.about)
    }

    private fun write(activity: Activity): JsonObject = buildJsonObject {
        put("id", activity.id)
        put("at", moment(activity.at))
        put("actorId", activity.actorId)
        when (activity) {
            is Activity.Created -> put("kind", "created")
            is Activity.Commented -> put("kind", "commented")
            is Activity.Changed -> {
                put("kind", "changed")
                put("field", activity.field.key)
                put("from", activity.from)
                put("to", activity.to)
            }
        }
    }

    private fun write(comment: Comment): JsonObject = buildJsonObject {
        put("id", comment.id)
        put("authorId", comment.authorId)
        put("at", moment(comment.at))
        put("body", comment.body)
        put("edited", comment.edited)
        put("replies", JsonArray(comment.replies.map(::write)))
    }

    fun write(issue: Issue): JsonObject = buildJsonObject {
        put("id", issue.id)
        put("projectId", issue.projectId)
        put("number", issue.number)
        put("title", issue.title)
        put("description", issue.description)
        put("status", issue.status.key)
        put("priority", issue.priority.key)
        put("assigneeId", text(issue.assigneeId))
        put("reporterId", issue.reporterId)
        put("labels", buildJsonArray { issue.labels.forEach { add(JsonPrimitive(it)) } })
        put("estimate", issue.estimate?.let(::JsonPrimitive) ?: JsonNull)
        put("due", day(issue.due))
        put("parentId", text(issue.parentId))
        put("cycleId", text(issue.cycleId))
        put("componentId", text(issue.componentId))
        put("createdAt", moment(issue.createdAt))
        put("updatedAt", moment(issue.updatedAt))
        put("completedAt", moment(issue.completedAt))
        put("activity", JsonArray(issue.activity.map(::write)))
        put("comments", JsonArray(issue.comments.map(::write)))
        if (issue.flaky) put("flaky", true)
    }

    fun write(filters: Filters): JsonObject = buildJsonObject {
        put("query", filters.query)
        put("projectId", text(filters.projectId))
        put("status", text(filters.status))
        put("priority", text(filters.priority?.key))
        put("assigneeId", text(filters.assigneeId))
        put("label", text(filters.label))
        put("cycleId", text(filters.cycleId))
        put("due", text(filters.due?.key))
    }

    fun write(sort: Sort): JsonObject = buildJsonObject {
        put("key", sort.key.key)
        put("direction", if (sort.ascending) "asc" else "desc")
    }

    fun write(view: View): JsonObject = buildJsonObject {
        put("id", view.id)
        put("name", view.name)
        put("filters", write(view.filters))
        put("sort", write(view.sort))
    }

    fun write(notification: Notification): JsonObject = buildJsonObject {
        put("id", notification.id)
        put("personId", notification.personId)
        put("at", moment(notification.at))
        put("kind", notification.kind.key)
        put("issueId", notification.issueId)
        put("actorId", notification.actorId)
        put("summary", notification.summary)
        put("read", notification.read)
    }
}
