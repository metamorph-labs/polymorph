// What the app's own screens share: the load states, the options lists the members take, the icon
// and tone each kind and annotation wears, and the conversions between the core's days and the
// members' dates.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMFirstDayOfWeek
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMTimelineTone

/**
 * A data screen's load state. The screen waits once in a run, as long as Settings asks, a failure
 * says so with a retry, and `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(store: TidemarkStore, session: Session, key: String, empty: Boolean = false): PMLoadStatus {
    val state by store.loads.state.collectAsState()
    val load = LoadsStore.status(state, key, empty)
    LaunchedEffect(key, load) { store.loads.load(key, session.loadMillis) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(AppWords.LOAD_FAILED)
        Load.Empty -> PMLoadStatus.Empty
        Load.Ready -> PMLoadStatus.Ready
    }
}

/** Whether a screen is still on its first load, for a chart or a stat that draws its own. */
@Composable
fun stillLoading(store: TidemarkStore, key: String): Boolean {
    val state by store.loads.state.collectAsState()
    return LoadsStore.status(state, key) == Load.Loading
}

fun options(vararg pairs: Pair<String, String>): List<PMSelectOptionEntry> =
    pairs.map { (value, label) -> PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label)) }

fun options(pairs: List<Pair<String, String>>): List<PMSelectOptionEntry> = options(*pairs.toTypedArray())

/** The icon each kind of report wears in a list, a menu and search. */
fun kindIcon(kind: ReportKind): PMIconRole = when (kind) {
    ReportKind.Trend -> PMIconRole.Ledger
    ReportKind.Funnel -> PMIconRole.Filter
    ReportKind.Retention -> PMIconRole.Table
    ReportKind.Breakdown -> PMIconRole.ListBulleted
    ReportKind.Distribution -> PMIconRole.Sort
    ReportKind.Scatter -> PMIconRole.Location
    ReportKind.Profile -> PMIconRole.Model
}

@Composable
fun KindBadge(kind: ReportKind) {
    PMBadge(children = Words.kindLabel(kind), icon = kindIcon(kind))
}

fun annotationTone(kind: AnnotationKind): PMTimelineTone = when (kind) {
    AnnotationKind.Launch -> PMTimelineTone.Accent
    AnnotationKind.Incident -> PMTimelineTone.Danger
    AnnotationKind.Campaign -> PMTimelineTone.Info
    AnnotationKind.Note -> PMTimelineTone.Neutral
}

fun annotationBadgeTone(kind: AnnotationKind): PMBadgeTone = when (kind) {
    AnnotationKind.Launch -> PMBadgeTone.Accent
    AnnotationKind.Incident -> PMBadgeTone.Danger
    AnnotationKind.Campaign -> PMBadgeTone.Info
    AnnotationKind.Note -> PMBadgeTone.Neutral
}

fun annotationIcon(kind: AnnotationKind): PMIconRole = when (kind) {
    AnnotationKind.Launch -> PMIconRole.Delivery
    AnnotationKind.Incident -> PMIconRole.Warning
    AnnotationKind.Campaign -> PMIconRole.Send
    AnnotationKind.Note -> PMIconRole.Comment
}

/** A day of the core's (days since 1970) as a member's date. */
fun calendarDate(day: Int): PMCalendarDate {
    val (year, month, date) = Time.isoOfDay(day).split("-").map(String::toInt)
    return PMCalendarDate(year = year.toDouble(), month = month.toDouble(), day = date.toDouble())
}

/** A member's date as an ISO day, `2026-08-04`. */
fun PMCalendarDate.iso(): String = "%04d-%02d-%02d".format(year.toInt(), month.toInt(), day.toInt())

fun PMCalendarDate.day(): Int = Time.dayOfIso(iso()) ?: 0

fun WeekStart.firstDayOfWeek(): PMFirstDayOfWeek = PMFirstDayOfWeek.entries.first { it.value == day }

/** The person a report names, by id. */
fun personName(id: String): String = Catalog.person(id)?.name ?: id
