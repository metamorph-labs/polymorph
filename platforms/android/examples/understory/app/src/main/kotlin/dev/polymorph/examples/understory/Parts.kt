// What the app's screens share: the load state of a data screen, the conversions
// between the core's values and the members', the options fields offer, the page a
// missing record shows, and the one picture.

package dev.polymorph.examples.understory

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.asImageBitmap
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCitationSource
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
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
fun loadStatus(app: Understory, key: String, empty: Boolean = false, fails: Boolean = false, failed: String = Words.Load.FAILED): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key, fails) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

/**
 * Whether the launch holds data screens empty. DetailPage draws an empty status as ready, so a
 * screen built on one shows its own empty state, and reads this to show it under the hold.
 */
@Composable
fun heldEmpty(app: Understory): Boolean {
    val state by app.loads.state.collectAsState()
    return state.hold == Hold.Empty
}

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

/** A tool's input as the members read JSON. */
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

/** A role the data names by its web name (`ledger`, `terminal`), or a document's when it names none. */
fun iconOf(name: String): PMIconRole = PMIconRole.entries.firstOrNull { it.value == name } ?: PMIconRole.Document

fun ArtifactKind.icon(): PMIconRole = when (this) {
    ArtifactKind.Document -> PMIconRole.Document
    ArtifactKind.Code -> PMIconRole.CodeBlock
    ArtifactKind.Table -> PMIconRole.Table
    // The roles have no chart; a ledger is the nearest meaning, figures in columns.
    ArtifactKind.Chart -> PMIconRole.Ledger
    ArtifactKind.Screen -> PMIconRole.Artifact
}

val ArtifactKind.label: String get() = Words.Artifact.KINDS.getValue(this)

val SourceKind.label: String get() = Words.Library.KINDS.getValue(this)

/** A source as Citation and SourceList take it. The address is the app's own, which the router follows. */
fun Source.citation(paragraph: Int? = null): PMCitationSource = PMCitationSource(
    title = title,
    href = Links.source(id, paragraph),
    domain = origin,
    snippet = paragraph?.let { paragraphs.getOrNull(it)?.let { text -> TextKit.clip(text, 160) } },
)

/** The addresses the app writes in Markdown's citations and follows when one is pressed. */
object Links {
    private const val SOURCE = "understory://source/"

    fun source(id: String, paragraph: Int?) = "$SOURCE$id" + (paragraph?.let { "#$it" } ?: "")

    /** The source and paragraph an address names, or null when it is not one of the app's. */
    fun parse(href: String): Pair<String, Int?>? {
        if (!href.startsWith(SOURCE)) return null
        val rest = href.removePrefix(SOURCE)
        return rest.substringBefore('#') to rest.substringAfter('#', "").toIntOrNull()
    }
}

/** A row of controls that wraps when the type is large. */
@Composable
fun Controls(content: @Composable () -> Unit) = PMInline(gap = PMSpaceStep.S2, wrap = true) { content() }

/** What a screen shows when the record it names is not there, with the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = title,
        backLabel = Words.Load.BACK,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}

/** The app's one picture, the forest floor on the sign-in screen, bundled as `assets/art/understory.webp`. */
object Art {
    const val FOREST = "art:understory"

    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        if (url != FOREST) null else assets.open("art/understory.webp").use(BitmapFactory::decodeStream)?.asImageBitmap()
    }
}
