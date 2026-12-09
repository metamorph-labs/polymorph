// What the app's screens share: the load state of a data screen, the
// conversions between the core's values and the members', the options every
// field offers, and the badges an issue's status and priority are drawn with.

package dev.polymorph.examples.cairn

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.asImageBitmap
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMTreeItem
import java.time.LocalDate
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/**
 * A data screen's load state. The screen loads once a launch, a failure says so with a retry,
 * and `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(app: Cairn, key: String, empty: Boolean = false, fails: Boolean = false, failed: String = Words.Load.FAILED): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key, fails) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

fun PMCalendarDate.local(): LocalDate = LocalDate.of(year.toInt(), month.toInt(), day.toInt())

/** A stored document as the members read JSON. */
fun JsonElement.member(): PMJSONValue = when (this) {
    is JsonNull -> PMJSONValue.Null
    is JsonObject -> PMJSONValue.Object(map { (key, value) -> PMJSONMember(key, value.member()) })
    is JsonArray -> PMJSONValue.Array(map { it.member() })
    is JsonPrimitive -> when {
        isString -> PMJSONValue.Text(content)
        booleanOrNull != null -> PMJSONValue.Bool(booleanOrNull!!)
        else -> PMJSONValue.Number(doubleOrNull ?: 0.0)
    }
}

fun option(value: String, label: String, description: String? = null): PMSelectOptionEntry =
    PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label, description = description))

object Options {
    fun statuses(): List<PMSelectOptionEntry> = Status.entries.map { option(it.key, Words.status(it)) }

    fun priorities(): List<PMSelectOptionEntry> = Priority.entries.map { option(it.key, Words.priority(it)) }

    fun projects(seed: Seed): List<PMSelectOptionEntry> = seed.projects.map { option(it.id, it.name) }

    fun cycles(seed: Seed, today: LocalDate): List<PMSelectOptionEntry> = seed.cycles
        .filter { Logic.phase(it, today) != Logic.Phase.Past }
        .map {
            val phase = if (Logic.phase(it, today) == Logic.Phase.Current) Words.Cycles.CURRENT else Words.Cycles.NEXT
            option(it.id, it.name, "$phase · ${Words.span(it.start, it.end, today)}")
        }

    /** Every person, the project's members first when there is a project. */
    fun people(state: TrackerState, project: Project?): List<PMComboboxOption> {
        val members = project?.memberIds?.toSet() ?: emptySet()
        return state.people
            .sortedWith(compareBy({ it.id !in members }, { it.name }))
            .map { PMComboboxOption(value = it.id, label = if (it.id == state.accountId) Words.Team.named(it.name) else it.name, description = it.role) }
    }

    fun components(components: List<Component>): List<PMTreeItem> = components.map {
        PMTreeItem(id = it.id, label = it.name, children = it.children.takeIf { children -> children.isNotEmpty() }?.let(::components))
    }
}

/** The status and priority badges, as the web draws them. */
@Composable
fun StatusBadge(status: Status) {
    val (tone, variant) = when (status) {
        Status.Backlog -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
        Status.Todo -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
        Status.InProgress -> PMBadgeTone.Info to PMBadgeVariant.Soft
        Status.InReview -> PMBadgeTone.Warning to PMBadgeVariant.Soft
        Status.Done -> PMBadgeTone.Success to PMBadgeVariant.Soft
        Status.Cancelled -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
    }
    PMBadge(children = Words.status(status), tone = tone, variant = variant)
}

@Composable
fun PriorityBadge(priority: Priority) {
    val (tone, variant) = when (priority) {
        Priority.Urgent -> PMBadgeTone.Danger to PMBadgeVariant.Solid
        Priority.High -> PMBadgeTone.Warning to PMBadgeVariant.Soft
        Priority.Medium -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
        Priority.Low, Priority.None -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
    }
    PMBadge(children = Words.priority(priority), tone = tone, variant = variant)
}

/** The app's one picture, the cairn on the sign-in screen, bundled as `assets/art/cairn.webp`. */
object Art {
    const val CAIRN = "art:cairn"

    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        if (url != CAIRN) null else assets.open("art/cairn.webp").use(BitmapFactory::decodeStream)?.asImageBitmap()
    }
}
