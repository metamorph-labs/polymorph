// The audit trail: every change made through the console, the CLI or the API,
// newest first, read a window at a time by cursor, with each entry's stored
// record in a drawer. Written by hand: cursor paging and the drawer take state
// the spec format has no form for.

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
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCode
import dev.polymorph.ui.PMCursorPagination
import dev.polymorph.ui.PMCursorPaginationMessages
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMJsonTree
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import kotlinx.coroutines.delay

/** How long a window takes to arrive, as one from a server does. */
private const val WINDOW_MS = 350L

@Composable
fun AuditRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val filter by app.auditFilter.collectAsState()
    val cursor by app.auditCursor.collectAsState()
    var pending by remember { mutableStateOf(false) }
    var openId by rememberSaveable { mutableStateOf<String?>(null) }
    BackHandler { app.router.back() }
    LaunchedEffect(pending) {
        if (pending) {
            delay(WINDOW_MS)
            pending = false
        }
    }
    val format = app.format()
    val matching = Audit.filter(state.audit.unlessHeldEmpty(app), filter)
    val window = Audit.window(matching, cursor)
    val open = openId?.let { id -> state.audit.firstOrNull { it.id == id } }
    val filtered = filter.query.isNotBlank() || filter.actorId != null || filter.kind != null
    fun set(change: (AuditFilter) -> AuditFilter) {
        app.auditFilter.value = change(app.auditFilter.value)
        app.auditCursor.value = null
    }
    fun move(next: Cursor) {
        app.auditCursor.value = next
        pending = true
    }
    PMListPage(
        loadStatus = loadStatus(app, "audit", empty = matching.isEmpty()),
        onRetry = { app.loads.retry("audit") },
        title = Words.Audit.TITLE,
        description = Words.Audit.DESCRIPTION,
        backLabel = Words.Nav.MORE,
        onBack = { app.router.back() },
        filters = {
            PMFilterBar(
                isFiltered = filtered,
                onClear = { set { AuditFilter() } },
                search = {
                    PMSearchInput(ariaLabel = Words.Audit.SEARCH, placeholder = Words.Audit.SEARCH_PLACEHOLDER, value = filter.query, onChange = { q -> set { it.copy(query = q) } })
                },
            ) {
                PMSelect(
                    ariaLabel = Words.Audit.ACTOR,
                    options = listOf(option("", Words.Audit.ANY_ACTOR)) + app.catalog.people.map { option(it.id, app.console.nameOf(it.id)) },
                    value = filter.actorId ?: "",
                    onChange = { v -> set { it.copy(actorId = v?.ifEmpty { null }) } },
                )
                PMSelect(
                    ariaLabel = Words.Audit.KIND,
                    options = listOf(option("", Words.Audit.ANY_KIND)) + Words.Audit.KINDS.map { (key, label) -> option(key, label) },
                    value = filter.kind ?: "",
                    onChange = { v -> set { it.copy(kind = v?.ifEmpty { null }) } },
                )
            }
        },
        summary = if (filtered) {
            { PMText(text = Words.Audit.matching(Format.count(matching.size)), tone = PMTextTone.Secondary) }
        } else {
            null
        },
        emptyState = PMEmptyStateProps(
            icon = PMIconRole.Ledger,
            title = Words.Audit.EMPTY_TITLE,
            description = Words.Audit.EMPTY_BODY,
            action = { PMButton(label = Words.Audit.CLEAR, appearance = PMButtonAppearance.SoftAccent, onClick = { set { AuditFilter() } }) },
        ),
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMList(label = Words.Audit.LIST) {
                window.events.forEach { event ->
                    PMListItem(
                        title = Words.auditSentence(app.console.nameOf(event.actorId), event.action),
                        description = Words.Audit.row(event.target, format.dayTime(event.at), Words.Audit.source(event.source)),
                        onSelect = { openId = event.id },
                    )
                }
            }
            PMCursorPagination(
                label = Words.Audit.PAGES,
                hasPrevious = window.previous != null,
                hasNext = window.next != null,
                onPrevious = { window.previous?.let { move(Cursor.Before(it)) } },
                onNext = { window.next?.let { move(Cursor.After(it)) } },
                pending = pending,
                position = if (window.events.isEmpty()) {
                    null
                } else {
                    Words.Audit.position(Format.count(window.first), Format.count(window.first + window.events.size - 1))
                },
                messages = PMCursorPaginationMessages(previous = Words.Audit.NEWER, next = Words.Audit.OLDER, end = Words.Audit.END),
            )
        }
    }
    PMDrawer(
        open = open != null,
        onOpenChange = { if (!it) openId = null },
        title = open?.let { Words.Audit.entry(it.id) } ?: "",
        description = open?.let { Words.auditSentence(app.console.nameOf(it.actorId), it.action) },
        closeLabel = Words.Common.CLOSE,
        footer = open?.href?.let { href ->
            {
                PMButton(label = Words.Audit.OPEN_TARGET, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Forward, onClick = {
                    openId = null
                    go(app, href)
                })
            }
        },
    ) {
        if (open != null) {
            PMStack(gap = PMSpaceStep.S5) {
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Audit.WHEN) { PMText(text = format.dayTime(open.at)) },
                        PMDescriptionListItem(Words.Audit.WHO) { PMText(text = app.console.nameOf(open.actorId)) },
                        PMDescriptionListItem(Words.Audit.WHAT) { PMCode(children = open.action) },
                        PMDescriptionListItem(Words.Audit.TARGET) { PMText(text = open.target) },
                        PMDescriptionListItem(Words.Audit.SOURCE) { PMBadge(children = Words.Audit.source(open.source), variant = PMBadgeVariant.Outline) },
                        PMDescriptionListItem(Words.Audit.ADDRESS) { PMCode(children = open.ip) },
                    ),
                )
                PMStack(gap = PMSpaceStep.S2) {
                    PMHeading(children = Words.Audit.RECORD, level = PMHeadingLevel.Level3)
                    PMJsonTree(data = Codec.write(open).member(), label = Words.Audit.recordLabel(open.id), defaultDepth = 2.0)
                }
            }
        }
    }
}
