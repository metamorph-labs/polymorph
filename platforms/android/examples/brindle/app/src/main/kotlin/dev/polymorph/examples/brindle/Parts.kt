// What the app's screens share: the load state of a data screen, the
// conversions between the core's values and the members', the options fields
// offer, the page a missing record shows, and the one picture.

package dev.polymorph.examples.brindle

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
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMListPage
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
fun loadStatus(app: Brindle, key: String, empty: Boolean = false, fails: Boolean = false, failed: String = Words.Load.FAILED): PMLoadStatus {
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
 * Whether the launch holds data screens empty. The page archetypes (DetailPage, Dashboard,
 * MasterDetailPage) draw an empty status as ready, so a screen built on one shows its own empty
 * state, and reads this to show it under the hold.
 */
@Composable
fun heldEmpty(app: Brindle): Boolean {
    val state by app.loads.state.collectAsState()
    return state.hold == Hold.Empty
}

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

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

/** A role the data names by its web name (`ledger`, `terminal`), or a page's when it names none. */
fun iconOf(name: String): PMIconRole = PMIconRole.entries.firstOrNull { it.value == name } ?: PMIconRole.Document

/** A source as Citation and SourceList take it. */
fun Source.citation(): PMCitationSource = PMCitationSource(title = title, domain = origin, snippet = snippet, href = href)

/** A filter bar's words, with the count said in the screen's own words. */
fun filterWords(count: (shown: Int, total: Int) -> String): PMFilterBarMessages = PMFilterBarMessages(
    clear = Words.Filters.CLEAR,
    filters = Words.Filters.FILTERS,
    resultCount = { count(it.shown.toInt(), (it.total ?: it.shown).toInt()) },
)

object Options {
    fun spaces(state: WikiState): List<PMSelectOptionEntry> = state.spaces.map { option(it.id, it.name) }

    /** A space's live pages as the items a Tree or a TreeSelect takes. `without` cannot be picked. */
    fun tree(state: WikiState, spaceId: String, without: String? = null, describe: ((Page) -> String?)? = null): List<PMTreeItem> {
        fun items(nodes: List<TreeNode>): List<PMTreeItem> = nodes.map { node ->
            PMTreeItem(
                id = node.page.id,
                label = node.page.title,
                description = describe?.invoke(node.page),
                children = node.children.takeIf { it.isNotEmpty() }?.let(::items),
                disabled = if (node.disabled) true else null,
            )
        }
        return items(Logic.tree(state.pages, spaceId, without))
    }
}

/** The name of a person, or the words for someone no longer in the wiki. */
fun WikiState.nameOf(id: String?): String = person(id)?.name ?: Words.Shell.SOMEONE

/** What a screen shows when the record it names is not there, with the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = title,
        backLabel = Words.Page.BACK,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}

/** The app's one picture, the pages on the sign-in screen, bundled as `assets/art/pages.webp`. */
object Art {
    const val PAGES = "art:pages"

    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        if (url != PAGES) null else assets.open("art/pages.webp").use(BitmapFactory::decodeStream)?.asImageBitmap()
    }
}
