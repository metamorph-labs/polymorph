// The stored state's JSON. The workspace is written with ISO dates, so a
// relaunch on a later day keeps every date where the person left it. Undo is not
// stored: it belongs to the launch it was made in.

package dev.polymorph.examples.cairn

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

object Persist {
    /** The stored format. A file of another version is ignored and the app starts from the seed. */
    const val VERSION = 1

    private fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull

    private fun JsonObject.flag(key: String, fallback: Boolean): Boolean = (this[key] as? JsonPrimitive)?.booleanOrNull ?: fallback

    private fun JsonObject.objects(key: String): List<JsonObject> = (this[key] as? JsonArray)?.map { it.jsonObject } ?: emptyList()

    private fun prefs(o: JsonObject?): Prefs {
        if (o == null) return Prefs()
        val defaults = Prefs()
        return Prefs(
            pairing = o.text("pairing") ?: defaults.pairing,
            mode = ModeChoice.entries.firstOrNull { it.name == o.text("mode") } ?: defaults.mode,
            density = Density.entries.firstOrNull { it.name == o.text("density") },
            perPage = (o["perPage"] as? JsonPrimitive)?.intOrNull?.takeIf { it in Prefs.PER_PAGE } ?: defaults.perPage,
            startPage = StartPage.entries.firstOrNull { it.name == o.text("startPage") } ?: defaults.startPage,
            notifyAssigned = o.flag("notifyAssigned", defaults.notifyAssigned),
            notifyMentions = o.flag("notifyMentions", defaults.notifyMentions),
            notifyStatus = o.flag("notifyStatus", defaults.notifyStatus),
        )
    }

    private fun write(prefs: Prefs) = buildJsonObject {
        put("pairing", prefs.pairing)
        put("mode", prefs.mode.name)
        put("density", prefs.density?.name)
        put("perPage", prefs.perPage)
        put("startPage", prefs.startPage.name)
        put("notifyAssigned", prefs.notifyAssigned)
        put("notifyMentions", prefs.notifyMentions)
        put("notifyStatus", prefs.notifyStatus)
    }

    private fun draft(o: JsonObject?, dates: Dates): Draft? = o?.let {
        Draft(
            projectId = it.text("projectId"),
            title = it.text("title") ?: "",
            description = it.text("description") ?: "",
            status = it.text("status")?.let(Status::of) ?: Status.Todo,
            priority = it.text("priority")?.let(Priority::of) ?: Priority.Medium,
            assigneeId = it.text("assigneeId"),
            labels = (it["labels"] as? JsonArray)?.mapNotNull { label -> label.jsonPrimitive.contentOrNull } ?: emptyList(),
            estimate = (it["estimate"] as? JsonPrimitive)?.intOrNull,
            due = dates.day(it["due"]),
            cycleId = it.text("cycleId"),
            componentId = it.text("componentId"),
            parentId = it.text("parentId"),
            template = Logic.Template.entries.firstOrNull { template -> template.name == it.text("template") } ?: Logic.Template.Blank,
        )
    }

    private fun write(draft: Draft) = buildJsonObject {
        put("projectId", draft.projectId)
        put("title", draft.title)
        put("description", draft.description)
        put("status", draft.status.key)
        put("priority", draft.priority.key)
        put("assigneeId", draft.assigneeId)
        put("labels", JsonArray(draft.labels.map(::JsonPrimitive)))
        put("estimate", draft.estimate)
        put("due", draft.due?.toString())
        put("cycleId", draft.cycleId)
        put("componentId", draft.componentId)
        put("parentId", draft.parentId)
        put("template", draft.template.name)
    }

    fun write(state: TrackerState): String = buildJsonObject {
        put("version", VERSION)
        put("accountId", state.accountId)
        put("people", JsonArray(state.people.map(Codec::write)))
        put("issues", JsonArray(state.issues.map(Codec::write)))
        put("views", JsonArray(state.views.map(Codec::write)))
        put("notifications", JsonArray(state.notifications.map(Codec::write)))
        put("filters", Codec.write(state.list.filters))
        put("sort", Codec.write(state.list.sort))
        put("viewId", state.list.viewId)
        put("prefs", write(state.prefs))
        put("commentDrafts", JsonObject(state.commentDrafts.mapValues { JsonPrimitive(it.value) }))
        state.draft?.let { put("draft", write(it)) }
    }.toString()

    /** The stored state, or null when the text is not a stored state this version reads. */
    fun read(text: String, seed: Seed): TrackerState? = runCatching {
        val root = Codec.json.parseToJsonElement(text).jsonObject
        if ((root["version"] as? JsonPrimitive)?.intOrNull != VERSION) return null
        val dates = Dates(seed.today)
        TrackerState(
            accountId = root.text("accountId"),
            people = root.objects("people").map(Codec::person),
            issues = root.objects("issues").map { Codec.issue(it, dates) },
            views = root.objects("views").map(Codec::view),
            notifications = root.objects("notifications").map { Codec.notification(it, dates) },
            list = ListState(
                filters = Codec.filters(root["filters"] as? JsonObject),
                sort = Codec.sort(root["sort"] as? JsonObject),
                viewId = root.text("viewId"),
            ),
            prefs = prefs(root["prefs"] as? JsonObject),
            commentDrafts = (root["commentDrafts"] as? JsonObject)?.mapValues { it.value.jsonPrimitive.contentOrNull ?: "" } ?: emptyMap(),
            draft = draft(root["draft"] as? JsonObject, dates),
        )
    }.getOrNull()
}
