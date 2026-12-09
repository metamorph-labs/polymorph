// Logs: the live tail of the environment shown, a list of streams and the log
// of the one chosen. Ten minutes of lines are read on the first open and each
// second adds what was written since. Written by hand, because the log view and
// its pause take state the spec format has no form for.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBespoke
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLogLine
import dev.polymorph.ui.PMLogView
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuCheckboxEntry
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

private const val ALL = "all"

/** The share of the window's height the log takes on a phone, where the detail pane scrolls. */
private const val TAIL_SHARE = 0.5f

/**
 * The log in a box of its own height. On a phone MasterDetailPage's detail pane scrolls, so a
 * LogView in it has no height of its own, grows with its lines and starts at the oldest of
 * them: a tail of 1,500 lines would open ten minutes back. The box gives the log a height, so
 * it fills it, starts at the newest line and follows the tail, as the web's does.
 */
@Composable
private fun Tail(content: @Composable () -> Unit) {
    PMBespoke(reason = "LogView needs a height of its own inside MasterDetailPage's scrolling detail pane on a phone, or it opens at the oldest line") {
        val window = LocalWindowInfo.current.containerSize.height
        val height = with(LocalDensity.current) { (window * TAIL_SHARE).toDp() }
        Box(Modifier.fillMaxWidth().height(height)) { content() }
    }
}

/** A stream's error count as a badge, or nothing when it has none. */
private fun errors(count: Int): (@Composable () -> Unit)? =
    if (count == 0) null else { { PMBadge(children = Words.Logs.errors(count), tone = PMBadgeTone.Danger, variant = PMBadgeVariant.Soft) } }

@Composable
fun LogsRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val tail by app.tail.collectAsState()
    val stream by app.logStream.collectAsState()
    val filter by app.logFilter.collectAsState()
    var paused by rememberSaveable { mutableStateOf(false) }
    var times by rememberSaveable { mutableStateOf(true) }
    // What the tail held when it was paused: the log stops moving while a person reads it.
    var frozen by remember { mutableStateOf<List<LogEntry>?>(null) }
    LaunchedEffect(Unit) { if (app.tail.value == null) app.readTail() }
    BackHandler { if (stream != null) app.logStream.value = null else app.router.back() }
    val env = state.env
    val held = tail?.takeIf { it.env == env }?.entries ?: emptyList()
    val entries = if (paused) frozen ?: held else held
    val matching = Logs.filter(entries, filter.copy(serviceId = null))
    val counts = Logs.countByService(matching)
    val service = stream?.takeIf { it != ALL }?.let(app.catalog::service)
    val status = loadStatus(app, "logs", empty = heldEmpty(app))
    val format = app.format()
    val streamName = service?.name ?: Words.Logs.ALL
    val filtered = filter.query.isNotBlank() || filter.level != null
    fun setFilter(change: (LogFilter) -> LogFilter) {
        app.logFilter.value = change(app.logFilter.value)
    }
    PMMasterDetailPage(
        loadStatus = status,
        onRetry = { app.loads.retry("logs") },
        title = Words.Logs.TITLE,
        description = Words.Logs.description(Words.env(env), Format.count(entries.size)),
        listLabel = Words.Logs.STREAMS,
        backLabel = Words.Logs.BACK,
        onBack = { app.logStream.value = null },
        pageBackLabel = Words.Nav.MORE,
        onPageBack = { app.router.back() },
        emptyState = PMEmptyStateProps(icon = PMIconRole.Terminal, title = Words.Logs.EMPTY_TITLE, description = Words.Logs.EMPTY_BODY),
        actions = {
            PMMenu(
                align = PMMenuAlign.End,
                trigger = { PMButton(label = Words.Logs.VIEW, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Settings, iconOnly = true) },
                items = listOf(
                    PMMenuEntry.Checkbox(
                        PMMenuCheckboxEntry(label = Words.Logs.WRAP, checked = state.settings.wrapLogs, onCheckedChange = { on -> app.console.setSettings { it.copy(wrapLogs = on) } }),
                    ),
                    PMMenuEntry.Checkbox(PMMenuCheckboxEntry(label = Words.Logs.TIMES, checked = times, onCheckedChange = { times = it })),
                ),
            )
            PMButton(
                label = if (paused) Words.Logs.RESUME else Words.Logs.PAUSE,
                appearance = PMButtonAppearance.OutlineNeutral,
                icon = if (paused) PMIconRole.Run else PMIconRole.Pause,
                onClick = {
                    frozen = if (paused) null else held
                    paused = !paused
                },
            )
        },
        list = {
            PMStack(gap = PMSpaceStep.S4) {
                PMSearchInput(ariaLabel = Words.Logs.SEARCH, placeholder = Words.Logs.SEARCH_PLACEHOLDER, value = filter.query, onChange = { q -> setFilter { it.copy(query = q) } })
                PMSegmentedControl(
                    label = Words.Logs.LEVEL,
                    size = PMSegmentedControlSize.Sm,
                    options = listOf(
                        PMSegmentedControlOption(value = ALL, label = Words.Logs.LEVEL_ALL),
                        PMSegmentedControlOption(value = LogLevel.Warning.key, label = Words.Logs.LEVEL_WARNING),
                        PMSegmentedControlOption(value = LogLevel.Error.key, label = Words.Logs.LEVEL_ERROR),
                    ),
                    value = filter.level?.key ?: ALL,
                    onChange = { value -> setFilter { it.copy(level = LogLevel.entries.firstOrNull { l -> l.key == value }) } },
                )
                PMList(label = Words.Logs.STREAMS) {
                    PMListItem(
                        title = Words.Logs.ALL,
                        description = Words.Logs.lines(Format.count(matching.size)),
                        current = stream == ALL,
                        onSelect = { app.logStream.value = ALL },
                        trailing = errors(counts.values.sumOf { it.second }),
                    )
                    app.catalog.services.forEach { each ->
                        val (lines, errorCount) = counts[each.id] ?: (0 to 0)
                        PMListItem(
                            title = each.name,
                            description = Words.Logs.lines(Format.count(lines)),
                            current = stream == each.id,
                            onSelect = { app.logStream.value = each.id },
                            trailing = errors(errorCount),
                        )
                    }
                }
            }
        },
        detail = when {
            stream == null -> null
            stream != ALL && service == null -> {
                {
                    PMEmptyState(
                        icon = PMIconRole.Search,
                        title = Words.Logs.UNKNOWN_TITLE,
                        description = Words.Logs.UNKNOWN_BODY,
                        action = { PMButton(label = Words.Logs.BACK, appearance = PMButtonAppearance.SoftAccent, onClick = { app.logStream.value = ALL }) },
                    )
                }
            }
            else -> {
                {
                    val shown = if (service == null) matching else matching.filter { it.serviceId == service.id }
                    if (shown.isEmpty() && filtered) {
                        PMEmptyState(
                            icon = PMIconRole.Filter,
                            title = Words.Logs.NONE_TITLE,
                            description = Words.Logs.noneBody(streamName),
                            action = { PMButton(label = Words.Logs.CLEAR, appearance = PMButtonAppearance.SoftAccent, onClick = { setFilter { LogFilter() } }) },
                        )
                    } else {
                        Tail {
                        PMLogView(
                            label = Words.Logs.logLabel(streamName),
                            lines = shown.map { entry ->
                                PMLogLine(
                                    id = entry.id,
                                    text = entry.text,
                                    level = entry.level.member(),
                                    time = if (times) format.logTime(entry.at) else null,
                                    source = if (service == null) app.console.serviceName(entry.serviceId) else null,
                                )
                            },
                            streaming = !paused && state.live,
                            wrap = state.settings.wrapLogs,
                            messages = logMessages,
                        )
                        }
                    }
                }
            }
        },
    )
}
