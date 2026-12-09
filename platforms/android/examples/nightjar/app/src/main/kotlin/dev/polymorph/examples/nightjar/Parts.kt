// What the app's screens share: the load state of a data screen, the page an
// address that names nothing draws, the options the fields offer, the badges a
// health, a deploy, an incident and a rule are drawn with, the JSON the members
// read, and the one picture.

package dev.polymorph.examples.nightjar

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
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMLogLine
import dev.polymorph.ui.PMLogLineLevel
import dev.polymorph.ui.PMLogViewMessages
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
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
fun loadStatus(app: Nightjar, key: String, empty: Boolean = false, fails: Boolean = false, failed: String = Words.Common.FAILED): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key, fails) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

/** Whether every data screen is held empty, so a screen shows its own empty state. */
@Composable
fun heldEmpty(app: Nightjar): Boolean {
    val state by app.loads.state.collectAsState()
    return state.hold == Hold.Empty
}

/** A screen's records, or none while every data screen is held empty, so its counts agree with what it shows. */
@Composable
fun <T> List<T>.unlessHeldEmpty(app: Nightjar): List<T> = if (heldEmpty(app)) emptyList() else this

/** What an address that names nothing draws: the screen's own empty state, and the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = title,
        backLabel = back,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}

fun option(value: String, label: String, description: String? = null): PMSelectOptionEntry =
    PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label, description = description))

/** The format of the person's clock. */
fun Nightjar.format(): Format = Format(console.state.value.settings.clock)

fun healthLook(health: Health): Pair<PMBadgeTone, PMBadgeVariant> = when (health) {
    Health.Healthy -> PMBadgeTone.Success to PMBadgeVariant.Soft
    Health.Degraded -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    Health.Down -> PMBadgeTone.Danger to PMBadgeVariant.Solid
}

fun deployLook(status: DeployStatus): Pair<PMBadgeTone, PMBadgeVariant> = when (status) {
    DeployStatus.Running -> PMBadgeTone.Info to PMBadgeVariant.Soft
    DeployStatus.Paused -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    DeployStatus.Succeeded -> PMBadgeTone.Success to PMBadgeVariant.Soft
    DeployStatus.Failed -> PMBadgeTone.Danger to PMBadgeVariant.Soft
    DeployStatus.RolledBack -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
}

fun severityLook(severity: Severity): Pair<PMBadgeTone, PMBadgeVariant> = when (severity) {
    Severity.Sev1 -> PMBadgeTone.Danger to PMBadgeVariant.Solid
    Severity.Sev2 -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    Severity.Sev3 -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
}

fun incidentLook(status: IncidentStatus): Pair<PMBadgeTone, PMBadgeVariant> = when (status) {
    IncidentStatus.Investigating -> PMBadgeTone.Danger to PMBadgeVariant.Soft
    IncidentStatus.Identified -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    IncidentStatus.Monitoring -> PMBadgeTone.Info to PMBadgeVariant.Soft
    IncidentStatus.Resolved -> PMBadgeTone.Success to PMBadgeVariant.Soft
}

fun ruleLook(state: RuleState): Pair<PMBadgeTone, PMBadgeVariant> = when (state) {
    RuleState.Firing -> PMBadgeTone.Danger to PMBadgeVariant.Solid
    RuleState.Pending -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    RuleState.Ok -> PMBadgeTone.Success to PMBadgeVariant.Soft
    RuleState.Muted -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
    RuleState.Off -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
}

@Composable
fun Badge(text: String, look: Pair<PMBadgeTone, PMBadgeVariant>) {
    PMBadge(children = text, tone = look.first, variant = look.second)
}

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

fun LogLevel?.member(): PMLogLineLevel? = when (this) {
    LogLevel.Info -> PMLogLineLevel.Info
    LogLevel.Warning -> PMLogLineLevel.Warning
    LogLevel.Error -> PMLogLineLevel.Error
    null -> null
}

val logMessages = PMLogViewMessages(jumpToLatest = Words.Logs.JUMP, info = Words.Logs.INFO, warning = Words.Logs.WARNING, error = Words.Logs.ERROR)

/** A deploy's output as LogView's lines. */
fun outputLines(lines: List<OutputLine>): List<PMLogLine> =
    lines.map { PMLogLine(id = it.id, text = it.text, level = it.level.member(), time = Format.offset(it.offsetMs)) }

/** The app's one picture, the night sky on the sign-in screen, bundled as `assets/art/night.webp`. */
object Art {
    const val NIGHT = "art:night"

    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        if (url != NIGHT) null else assets.open("art/night.webp").use(BitmapFactory::decodeStream)?.asImageBitmap()
    }
}
