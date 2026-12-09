// What the app's screens share: the load state of a data screen, the
// conversions between the core's values and the members', dates as a person
// reads them, the options fields offer, and the page a missing record shows.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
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
fun loadStatus(app: Fernlight, key: String, empty: Boolean = false, failed: String = Words.Load.FAILED): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

/**
 * Whether the launch holds data screens empty. DetailPage and Dashboard draw an empty status as
 * ready, so a screen built on one shows its own empty state, and reads this to show it under the
 * hold.
 */
@Composable
fun heldEmpty(app: Fernlight): Boolean {
    val state by app.loads.state.collectAsState()
    return state.hold == Hold.Empty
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

/** A filter bar's words, with the count said in the screen's own words. */
fun filterWords(clear: String, filters: String, count: (shown: Int, total: Int) -> String): PMFilterBarMessages = PMFilterBarMessages(
    clear = clear,
    filters = filters,
    resultCount = { count(it.shown.toInt(), (it.total ?: it.shown).toInt()) },
)

/** The name of a person, or the words for someone no longer on the team. */
fun StudioState.nameOf(id: String?): String = person(id)?.name ?: Words.Shell.SOMEONE

/** Dates and times as a person reads them, in the phone's zone. */
object Dates {
    private val zone: ZoneId get() = ZoneId.systemDefault()
    private val day = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
    private val dayShort = DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH)
    private val time = DateTimeFormatter.ofPattern("HH:mm", Locale.ENGLISH)

    fun day(at: Instant): String = day.format(at.atZone(zone))

    fun day(date: LocalDate): String = day.format(date)

    /** "Fri 12 Dec at 07:30". */
    fun moment(at: Instant): String = "${dayShort.format(at.atZone(zone))} at ${time.format(at.atZone(zone))}"

    /** "3 hours ago", "yesterday", "12 Nov 2026". */
    fun ago(at: Instant, now: Instant): String {
        val gone = Duration.between(at, now)
        return when {
            gone.isNegative -> moment(at)
            gone.toMinutes() < 1 -> "just now"
            gone.toMinutes() < 60 -> if (gone.toMinutes() == 1L) "a minute ago" else "${gone.toMinutes()} minutes ago"
            gone.toHours() < 24 -> if (gone.toHours() == 1L) "an hour ago" else "${gone.toHours()} hours ago"
            gone.toDays() < 2 -> "yesterday"
            gone.toDays() < 7 -> "${gone.toDays()} days ago"
            else -> day(at)
        }
    }
}

/** What a screen shows when the record it names is not there, with the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = title,
        backLabel = Words.Shell.BACK,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}
