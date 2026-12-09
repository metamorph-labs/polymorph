// The workspace's JSON, read and written. The bundled seed
// (`understory/data.json.txt`, written by `seed.mjs`) gives each instant as whole
// minutes before the moment the app opens (`atAgo`); the stored state gives
// instants as ISO text (`at`), so a relaunch keeps every instant where the person
// left it. One reader takes both.

package dev.polymorph.examples.understory

import java.time.Instant
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

object Codec {
    val json = Json { ignoreUnknownKeys = true }

    /* Reading -------------------------------------------------------------------- */

    private fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.contentOrNull
    private fun JsonObject.need(key: String): String = text(key) ?: ""
    private fun JsonObject.objects(key: String): List<JsonObject> = (this[key] as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()
    private fun JsonObject.strings(key: String): List<String> = (this[key] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.contentOrNull } ?: emptyList()
    private fun JsonObject.flag(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull
    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull
    private fun JsonObject.obj(key: String): JsonObject? = this[key] as? JsonObject

    /** Instants: `keyAgo` in minutes before `now`, or `key` as ISO text. */
    private class Clock(val now: Instant) {
        fun instant(o: JsonObject, key: String): Instant? {
            (o["${key}Ago"] as? JsonPrimitive)?.longOrNull?.let { return now.minusSeconds(it * 60) }
            return o.text(key)?.let { runCatching { Instant.parse(it) }.getOrNull() }
        }

        fun need(o: JsonObject, key: String): Instant = instant(o, key) ?: now
    }

    private fun cite(o: JsonObject) = Cite(o.need("sourceId"), o.int("paragraph") ?: 0)

    private fun meta(o: JsonObject?) = ArtifactMeta(o?.text("language"), o?.text("form"), o?.text("unit"))

    private fun project(o: JsonObject, clock: Clock) = Project(o.need("id"), o.need("name"), o.need("summary"), o.text("icon") ?: "folder", clock.need(o, "createdAt"))

    private fun source(o: JsonObject, clock: Clock) = Source(
        id = o.need("id"),
        projectId = o.need("projectId"),
        title = o.need("title"),
        kind = SourceKind.of(o.text("kind")),
        author = o.need("author"),
        published = o.need("published"),
        origin = o.need("origin"),
        addedAt = clock.need(o, "addedAt"),
        paragraphs = o.strings("paragraphs"),
        fails = o.flag("fails") ?: false,
    )

    private fun version(o: JsonObject, clock: Clock) = Version(
        number = o.int("number") ?: 1,
        at = clock.need(o, "at"),
        by = o.text("by") ?: "assistant",
        note = o.need("note"),
        text = o.need("text"),
        meta = meta(o.obj("meta")),
        streaming = o.flag("streaming") ?: false,
        partial = o.flag("partial") ?: false,
    )

    private fun artifact(o: JsonObject, clock: Clock) = Artifact(
        id = o.need("id"),
        projectId = o.need("projectId"),
        conversationId = o.need("conversationId"),
        title = o.need("title"),
        kind = ArtifactKind.of(o.text("kind")),
        versions = o.objects("versions").map { version(it, clock) },
    )

    private fun attachment(o: JsonObject) = Attachment(o.need("id"), o.need("name"), (o["size"] as? JsonPrimitive)?.longOrNull ?: 0, o.text("sourceId"))

    private fun part(o: JsonObject): Part? = when (o.text("type")) {
        "reasoning" -> Part.Reasoning(o.need("text"), o.int("seconds"))
        "plan" -> Part.Plan(o.objects("steps").map { PlanStep(it.need("id"), it.need("title"), StepStatus.of(it.text("status")), it.text("description")) })
        "tool" -> Part.Tool(
            id = o.need("id"),
            name = o.need("name"),
            summary = o.need("summary"),
            icon = o.text("icon") ?: "tool",
            status = ToolStatus.of(o.text("status")),
            input = o["input"],
            output = o.text("output"),
            duration = o.text("duration"),
            message = o.text("message"),
        )
        "text" -> Part.Text(o.need("text"))
        "artifact" -> Part.ArtifactRef(o.need("artifactId"), o.int("version") ?: 1)
        "approval" -> Part.Approval(
            id = o.need("id"),
            title = o.need("title"),
            description = o.need("description"),
            detail = o.need("detail"),
            tone = o.text("tone") ?: "neutral",
            approveLabel = o.need("approveLabel"),
            denyLabel = o.need("denyLabel"),
            decision = Decision.of(o.text("decision")),
        )
        else -> null
    }

    private fun about(o: JsonObject?): PromptContext? = o?.let {
        PromptContext(it.text("artifactId"), it.flag("change"), (it["mentioned"] as? JsonArray)?.let { _ -> it.strings("mentioned") })
    }

    private fun message(o: JsonObject, clock: Clock) = Message(
        id = o.need("id"),
        parentId = o.text("parentId"),
        role = o.text("role") ?: "user",
        at = clock.need(o, "at"),
        text = o.need("text"),
        attachments = o.objects("attachments").map(::attachment),
        parts = o.objects("parts").mapNotNull(::part),
        cites = o.objects("cites").map(::cite),
        status = MessageStatus.of(o.text("status")),
        feedback = o.text("feedback"),
        about = about(o.obj("about")),
    )

    private fun conversation(o: JsonObject, clock: Clock) = Conversation(
        id = o.need("id"),
        projectId = o.need("projectId"),
        title = o.need("title"),
        createdAt = clock.need(o, "createdAt"),
        updatedAt = clock.need(o, "updatedAt"),
        pinned = o.flag("pinned") ?: false,
        archivedAt = clock.instant(o, "archivedAt"),
        messages = o.objects("messages").map { message(it, clock) },
        leafId = o.text("leafId"),
    )

    private fun preferences(o: JsonObject?) = Preferences(
        tone = Tone.of(o?.text("tone")),
        length = Length.of(o?.text("length")),
        showReasoning = o?.flag("showReasoning") ?: true,
        instructions = o?.text("instructions") ?: "",
        density = Density.of(o?.text("density")),
    )

    private fun account(o: JsonObject) = Account(o.need("personId"), preferences(o.obj("preferences")))

    private fun rows(o: JsonObject, key: String): List<List<String>> =
        (o[key] as? JsonArray)?.map { row -> (row as? JsonArray)?.map { (it as? JsonPrimitive)?.content ?: "" } ?: emptyList() } ?: emptyList()

    private fun playbook(o: JsonObject): Playbook {
        val summary = o.obj("summary") ?: JsonObject(emptyMap())
        val brief = o.obj("brief") ?: JsonObject(emptyMap())
        val table = o.obj("table") ?: JsonObject(emptyMap())
        val chart = o.obj("chart") ?: JsonObject(emptyMap())
        val code = o.obj("code") ?: JsonObject(emptyMap())
        val screen = o.obj("screen") ?: JsonObject(emptyMap())
        val send = o.obj("send") ?: JsonObject(emptyMap())
        return Playbook(
            projectId = o.need("projectId"),
            prompts = o.strings("prompts"),
            summary = SummaryPlay(
                summary.need("lead"),
                summary.objects("points").map { Point(it.need("label"), it.need("text"), cite(it.obj("cite") ?: JsonObject(emptyMap()))) },
                summary.need("close"),
            ),
            brief = BriefPlay(brief.need("title"), brief.need("markdown"), brief.objects("cites").map(::cite), brief.need("reply"), brief.strings("questions")),
            table = TablePlay(table.need("title"), table.strings("columns"), rows(table, "rows"), table.objects("cites").map(::cite), table.need("reply")),
            chart = ChartPlay(
                title = chart.need("title"),
                form = chart.text("form") ?: "bar",
                unit = chart.need("unit"),
                columns = chart.strings("columns"),
                rows = rows(chart, "rows"),
                query = chart.need("query"),
                table = chart.need("table"),
                cites = chart.objects("cites").map(::cite),
                reply = chart.need("reply"),
            ),
            code = CodePlay(code.need("title"), code.need("language"), code.need("text"), code.need("test"), code.need("reply")),
            screen = ScreenPlay(screen.need("title"), screen.need("spec"), screen.need("reply")),
            send = SendPlay(send.need("to"), send.need("subject"), send.need("body")),
        )
    }

    private fun workspace(o: JsonObject, clock: Clock) = Workspace(
        projects = o.objects("projects").map { project(it, clock) },
        sources = o.objects("sources").map { source(it, clock) },
        artifacts = o.objects("artifacts").map { artifact(it, clock) },
        conversations = o.objects("conversations").map { conversation(it, clock) },
    )

    /** The bundled seed, its instants resolved against `now`. */
    fun seed(text: String, now: Instant): Seed {
        val o = json.parseToJsonElement(text) as JsonObject
        val clock = Clock(now)
        return Seed(
            workspace = workspace(o, clock),
            people = o.objects("people").map { Person(it.need("id"), it.need("name"), it.need("role")) },
            accounts = o.objects("accounts").map(::account),
            playbooks = o.objects("playbooks").map(::playbook),
        )
    }

    /** What the state file keeps. */
    data class Stored(val me: String?, val look: Look, val accounts: List<Account>, val workspace: Workspace)

    /** The stored state, or null when the text is not one. */
    fun stored(text: String, now: Instant): Stored? = runCatching {
        val o = json.parseToJsonElement(text) as JsonObject
        val clock = Clock(now)
        val look = o.obj("look")
        Stored(
            me = o.text("me"),
            look = Look(
                pairing = look?.text("pairing") ?: Look().pairing,
                mode = ModeChoice.entries.firstOrNull { it.name == look?.text("mode") } ?: ModeChoice.System,
            ),
            accounts = o.objects("accounts").map(::account),
            workspace = workspace(o.obj("workspace") ?: return null, clock),
        )
    }.getOrNull()

    /* Writing -------------------------------------------------------------------- */

    private fun JsonObjectBuilder.putText(key: String, value: String?) {
        if (value != null) put(key, value)
    }

    private fun cite(cite: Cite) = buildJsonObject {
        put("sourceId", cite.sourceId)
        put("paragraph", cite.paragraph)
    }

    private fun meta(meta: ArtifactMeta) = buildJsonObject {
        putText("language", meta.language)
        putText("form", meta.form)
        putText("unit", meta.unit)
    }

    private fun part(part: Part): JsonObject = when (part) {
        is Part.Reasoning -> buildJsonObject {
            put("type", "reasoning")
            put("text", part.text)
            if (part.seconds != null) put("seconds", part.seconds)
        }
        is Part.Plan -> buildJsonObject {
            put("type", "plan")
            put(
                "steps",
                buildJsonArray {
                    part.steps.forEach { step ->
                        add(
                            buildJsonObject {
                                put("id", step.id)
                                put("title", step.title)
                                put("status", step.status.value)
                                putText("description", step.description)
                            },
                        )
                    }
                },
            )
        }
        is Part.Tool -> buildJsonObject {
            put("type", "tool")
            put("id", part.id)
            put("name", part.name)
            put("summary", part.summary)
            put("icon", part.icon)
            put("status", part.status.value)
            part.input?.let { put("input", it) }
            putText("output", part.output)
            putText("duration", part.duration)
            putText("message", part.message)
        }
        is Part.Text -> buildJsonObject {
            put("type", "text")
            put("text", part.text)
        }
        is Part.ArtifactRef -> buildJsonObject {
            put("type", "artifact")
            put("artifactId", part.artifactId)
            put("version", part.version)
        }
        is Part.Approval -> buildJsonObject {
            put("type", "approval")
            put("id", part.id)
            put("title", part.title)
            put("description", part.description)
            put("detail", part.detail)
            put("tone", part.tone)
            put("approveLabel", part.approveLabel)
            put("denyLabel", part.denyLabel)
            putText("decision", part.decision?.value)
        }
    }

    private fun message(message: Message) = buildJsonObject {
        put("id", message.id)
        putText("parentId", message.parentId)
        put("role", message.role)
        put("at", message.at.toString())
        put("text", message.text)
        put(
            "attachments",
            buildJsonArray {
                message.attachments.forEach {
                    add(
                        buildJsonObject {
                            put("id", it.id)
                            put("name", it.name)
                            put("size", it.size)
                            putText("sourceId", it.sourceId)
                        },
                    )
                }
            },
        )
        put("parts", JsonArray(message.parts.map(::part)))
        put("cites", JsonArray(message.cites.map(::cite)))
        put("status", message.status.value)
        putText("feedback", message.feedback)
        message.about?.let { about ->
            put(
                "about",
                buildJsonObject {
                    putText("artifactId", about.artifactId)
                    about.change?.let { put("change", it) }
                    about.mentioned?.let { list -> put("mentioned", JsonArray(list.map(::JsonPrimitive))) }
                },
            )
        }
    }

    private fun workspace(workspace: Workspace): JsonObject = buildJsonObject {
        put(
            "projects",
            JsonArray(
                workspace.projects.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("name", it.name)
                        put("summary", it.summary)
                        put("icon", it.icon)
                        put("createdAt", it.createdAt.toString())
                    }
                },
            ),
        )
        put(
            "sources",
            JsonArray(
                workspace.sources.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("projectId", it.projectId)
                        put("title", it.title)
                        put("kind", it.kind.value)
                        put("author", it.author)
                        put("published", it.published)
                        put("origin", it.origin)
                        put("addedAt", it.addedAt.toString())
                        put("paragraphs", JsonArray(it.paragraphs.map(::JsonPrimitive)))
                        if (it.fails) put("fails", true)
                    }
                },
            ),
        )
        put(
            "artifacts",
            JsonArray(
                workspace.artifacts.map { artifact ->
                    buildJsonObject {
                        put("id", artifact.id)
                        put("projectId", artifact.projectId)
                        put("conversationId", artifact.conversationId)
                        put("title", artifact.title)
                        put("kind", artifact.kind.value)
                        put(
                            "versions",
                            JsonArray(
                                artifact.versions.map {
                                    buildJsonObject {
                                        put("number", it.number)
                                        put("at", it.at.toString())
                                        put("by", it.by)
                                        put("note", it.note)
                                        put("text", it.text)
                                        put("meta", meta(it.meta))
                                        if (it.streaming) put("streaming", true)
                                        if (it.partial) put("partial", true)
                                    }
                                },
                            ),
                        )
                    }
                },
            ),
        )
        put(
            "conversations",
            JsonArray(
                workspace.conversations.map {
                    buildJsonObject {
                        put("id", it.id)
                        put("projectId", it.projectId)
                        put("title", it.title)
                        put("createdAt", it.createdAt.toString())
                        put("updatedAt", it.updatedAt.toString())
                        put("pinned", it.pinned)
                        it.archivedAt?.let { at -> put("archivedAt", at.toString()) }
                        put("messages", JsonArray(it.messages.map(::message)))
                        putText("leafId", it.leafId)
                    }
                },
            ),
        )
    }

    private fun account(account: Account) = buildJsonObject {
        put("personId", account.personId)
        put(
            "preferences",
            buildJsonObject {
                val prefs = account.preferences
                put("tone", prefs.tone.value)
                put("length", prefs.length.value)
                put("showReasoning", prefs.showReasoning)
                put("instructions", prefs.instructions)
                put("density", prefs.density.value)
            },
        )
    }

    fun write(stored: Stored): String = json.encodeToString(
        JsonElement.serializer(),
        buildJsonObject {
            putText("me", stored.me)
            put(
                "look",
                buildJsonObject {
                    put("pairing", stored.look.pairing)
                    put("mode", stored.look.mode.name)
                },
            )
            put("accounts", JsonArray(stored.accounts.map(::account)))
            put("workspace", workspace(stored.workspace))
        },
    )
}
