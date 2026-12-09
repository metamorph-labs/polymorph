// What the app's own screens share (`parts/badges.tsx`, `parts/dealMenu.ts`, `parts/dates.ts`):
// the load states, the options lists the members take, the badge each stage and category wears,
// a deal's menu, the refresh a page runs, and the conversions between the core's days and the
// members' dates.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMenuLeafEntry
import dev.polymorph.ui.PMMenuSubmenuEntry
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMTimelineTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * A data screen's load state. The screen waits once in a run, as long as Settings asks, a failure
 * says so with a retry, and `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(store: PlumblineStore, state: AppState, key: String, empty: Boolean = false): PMLoadStatus {
    val loads by store.loads.state.collectAsState()
    val load = LoadsStore.status(loads, key, empty)
    LaunchedEffect(key, load) { store.loads.load(key, state.settings.load.millis) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(Words.Load.FAILED)
        Load.Empty -> PMLoadStatus.Empty
        Load.Ready -> PMLoadStatus.Ready
    }
}

/** Whether a screen is held empty, so a screen that draws its own empty state can follow the hold. */
@Composable
fun heldEmpty(store: PlumblineStore): Boolean {
    val loads by store.loads.state.collectAsState()
    return loads.hold == Hold.Empty
}

/** A page's refresh: busy for a moment while the page keeps what it shows (`useRefresh`). */
class Refresh(val refreshing: Boolean, val refresh: () -> Unit)

@Composable
fun rememberRefresh(state: AppState): Refresh {
    val scope = rememberCoroutineScope()
    var refreshing by remember { mutableStateOf(false) }
    return Refresh(refreshing) {
        scope.launch {
            refreshing = true
            delay(maxOf(state.settings.load.millis, 400))
            refreshing = false
        }
    }
}

fun options(pairs: List<Pair<String, String>>): List<PMSelectOptionEntry> =
    pairs.map { (value, label) -> PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label)) }

fun stageTone(stage: Stage): PMBadgeTone = when (stage) {
    Stage.Lead -> PMBadgeTone.Neutral
    Stage.Qualified -> PMBadgeTone.Info
    Stage.Proposal -> PMBadgeTone.Accent
    Stage.Negotiation -> PMBadgeTone.Warning
    Stage.Won -> PMBadgeTone.Success
    Stage.Lost -> PMBadgeTone.Danger
}

@Composable
fun StageBadge(stage: Stage) {
    PMBadge(children = Words.stage(stage), tone = stageTone(stage))
}

@Composable
fun ForecastBadge(forecast: Forecast) {
    val tone = when (forecast) {
        Forecast.Commit -> PMBadgeTone.Success
        Forecast.Best -> PMBadgeTone.Info
        Forecast.Pipeline -> PMBadgeTone.Neutral
    }
    PMBadge(children = Words.forecast(forecast), tone = tone, variant = PMBadgeVariant.Outline)
}

/** The mark each kind of activity takes on a timeline. */
fun kindIcon(kind: ActivityKind): PMIconRole = when (kind) {
    ActivityKind.Call -> PMIconRole.Device
    ActivityKind.Email -> PMIconRole.Mail
    ActivityKind.Meeting -> PMIconRole.Team
    ActivityKind.Note -> PMIconRole.Comment
}

fun stageTimelineTone(stage: Stage): PMTimelineTone = when (stage) {
    Stage.Won -> PMTimelineTone.Success
    Stage.Lost -> PMTimelineTone.Danger
    else -> PMTimelineTone.Accent
}

/**
 * What a deal's menu offers, the same on a board card, a list row and the deal's own page. An open
 * deal moves, wins or loses; a closed one reopens. A page that draws win, lose and reopen as
 * buttons passes `brief` and keeps them out of its menu; an open deal's move stays in it.
 */
fun dealEntries(store: PlumblineStore, deal: Deal, open: (() -> Unit)? = null, brief: Boolean = false): List<PMMenuEntry> {
    val lead = if (open == null) emptyList() else listOf(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Pipeline.OPEN, icon = PMIconRole.Forward, onSelect = open)))
    val edit = PMMenuEntry.Item(PMMenuItemEntry(label = Words.Pipeline.EDIT, icon = PMIconRole.Edit) { store.openOverlay(Overlay.Form(deal.id)) })
    val remove = listOf(
        PMMenuEntry.Separator,
        PMMenuEntry.Item(
            PMMenuItemEntry(label = Words.Pipeline.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) {
                store.openOverlay(Overlay.Remove(setOf(deal.id)))
            },
        ),
    )
    if (!deal.isOpen) {
        if (brief) return lead + edit + remove
        val reopen = PMMenuEntry.Item(PMMenuItemEntry(label = Words.Deal.REOPEN, icon = PMIconRole.Undo) { moveDeals(store, setOf(deal.id), Stage.Negotiation) })
        return lead + edit + reopen + remove
    }
    // The stage steps on a deal's page move a deal back only, so its menu keeps the move.
    val move = PMMenuEntry.Submenu(
        PMMenuSubmenuEntry(
            label = Words.Pipeline.MOVE,
            icon = PMIconRole.Next,
            items = Stage.OPEN.filter { it != deal.stage }.map { stage ->
                PMMenuLeafEntry.Item(PMMenuItemEntry(label = Words.stage(stage)) { moveDeals(store, setOf(deal.id), stage) })
            },
        ),
    )
    if (brief) return lead + edit + move + remove
    return lead + edit + move + listOf(
        PMMenuEntry.Separator,
        PMMenuEntry.Item(PMMenuItemEntry(label = Words.Pipeline.WIN, icon = PMIconRole.Confirm) { store.openOverlay(Overlay.Win(deal.id)) }),
        PMMenuEntry.Item(PMMenuItemEntry(label = Words.Pipeline.LOSE, icon = PMIconRole.Close) { store.openOverlay(Overlay.Lose(deal.id)) }),
    ) + remove
}

/** Moves deals to a stage and says so, with Undo. A closed deal moved back is reopened. */
fun moveDeals(store: PlumblineStore, ids: Set<String>, stage: Stage) {
    val state = store.state.value ?: return
    val moved = state.deals.filter { it.id in ids }
    val first = moved.firstOrNull() ?: return
    val said = when {
        moved.size == 1 && !first.isOpen -> Words.Deal.Said.reopened(first.name)
        moved.size == 1 -> Words.Deal.Said.moved(first.name, Words.stage(stage))
        else -> Words.Deal.Said.movedMany(moved.size, Words.stage(stage))
    }
    store.change(Action.Move(ids, stage, store.today()), said)
}

/** Changes a deal's forecast category and says so, with Undo. */
fun setForecast(store: PlumblineStore, deal: Deal, forecast: Forecast) {
    if (deal.forecast == forecast) return
    store.change(Action.SetForecast(deal.id, forecast), Words.Deal.Said.forecast(deal.name, Words.forecast(forecast)))
}

/** A day of the core's (days since 1970) as a member's date. */
fun calendarDate(day: Int): PMCalendarDate {
    val date = Days.date(day)
    return PMCalendarDate(year = date.year.toDouble(), month = date.monthValue.toDouble(), day = date.dayOfMonth.toDouble())
}

/** A member's date as a day of the core's. */
fun PMCalendarDate.day(): Int = Days.of(java.time.LocalDate.of(year.toInt(), month.toInt(), day.toInt()))

/** The name a person goes by in a row, or the id when the person is gone. */
fun AppState.name(personId: String): String = person(personId)?.name ?: personId
