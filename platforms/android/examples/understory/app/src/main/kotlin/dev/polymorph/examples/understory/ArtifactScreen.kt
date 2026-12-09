// One artifact, opened over the conversation or the Artifacts tab: the version
// being read in each of its readings, the step between versions, the comparison
// of two, the acts on it, and a field that asks Fern for a change. The web draws
// it in a pane beside the conversation; a phone has no room beside it, so the
// pane fills a screen of its own. Written by hand, because its readings, the
// form drawn from a spec and the sheets take what the spec format has no form
// for.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMArtifactPane
import dev.polymorph.ui.PMArtifactPaneKind
import dev.polymorph.ui.PMArtifactView
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMConversationPage
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDiff
import dev.polymorph.ui.PMDiffDisplay
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMJSONMember
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMJsonTree
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMMarkdown
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMPromptInput
import dev.polymorph.ui.PMPromptInputMessages
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTable
import dev.polymorph.ui.PMTableBody
import dev.polymorph.ui.PMTableCell
import dev.polymorph.ui.PMTableHead
import dev.polymorph.ui.PMTableHeader
import dev.polymorph.ui.PMTableRow
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

@Composable
fun ArtifactRoute(app: Understory, at: Destination.ArtifactView) {
    val state by app.store.state.collectAsState()
    val workspace = state.workspace
    val artifact = workspace.artifact(at.artifactId)
    val last = artifact?.latest
    if (artifact == null || last == null) {
        Missing(Words.Artifact.GONE_TITLE, Words.Artifact.GONE_BODY, Words.Missing.PROJECTS) { app.router.back() }
        return
    }
    AppLinks(app) { Artifact(app, state, artifact, last, at.version) }
}

@Composable
private fun Artifact(app: Understory, state: AppState, artifact: Artifact, last: Version, opened: Int?) {
    val workspace = state.workspace
    val conversation = workspace.conversation(artifact.conversationId)
    // The version being read follows the newest until the person picks one. One that is arriving is drawn whatever was picked.
    var picked by rememberSaveable(artifact.id) { mutableStateOf(opened) }
    var view by rememberSaveable(artifact.id) { mutableStateOf<String?>(null) }
    var editing by rememberSaveable(artifact.id) { mutableStateOf(false) }
    var editText by rememberSaveable(artifact.id) { mutableStateOf("") }
    var renaming by rememberSaveable(artifact.id) { mutableStateOf(false) }
    var renameValue by rememberSaveable(artifact.id) { mutableStateOf("") }
    var deleting by rememberSaveable(artifact.id) { mutableStateOf(false) }
    var ask by rememberSaveable(artifact.id) { mutableStateOf("") }
    var asking by rememberSaveable(artifact.id) { mutableStateOf(false) }
    val writing = last.streaming
    val version = (if (writing) last else artifact.versions.firstOrNull { it.number == picked }) ?: last
    val index = artifact.versions.indexOf(version)
    val running = conversation?.let { Tree.running(it) }
    val next = last.number + 1

    fun send(text: String, change: Boolean) {
        if (text.isBlank() || conversation == null) return
        app.store.send(Prompt(artifact.projectId, conversation.id, text.trim(), about = PromptContext(artifactId = artifact.id, change = change.takeIf { it })))
        picked = null
        app.notify(Words.Artifact.ASKED, Words.Artifact.CONVERSATION) { app.router.open(Destination.Chat(conversation.id, conversation.projectId)) }
    }

    val partial: @Composable () -> Unit = { if (version.partial) PMAlert(text = Words.Artifact.PARTIAL, tone = PMAlertTone.Warning) }
    val compare = PMArtifactView("compare", Words.Artifact.COMPARE) { Compare(artifact, version.number) }
    val views = when (artifact.kind) {
        ArtifactKind.Document -> listOf(
            PMArtifactView("read", Words.Artifact.READ) {
                PMStack(gap = PMSpaceStep.S3) {
                    partial()
                    PMMarkdown(children = version.text, streaming = version.streaming)
                }
            },
            compare,
        )
        ArtifactKind.Code -> listOf(
            PMArtifactView("code", Words.Artifact.CODE) {
                PMStack(gap = PMSpaceStep.S3) {
                    partial()
                    PMCodeBlock(children = version.text, language = version.meta.language, label = version.meta.language, copyable = false)
                }
            },
            compare,
        )
        ArtifactKind.Table -> listOf(
            PMArtifactView("table", Words.Artifact.TABLE) {
                PMStack(gap = PMSpaceStep.S3) {
                    partial()
                    SheetTable(artifact, version)
                }
            },
            PMArtifactView("data", Words.Artifact.DATA) { Data(artifact, version) },
            compare,
        )
        ArtifactKind.Chart -> listOf(
            PMArtifactView("chart", Words.Artifact.CHART) {
                PMStack(gap = PMSpaceStep.S3) {
                    partial()
                    Chart(artifact, version)
                }
            },
            PMArtifactView("table", Words.Artifact.TABLE) { SheetTable(artifact, version) },
            compare,
        )
        ArtifactKind.Screen -> listOf(
            PMArtifactView("screen", Words.Artifact.SCREEN) {
                PMStack(gap = PMSpaceStep.S3) {
                    partial()
                    LiveForm(artifact, version) { text -> send(text, change = false) }
                }
            },
            PMArtifactView("spec", Words.Artifact.SPEC) { PMCodeBlock(children = version.text, language = "json", label = "json", copyable = false) },
            compare,
        )
    }
    val shown = if (writing) views.first().id else view?.takeIf { id -> views.any { it.id == id } }

    val menu = buildList<PMMenuEntry> {
        if (conversation != null) add(item(Words.Artifact.CONVERSATION, PMIconRole.Comment) { app.router.open(Destination.Chat(conversation.id, conversation.projectId)) })
        if (!writing) {
            add(
                item(Words.Artifact.EDIT_TITLE, PMIconRole.Edit) {
                    editText = version.text
                    editing = true
                },
            )
        }
        if (!writing && version.number != last.number) {
            add(
                item(Words.Artifact.restore(version.number), PMIconRole.Undo) {
                    app.store.saveVersion(artifact.id, version.text, Words.Artifact.restoredNote(version.number), version.meta)
                    picked = null
                    app.notify(Words.Artifact.restored(version.number, next))
                },
            )
        }
        add(
            item(Words.Artifact.RENAME, PMIconRole.Edit) {
                renameValue = artifact.title
                renaming = true
            },
        )
        add(item(Words.Artifact.REMOVE, PMIconRole.Delete, danger = true) { deleting = true })
    }

    PMConversationPage(
        loadStatus = loadStatus(app, "artifact:${artifact.id}"),
        onRetry = { app.loads.retry("artifact:${artifact.id}") },
        title = artifact.title,
        description = listOfNotNull(artifact.kind.label, conversation?.let { Words.Artifact.writtenIn(it.title) }).joinToString(" · "),
        backLabel = Words.Load.BACK,
        onBack = { app.router.back() },
        thread = {
            PMArtifactPane(
                title = Words.Artifact.heading(version.number, artifact.versions.size),
                kind = when (artifact.kind) {
                    ArtifactKind.Document -> PMArtifactPaneKind.Document
                    ArtifactKind.Code -> PMArtifactPaneKind.Code
                    ArtifactKind.Table, ArtifactKind.Chart -> PMArtifactPaneKind.Data
                    ArtifactKind.Screen -> PMArtifactPaneKind.Preview
                },
                meta = Words.Artifact.note(Words.Artifact.by(version.by), version.note),
                streaming = writing,
                streamingLabel = Words.Artifact.WRITING,
                viewsLabel = Words.Artifact.VIEWS,
                views = views,
                view = shown,
                onViewChange = { view = it },
                actions = {
                    PMButton(
                        label = Words.Artifact.PREVIOUS,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        icon = PMIconRole.Previous,
                        iconOnly = true,
                        disabled = writing || index <= 0,
                        onClick = { picked = artifact.versions.getOrNull(index - 1)?.number },
                    )
                    PMButton(
                        label = Words.Artifact.NEXT,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        icon = PMIconRole.Next,
                        iconOnly = true,
                        disabled = writing || index >= artifact.versions.lastIndex,
                        onClick = { picked = artifact.versions.getOrNull(index + 1)?.number },
                    )
                    PMCopyButton(value = version.text, label = Words.Artifact.COPY, copiedLabel = Words.Artifact.COPIED, size = PMCopyButtonSize.Sm, disabled = writing)
                    PMMenu(
                        align = PMMenuAlign.End,
                        trigger = {
                            PMButton(label = Words.Artifact.MORE, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Overflow, iconOnly = true)
                        },
                        items = menu,
                    )
                },
            )
        },
        // The pane takes the height; asking for a change opens its own sheet, where the field and its suggestions have room.
        composer = {
            PMButton(
                label = Words.Artifact.ASK_LABEL,
                appearance = PMButtonAppearance.OutlineNeutral,
                icon = PMIconRole.Send,
                disabled = writing || conversation == null || conversation.archivedAt != null,
                onClick = { asking = true },
            )
        },
    )

    PMDialog(
        title = Words.Artifact.ASK_LABEL,
        description = Words.Artifact.ASK_HINT,
        open = asking,
        onOpenChange = { asking = it },
    ) {
        PMPromptInput(
            label = Words.Artifact.ASK_LABEL,
            placeholder = Words.Artifact.ASK_PLACEHOLDER,
            value = ask,
            onChange = { ask = it },
            onSubmit = { text ->
                asking = false
                send(text, change = true)
                ask = ""
            },
            onStop = { conversation?.let { app.store.stop(it.id) } },
            streaming = running != null,
            suggestedPrompts = Words.Chat.FOLLOW_UPS[artifact.kind].orEmpty(),
            messages = PMPromptInputMessages(
                send = Words.Chat.SEND,
                stop = Words.Chat.STOP,
                attach = Words.Chat.ATTACH,
                remove = Words.Chat::removeFile,
                uploading = Words.Chat::reading,
                suggestedPrompts = Words.Chat.SUGGESTED,
            ),
        )
    }

    PMDialog(
        title = Words.Artifact.EDIT_TITLE,
        description = Words.Artifact.EDIT_HELP,
        open = editing,
        onOpenChange = { editing = it },
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Artifact.DISCARD, appearance = PMButtonAppearance.OutlineNeutral, onClick = { editing = false })
                PMButton(label = Words.Artifact.save(next), appearance = PMButtonAppearance.SolidAccent, disabled = editText == version.text || editText.isBlank(), onClick = {
                    editing = false
                    app.store.saveVersion(artifact.id, editText, Words.Artifact.EDIT_NOTE, version.meta)
                    picked = null
                    app.notify(Words.Artifact.saved(next))
                })
            }
        },
    ) {
        PMFormField(label = Words.Artifact.EDIT_LABEL) { PMTextarea(value = editText, onChange = { editText = it }, rows = 14.0) }
    }
    PMDialog(
        title = Words.Rename.ARTIFACT,
        open = renaming,
        onOpenChange = { renaming = it },
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Rename.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { renaming = false })
                PMButton(label = Words.Rename.SAVE, appearance = PMButtonAppearance.SolidAccent, disabled = renameValue.isBlank(), onClick = {
                    renaming = false
                    app.store.renameArtifact(artifact.id, renameValue.trim())
                    app.notify(Words.Artifact.RENAMED)
                })
            }
        },
    ) {
        PMFormField(label = Words.Rename.LABEL, required = true, error = Words.Rename.ARTIFACT_REQUIRED.takeIf { renameValue.isBlank() }) {
            PMInput(value = renameValue, onChange = { renameValue = it })
        }
    }
    PMConfirmDialog(
        title = Words.Artifact.deleteTitle(artifact.title),
        description = Words.Artifact.DELETE_BODY,
        confirmLabel = Words.Artifact.DELETE_CONFIRM,
        cancelLabel = Words.Artifact.KEEP,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            val removed = app.store.deleteArtifact(artifact.id)
            app.router.back()
            app.removed(Words.Artifact.deleted(artifact.title), removed)
        },
    )
}

/** A sheet as a table. Android draws Table as a list of records, one per row. */
@Composable
private fun SheetTable(artifact: Artifact, version: Version) {
    val sheet = remember(version.text, version.streaming) { TextKit.readSheet(version.text, version.streaming) }
    if (sheet.columns.isEmpty()) {
        PMText(text = Words.Artifact.TABLE_WAITING, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        return
    }
    PMTable(caption = Words.Artifact.rows(artifact.title)) {
        PMTableHead {
            PMTableRow {
                sheet.columns.forEachIndexed { index, column -> PMTableHeader(numeric = sheet.numeric[index]) { PMText(text = column) } }
            }
        }
        PMTableBody {
            sheet.rows.forEach { row ->
                PMTableRow {
                    row.forEachIndexed { index, cell -> PMTableCell(numeric = sheet.numeric[index]) { PMText(text = cell) } }
                }
            }
        }
    }
}

@Composable
private fun Chart(artifact: Artifact, version: Version) {
    val sheet = remember(version.text, version.streaming) { TextKit.readSheet(version.text, version.streaming) }
    val keys = sheet.columns.withIndex().filter { (index, _) -> index > 0 && sheet.numeric[index] }
    val data = sheet.rows.map { row ->
        buildMap<String, PMChartValue?> {
            put("x", PMChartValue.Text(row.firstOrNull() ?: ""))
            keys.forEach { (index, column) -> put(column, row[index].toDoubleOrNull()?.let { PMChartValue.Number(it) }) }
        }
    }
    val waiting = data.isEmpty() || keys.isEmpty()
    val series = if (waiting) listOf(PMChartSeries(key = "none", label = Words.Artifact.TABLE_WAITING)) else keys.map { (_, column) -> PMChartSeries(key = column, label = column) }
    val x = PMChartXAxis(key = "x", label = sheet.columns.firstOrNull() ?: "")
    val y = PMChartYAxis(label = version.meta.unit ?: "")
    PMStack(gap = PMSpaceStep.S2) {
        if (version.meta.form == "line") {
            PMLineChart(data = data, series = series, x = x, y = y, label = artifact.title, markers = true, loading = waiting)
        } else {
            PMBarChart(data = data, series = series, x = x, y = y, label = artifact.title, loading = waiting)
        }
        PMText(
            text = Words.Artifact.drawnAs(if (version.meta.form == "line") Words.Artifact.FORM_LINE else Words.Artifact.FORM_BAR),
            size = PMTextSize.Sm,
            tone = PMTextTone.Secondary,
        )
    }
}

/** A sheet's rows as data: each row an object, its numbers numbers. */
@Composable
private fun Data(artifact: Artifact, version: Version) {
    val sheet = remember(version.text, version.streaming) { TextKit.readSheet(version.text, version.streaming) }
    val data = PMJSONValue.Array(
        sheet.rows.map { row ->
            PMJSONValue.Object(
                sheet.columns.mapIndexed { index, column ->
                    val cell = row.getOrElse(index) { "" }
                    PMJSONMember(column, if (sheet.numeric[index]) PMJSONValue.Number(cell.toDouble()) else PMJSONValue.Text(cell))
                },
            )
        },
    )
    PMJsonTree(data = data, label = Words.Artifact.rows(artifact.title), defaultDepth = 2.0)
}

/** The form drawn from the version's spec. A press on its button shows what it handed over, and can send it to Fern. */
@Composable
private fun LiveForm(artifact: Artifact, version: Version, onAnswers: (String) -> Unit) {
    var sent by remember(version.number) { mutableStateOf<FormAnswers?>(null) }
    PMStack(gap = PMSpaceStep.S4) {
        PMText(text = Words.Artifact.LIVE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        if (version.streaming) {
            PMCodeBlock(children = version.text, language = "json", label = "json", copyable = false)
        } else {
            FormSpec(text = version.text, key = version.number) { sent = it }
        }
        sent?.let { answers ->
            PMCard(title = Words.Artifact.SENT) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMText(text = Words.Artifact.SENT_HELP, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    PMJsonTree(data = answers.values.member(), label = Words.Artifact.VALUES, defaultDepth = 1.0)
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        PMButton(label = Words.Artifact.SEND, size = PMControlSize.Sm, icon = PMIconRole.Send, appearance = PMButtonAppearance.SolidAccent, onClick = {
                            onAnswers(answers.prompt(artifact.title))
                            sent = null
                        })
                        PMButton(label = Words.Artifact.SEND_DISCARD, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral, onClick = { sent = null })
                    }
                }
            }
        }
    }
}

/** The text two versions are compared by: a chart's form counts as part of it. */
private fun comparable(artifact: Artifact, version: Version): String =
    if (artifact.kind == ArtifactKind.Chart) "drawn as: ${version.meta.form ?: "bar"}\n${version.text}" else version.text

/** Two versions, compared line by line. */
@Composable
private fun Compare(artifact: Artifact, current: Int) {
    val numbers = artifact.versions.map { it.number }
    var from by rememberSaveable(artifact.id) { mutableStateOf<Int?>(null) }
    var to by rememberSaveable(artifact.id) { mutableStateOf<Int?>(null) }
    if (artifact.versions.size < 2) {
        PMEmptyState(title = Words.Artifact.ONE_TITLE, description = Words.Artifact.ONE_BODY, icon = PMIconRole.Diff)
        return
    }
    val shownTo = to?.takeIf { it in numbers } ?: current.takeIf { it in numbers } ?: numbers.last()
    val toIndex = numbers.indexOf(shownTo)
    val shownFrom = from?.takeIf { it in numbers } ?: numbers.getOrNull(toIndex - 1) ?: numbers.getOrNull(toIndex + 1) ?: shownTo
    val options = artifact.versions.map { option(it.number.toString(), Words.Artifact.version(it.number, Words.Artifact.by(it.by), it.note)) }
    val older = artifact.versions.first { it.number == shownFrom }
    val newer = artifact.versions.first { it.number == shownTo }
    val before = comparable(artifact, older)
    val after = comparable(artifact, newer)
    PMStack(gap = PMSpaceStep.S4) {
        PMFormField(label = Words.Artifact.COMPARE_FROM) {
            PMSelect(options = options, value = shownFrom.toString(), onChange = { value -> value?.toIntOrNull()?.let { from = it } })
        }
        PMFormField(label = Words.Artifact.COMPARE_TO) {
            PMSelect(options = options, value = shownTo.toString(), onChange = { value -> value?.toIntOrNull()?.let { to = it } })
        }
        if (before == after) {
            PMAlert(text = Words.Artifact.SAME, tone = PMAlertTone.Info)
        } else {
            PMDiff(before = before, after = after, display = PMDiffDisplay.Lines, label = Words.Artifact.compareLabel(artifact.title), context = 2.0)
        }
    }
}
