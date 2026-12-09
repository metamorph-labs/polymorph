// One report (`screens/ReportPage.tsx`): its definition, and under it the chart and the same
// numbers as a table. A change to the definition is kept as a draft and runs at once; saving makes
// the draft the report. Written by hand: the chart member and the controls change with the kind,
// which a spec's fixed tree cannot say.

package dev.polymorph.examples.tidemark

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import dev.polymorph.ui.PMAccordion
import dev.polymorph.ui.PMAccordionItem
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDataTable
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableColumnWidth
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMRelativeTime
import dev.polymorph.ui.PMSortDirection
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStat
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant

private const val KEY = "report"
private const val PAGE_SIZE = 12

private enum class Dialog { Save, Copy, Details, Delete, Annotate }

/** Puts text on the clipboard. */
fun copyText(context: Context, label: String, text: String) {
    context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText(label, text))
}

/** Hands a table to the share sheet as comma-separated text, which a phone sends where a browser downloads. */
private fun shareCsv(context: Context, name: String, table: Table) {
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "text/csv"
        putExtra(Intent.EXTRA_SUBJECT, name)
        putExtra(Intent.EXTRA_TEXT, Reports.tableText(table, ','))
    }
    context.startActivity(Intent.createChooser(send, AppWords.SHARE_TITLE))
}

@Composable
fun ReportRoute(store: TidemarkStore, session: Session, reportId: String?, kind: ReportKind?) {
    val words = Words.ReportPage
    val state = session.state
    val data = session.data
    val android = LocalContext.current
    val scope = rememberCoroutineScope()
    val status = loadStatus(store, session, KEY)
    var refreshing by rememberSaveable { mutableStateOf(false) }
    var dialog by rememberSaveable { mutableStateOf<Dialog?>(null) }
    var renaming by rememberSaveable { mutableStateOf(false) }
    var renameError by rememberSaveable { mutableStateOf<String?>(null) }
    var defining by rememberSaveable(reportId) {
        val report = reportId?.let(state::report)
        mutableStateOf(report == null || Reports.fault(state.drafts[report.id] ?: report.def) != null)
    }
    val back = { store.router.back(); Unit }

    val saved = reportId?.let(state::report)
    if (reportId != null && saved == null) {
        PMDetailPage(loadStatus = PMLoadStatus.Ready, title = Words.ReportPage.Missing.TITLE, backLabel = AppWords.backTo(words.BACK), onBack = back) {
            PMEmptyState(
                icon = PMIconRole.Document,
                title = Words.ReportPage.Missing.TITLE,
                description = Words.ReportPage.Missing.BODY,
                action = { PMButton(label = Words.ReportPage.Missing.ACTION, appearance = PMButtonAppearance.SoftAccent, onClick = back) },
            )
        }
        return
    }

    val key = reportId ?: "new:${(kind ?: ReportKind.Trend).value}"
    val draft = state.drafts[key]
    val def = draft ?: saved?.def ?: remember(kind, data.lastDay) { Reports.blank(kind ?: ReportKind.Trend, data.lastDay) }
    val problem = Reports.fault(def)
    val run = rememberRun(session, def)
    val result = (run as? Run.Done)?.result
    val set = { next: ReportDef -> store.dispatch(Action.Draft(key, next)) }
    val dirty = draft != null
    val title = saved?.name ?: words.newTitle(Words.kindLabel(def.kind))
    val pinned = saved != null && state.isPinned(saved.id)
    val busy = status == PMLoadStatus.Loading || refreshing || run == null

    val create = { details: ReportDetails ->
        val id = store.nextId("r")
        store.dispatch(Action.CreateReport(id, details, def, key, store.now()))
        dialog = null
        store.notify(words.saved(details.name))
        if (saved == null) store.router.replace(Destination.Report(id)) else store.router.open(Destination.Report(id))
    }
    val rename = rename@{ name: String ->
        if (saved == null) return@rename
        val trimmed = name.trim()
        val taken = state.reports.any { it.id != saved.id && it.name.equals(trimmed, ignoreCase = true) }
        if (trimmed.isEmpty() || taken) {
            renameError = if (trimmed.isEmpty()) words.RENAME_ERROR else words.RENAME_TAKEN
            return@rename
        }
        renameError = null
        renaming = false
        if (trimmed != saved.name) store.dispatch(Action.DescribeReport(saved.id, name = trimmed, at = store.now()))
    }
    val remove = {
        if (saved != null) {
            store.change(
                Action.DeleteReports(listOf(saved.id)),
                words.deleted(saved.name),
                Action.Restore(reports = state.reports, pins = state.pins, drafts = state.drafts),
            )
            store.router.close { it is Destination.Report && it.reportId == saved.id }
        }
    }
    val togglePin = {
        if (saved != null) {
            store.dispatch(if (pinned) Action.Unpin(saved.id) else Action.PinReport(saved.id))
            store.notify(if (pinned) words.UNPINNED else words.PINNED)
        }
    }
    val openDrillHere = { drill: Drill -> openDrill(store, drill) }
    val openAccount = { id: String -> store.router.open(Destination.Account(id)) }

    val more = buildList {
        if (saved != null) {
            add(PMMenuEntry.Item(PMMenuItemEntry(label = words.SAVE_COPY, icon = PMIconRole.Duplicate) { dialog = Dialog.Copy }))
            add(PMMenuEntry.Item(PMMenuItemEntry(label = words.DETAILS, icon = PMIconRole.Edit) { dialog = Dialog.Details }))
        }
        add(PMMenuEntry.Item(PMMenuItemEntry(label = AppWords.SHARE_CSV, icon = PMIconRole.Share, disabled = result == null || result.table.rows.isEmpty()) {
            result?.let { shareCsv(android, title, it.table) }
        }))
        add(PMMenuEntry.Item(PMMenuItemEntry(label = AppWords.COPY_DEFINITION, icon = PMIconRole.Copy) {
            copyText(android, title, Reports.describe(def, state.segments))
            store.notify(AppWords.DEFINITION_COPIED)
        }))
        if (saved != null) {
            add(PMMenuEntry.Separator)
            add(PMMenuEntry.Item(PMMenuItemEntry(label = words.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { dialog = Dialog.Delete }))
        }
    }

    PMDetailPage(
        loadStatus = if (status is PMLoadStatus.Failed) status else PMLoadStatus.Ready,
        onRetry = { store.loads.retry(KEY) },
        title = title,
        backLabel = AppWords.backTo(words.BACK),
        onBack = back,
        titleEdit = saved?.let { report ->
            {
                PMInlineEdit(
                    value = report.name,
                    onCommit = rename,
                    editing = renaming,
                    onEditingChange = {
                        renaming = it
                        renameError = null
                    },
                    label = words.RENAME,
                    error = renameError,
                    required = true,
                    maxLength = 80.0,
                )
            }
        },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                KindBadge(def.kind)
                when {
                    saved == null -> PMBadge(children = words.NOT_SAVED, tone = PMBadgeTone.Warning)
                    dirty -> PMBadge(children = words.UNSAVED, tone = PMBadgeTone.Warning)
                }
                if (pinned) PMBadge(children = Words.Library.PINNED, icon = PMIconRole.Pinned)
            }
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (saved == null) {
                    PMButton(label = words.SAVE, icon = PMIconRole.Confirm, appearance = PMButtonAppearance.SolidAccent, disabled = problem != null, onClick = { dialog = Dialog.Save })
                } else {
                    // A phone has no room for a button that does nothing yet: saving shows only with a change to save.
                    if (dirty) {
                        PMButton(
                            label = words.SAVE_CHANGES,
                            icon = PMIconRole.Confirm,
                            appearance = PMButtonAppearance.SolidAccent,
                            disabled = problem != null,
                            onClick = {
                                store.dispatch(Action.UpdateReport(saved.id, def, store.now()))
                                store.notify(words.CHANGES_SAVED)
                            },
                        )
                    }
                    PMButton(
                        label = if (pinned) words.UNPIN else words.PIN,
                        icon = PMIconRole.Pinned,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        pressed = pinned,
                        onClick = togglePin,
                    )
                    if (dirty) {
                        PMButton(
                            label = words.DISCARD,
                            appearance = PMButtonAppearance.GhostNeutral,
                            onClick = {
                                store.dispatch(Action.Draft(key, null))
                                store.notify(words.DISCARDED, success = false)
                            },
                        )
                    }
                }
                PMMenu(
                    trigger = { PMButton(label = words.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral) },
                    items = more,
                )
            }
        },
        aside = { About(session, saved, def, result) },
        onRefresh = {
            scope.launch {
                refreshing = true
                delay(maxOf(session.loadMillis, 400))
                refreshing = false
            }
        },
        refreshing = refreshing,
        refreshLabel = words.REFRESH,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (problem != null) {
                val fixable = def is TrendDef || def is BreakdownDef
                PMAlert(
                    text = problem,
                    tone = PMAlertTone.Danger,
                    title = Words.ReportPage.Broken.TITLE,
                    action = if (!fixable) null else {
                        {
                            PMButton(
                                label = Words.ReportPage.Broken.FIX,
                                appearance = PMButtonAppearance.SolidAccent,
                                size = PMControlSize.Sm,
                                onClick = {
                                    if (def is TrendDef) set(def.copy(measure = MeasureKey.Signups.value))
                                    if (def is BreakdownDef) set(def.copy(measure = MeasureKey.Signups.value))
                                    store.notify(Words.ReportPage.Broken.FIXED)
                                },
                            )
                        }
                    },
                    secondaryAction = if (saved == null) null else {
                        { PMButton(label = Words.ReportPage.Broken.DELETE, appearance = PMButtonAppearance.GhostDanger, size = PMControlSize.Sm, onClick = { dialog = Dialog.Delete }) }
                    },
                )
            }
            // On a phone the answer comes first: the definition folds away under the chart, open
            // for a new report and for one that cannot run.
            val definition: @Composable () -> Unit = {
                PMCollapsible(label = Words.ReportPage.Define.TITLE, open = defining, onOpenChange = { defining = it }) {
                    PMStack(gap = PMSpaceStep.S5) {
                        Controls(session, def, set) { dialog = Dialog.Annotate }
                        PMStack(gap = PMSpaceStep.S2) {
                            PMText(text = Words.ReportPage.Filters.TITLE, size = PMTextSize.Sm)
                            Filters(session, def, set)
                        }
                    }
                }
            }
            if (problem != null) {
                definition()
                PMCard(title = Words.ReportPage.Result.CHART) {
                    PMEmptyState(icon = PMIconRole.Warning, title = Words.ReportPage.Broken.CHART, description = Words.ReportPage.Broken.CHART_BODY)
                }
            } else {
                Outcome(session, def, title, result, busy, set, openDrillHere, openAccount, definition) { store.notify(it, success = false) }
            }
        }
    }

    when (dialog) {
        Dialog.Save, Dialog.Copy -> DetailsDialog(
            store = store,
            session = session,
            title = if (dialog == Dialog.Save) Words.Details.SAVE_TITLE else Words.Details.COPY_TITLE,
            submitLabel = Words.Details.SAVE,
            reportId = null,
            initial = saved?.let { ReportDetails(Words.Library.copyOf(it.name), it.description, it.folderId, it.tags) }
                ?: ReportDetails("", "", null, emptyList()),
            onSave = create,
            onClose = { dialog = null },
        )
        Dialog.Details -> if (saved != null) {
            DetailsDialog(
                store = store,
                session = session,
                title = Words.Details.EDIT_TITLE,
                submitLabel = Words.Details.SAVE_CHANGES,
                reportId = saved.id,
                initial = ReportDetails(saved.name, saved.description, saved.folderId, saved.tags),
                onSave = { details ->
                    store.dispatch(
                        Action.DescribeReport(
                            saved.id,
                            name = details.name,
                            description = details.description,
                            folderId = details.folderId,
                            moveFolder = true,
                            tags = details.tags,
                            at = store.now(),
                        ),
                    )
                    store.notify(Words.Library.DETAILS_SAVED)
                    dialog = null
                },
                onClose = { dialog = null },
            )
        }
        Dialog.Annotate -> AnnotationDialog(store, session, null) { dialog = null }
        Dialog.Delete -> PMConfirmDialog(
            open = true,
            onOpenChange = { if (!it) dialog = null },
            tone = PMConfirmDialogTone.Danger,
            title = words.deleteTitle(saved?.name ?: ""),
            description = words.DELETE_BODY,
            confirmLabel = Words.Library.DELETE_CONFIRM,
            cancelLabel = Words.Details.CANCEL,
            onConfirm = {
                dialog = null
                remove()
            },
        )
        null -> Unit
    }
}

/** The headline numbers, the chart and the table of a report that runs. */
@Composable
private fun Outcome(
    session: Session,
    def: ReportDef,
    title: String,
    result: Result?,
    busy: Boolean,
    set: (ReportDef) -> Unit,
    onDrill: (Drill) -> Unit,
    onAccount: (String) -> Unit,
    definition: @Composable () -> Unit,
    say: (String) -> Unit,
) {
    val words = Words.ReportPage.Result
    val format = session.format
    if (result == null) {
        definition()
        PMCard(title = words.CHART) { PMText(text = words.LOADING, size = PMTextSize.Sm) }
        return
    }
    // One card holds every headline: a card each would push the chart a screen down on a phone.
    PMCard {
        PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S4) {
            result.headlines.forEach { headline ->
                PMStat(
                    label = headline.label,
                    value = if (headline.unit == ValueUnit.Text) headline.text ?: "" else format.short(headline.value, headline.unit),
                    numeric = headline.unit != ValueUnit.Text,
                    loading = busy,
                    loadingLabel = words.LOADING,
                    delta = headline.change?.let { change ->
                        PMStatDelta(
                            value = format.change(change),
                            direction = if (change >= 0) PMDeltaDirection.Up else PMDeltaDirection.Down,
                            positive = if (headline.lowerIsBetter) change <= 0 else change >= 0,
                        )
                    },
                )
            }
        }
    }
    val brushes = !result.empty && result.view is View.Trend
    val drills = !result.empty && result.view !is View.Radar
    PMCard(title = words.CHART) {
        PMStack(gap = PMSpaceStep.S3) {
            ReportChart(
                result = result,
                label = title,
                format = format,
                size = PMControlSize.Lg,
                loading = busy,
                onDrill = onDrill,
                onAccount = onAccount,
                onRange = if (!brushes) null else { start, end ->
                    val (from, to) = if (start <= end) start to end else end to start
                    set(def.scoped(range = RangeChoice.Dates(from, to)))
                    say(words.zoomed(format.range(Time.dayOfIso(from) ?: result.range.start, Time.dayOfIso(to) ?: result.range.end)))
                },
            )
            result.notes.forEach { Note(it) }
            if (drills) Note(if (result.view is View.Scatter) words.POINT_HINT else words.DRILL_HINT)
        }
    }
    definition()
    // Closed on a phone: the rows draw as cards, a page of them is longer than the chart they repeat.
    PMCollapsible(label = words.TABLE, defaultOpen = false) {
        ResultTable(session, if (result.empty) result.table.copy(rows = emptyList()) else result.table, title, busy, onDrill, onAccount)
    }
}

/** A report's numbers as a table: sorted by any column, a page at a time, copied or shared. */
@Composable
private fun ResultTable(
    session: Session,
    table: Table,
    name: String,
    loading: Boolean,
    onDrill: (Drill) -> Unit,
    onAccount: (String) -> Unit,
) {
    val words = Words.ReportPage.Result
    val format = session.format
    val android = LocalContext.current
    var sort by remember(table) { mutableStateOf<PMDataTableSort?>(null) }
    var page by remember(table) { mutableStateOf(1) }
    val rows = remember(table, sort) {
        val by = sort ?: return@remember table.rows
        val direction = if (by.direction == PMSortDirection.Asc) 1 else -1
        table.rows.sortedWith { one, other ->
            val a = one.cells[by.key]
            val b = other.cells[by.key]
            // A row with no value stays last whichever way the column is sorted.
            when {
                a == null || b == null -> if (a == b) 0 else if (a == null) 1 else -1
                a is Double && b is Double -> a.compareTo(b) * direction
                else -> a.toString().compareTo(b.toString()) * direction
            }
        }
    }
    val pageCount = maxOf(1, (rows.size + PAGE_SIZE - 1) / PAGE_SIZE)
    val at = minOf(page, pageCount)
    val shown = rows.drop((at - 1) * PAGE_SIZE).take(PAGE_SIZE)
    val first = table.columns.firstOrNull()
    val nameOf = { row: Row -> row.cells[first?.key]?.toString() ?: row.id }
    val write = { row: Row, column: Column ->
        when (val value = row.cells[column.key]) {
            is String -> value
            else -> {
                val unit = Reports.unitOf(row, column)
                if (unit == ValueUnit.Text) value?.toString() ?: "" else format.value(value as? Double, unit)
            }
        }
    }
    val opens = table.rows.any { it.drill != null || it.accountId != null }
    val columns = table.columns.mapIndexed { index, column ->
        PMDataTableColumn<Row>(
            key = column.key,
            header = column.header,
            value = { write(it, column) },
            sortable = true,
            numeric = column.unit != ValueUnit.Text,
            width = if (index == 0) PMDataTableColumnWidth.Fill else null,
        )
    } + if (!opens) emptyList() else listOf(
        PMDataTableColumn(
            key = "open",
            header = words.ROW_ACTIONS,
            value = { "" },
            cell = { row ->
                if (row.drill != null || row.accountId != null) {
                    PMButton(
                        label = words.viewAccountsFor(nameOf(row)),
                        icon = PMIconRole.Team,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        onClick = {
                            val account = row.accountId
                            if (account != null) onAccount(account) else row.drill?.invoke()?.let(onDrill)
                        },
                    )
                }
            },
        ),
    )
    PMStack(gap = PMSpaceStep.S3) {
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
            PMCopyButton(
                value = Reports.tableText(table, '\t'),
                label = AppWords.COPY_TABLE,
                copiedLabel = Words.ReportPage.TABLE_COPIED,
                size = PMCopyButtonSize.Sm,
                disabled = table.rows.isEmpty(),
            )
            PMButton(
                label = AppWords.SHARE_CSV,
                icon = PMIconRole.Share,
                appearance = PMButtonAppearance.GhostNeutral,
                size = PMControlSize.Sm,
                disabled = table.rows.isEmpty(),
                onClick = { shareCsv(android, name, table) },
            )
            Note(words.rows(table.rows.size))
        }
        PMDataTable(
            label = "$name: ${words.TABLE.lowercase()}",
            columns = columns,
            data = shown,
            getRowId = { it.id },
            getRowName = nameOf,
            sort = sort,
            onSortChange = {
                sort = it
                page = 1
            },
            loading = loading,
            emptyState = PMEmptyStateProps(icon = PMIconRole.Table, title = words.EMPTY_TITLE, description = words.EMPTY_BODY),
            pagination = if (pageCount <= 1) null else {
                { PMPagination(label = words.PAGES, page = at.toDouble(), pageCount = pageCount.toDouble(), onPageChange = { page = it.toInt() }) }
            },
        )
    }
}

/** What the report is: its details, its definition as text, how it is computed and its annotated dates. */
@Composable
private fun About(session: Session, saved: SavedReport?, def: ReportDef, result: Result?) {
    val words = Words.ReportPage
    val state = session.state
    val format = session.format
    PMStack(gap = PMSpaceStep.S4) {
        PMCard(title = Words.ReportPage.About.TITLE) {
            if (saved == null) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMText(text = Words.kindHelp(def.kind))
                    Note(Words.ReportPage.About.NOT_SAVED_BODY)
                }
            } else {
                PMStack(gap = PMSpaceStep.S4) {
                    if (saved.description.isNotEmpty()) PMText(text = saved.description)
                    PMDescriptionList(
                        items = buildList {
                            add(PMDescriptionListItem(Words.ReportPage.About.FOLDER) { PMText(text = saved.folderId?.let { folderPath(state.folders, it) } ?: Words.ReportPage.About.NO_FOLDER) })
                            add(
                                PMDescriptionListItem(Words.ReportPage.About.TAGS) {
                                    if (saved.tags.isEmpty()) {
                                        PMText(text = Words.ReportPage.About.NO_TAGS)
                                    } else {
                                        PMInline(gap = PMSpaceStep.S1, wrap = true) {
                                            saved.tags.forEach { PMBadge(children = it, variant = PMBadgeVariant.Outline) }
                                        }
                                    }
                                },
                            )
                            add(
                                PMDescriptionListItem(Words.ReportPage.About.OWNER) {
                                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                        PMAvatar(name = personName(saved.ownerId), size = PMControlSize.Sm)
                                        PMText(text = personName(saved.ownerId), size = PMTextSize.Sm)
                                    }
                                },
                            )
                            add(PMDescriptionListItem(Words.ReportPage.About.CHANGED) { PMRelativeTime(value = Instant.ofEpochMilli(saved.updatedAt).toString(), locale = format.locale.value) })
                            if (result != null) add(PMDescriptionListItem(Words.ReportPage.About.COVERS) { PMText(text = format.range(result.range.start, result.range.end)) })
                        },
                    )
                }
            }
        }
        val inRange = if (result == null) {
            emptyList()
        } else {
            state.annotations
                .filter { annotation -> Time.dayOfIso(annotation.date)?.let { it in result.range.start..result.range.end } == true }
                .sortedByDescending { it.date }
        }
        PMAccordion(
            defaultValue = listOf("definition"),
            items = listOf(
                PMAccordionItem(value = "definition", label = Words.ReportPage.Reading.DEFINITION, content = {
                    PMCodeBlock(
                        children = Reports.describe(def, state.segments),
                        label = Words.ReportPage.Reading.DEFINITION_LABEL,
                        copyable = true,
                        copyLabel = Words.ReportPage.Reading.COPY,
                        copiedLabel = Words.ReportPage.Reading.COPIED,
                    )
                }),
                PMAccordionItem(value = "method", label = Words.ReportPage.Reading.METHOD, content = { PMText(text = words.method(def.kind), size = PMTextSize.Sm) }),
                PMAccordionItem(value = "annotations", label = Words.ReportPage.Reading.ANNOTATIONS, content = {
                    if (inRange.isEmpty()) {
                        Note(Words.ReportPage.Reading.NO_ANNOTATIONS)
                    } else {
                        PMTimeline(
                            label = Words.ReportPage.Reading.ANNOTATIONS,
                            events = inRange.map { annotation ->
                                PMTimelineEvent(
                                    title = annotation.label,
                                    time = format.day(Time.dayOfIso(annotation.date) ?: 0),
                                    detail = Words.annotationKind(annotation.kind),
                                    tone = annotationTone(annotation.kind),
                                )
                            },
                        )
                    }
                }),
            ),
        )
    }
}
