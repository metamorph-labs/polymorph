// Writing a page: a page's draft, or a new page's. It is written by hand
// because the page is written as marked text with a preview drawn as the page
// draws, its sources are kept beside it, and publishing asks what changed.
// The draft is kept as the person types, so leaving keeps it.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTable
import dev.polymorph.ui.PMTableBody
import dev.polymorph.ui.PMTableCell
import dev.polymorph.ui.PMTableHead
import dev.polymorph.ui.PMTableHeader
import dev.polymorph.ui.PMTableRow
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

private const val KEEP_MILLIS = 600L

private enum class EditTab { Write, Preview }

@Composable
fun EditRoute(app: Brindle, pageId: String?) {
    val state by app.wiki.state.collectAsState()
    val key = pageId ?: NEW_DRAFT
    val page = state.page(pageId)
    val saved = state.account.drafts[key]
    when {
        pageId != null && page == null -> {
            Missing(Words.Page.MISSING_TITLE, Words.Page.MISSING_BODY, Words.Page.BACK) { app.router.back() }
            return
        }
        page != null && !page.live -> {
            Missing(Words.Edit.ARCHIVED_TITLE, Words.Edit.ARCHIVED_BODY, Words.Edit.ARCHIVED_ACTION) { app.router.replace(Destination.PageView(page.id)) }
            return
        }
        pageId == null && saved == null -> {
            Missing(Words.Edit.NOTHING_NEW_TITLE, Words.Edit.NOTHING_NEW_BODY, Words.Edit.NOTHING_NEW_ACTION) {
                app.router.replace(Destination.NewPage(spaceId = state.prefs.homeSpace))
            }
            return
        }
    }
    val published = page?.let { Draft(title = it.title, text = Markup.text(it.body, it.sources), sources = it.sources, savedAt = it.updatedAt) }
    val start = saved ?: published!!
    var title by rememberSaveable(key) { mutableStateOf(start.title) }
    var text by rememberSaveable(key) { mutableStateOf(start.text) }
    var sources by remember(key) { mutableStateOf(start.sources) }
    var tab by rememberSaveable(key) { mutableStateOf(EditTab.Write.name) }
    var titleError by remember(key) { mutableStateOf<String?>(null) }
    var textError by remember(key) { mutableStateOf<String?>(null) }
    var publishing by rememberSaveable(key) { mutableStateOf(false) }
    var discarding by rememberSaveable(key) { mutableStateOf(false) }
    var adding by rememberSaveable(key) { mutableStateOf(false) }
    var done by remember(key) { mutableStateOf(false) }
    val changed = published == null || title != published.title || text != published.text || sources != published.sources
    val kept = state.account.drafts[key]
    val keptNow = kept != null && kept.title == title && kept.text == text && kept.sources == sources

    // The draft is kept a moment after the typing stops. A page written back to what is published keeps no draft.
    LaunchedEffect(key, title, text, sources) {
        if (done) return@LaunchedEffect
        delay(KEEP_MILLIS)
        if (done) return@LaunchedEffect
        when {
            changed && !keptNow -> app.wiki.saveDraft(key, (kept ?: start).copy(title = title, text = text, sources = sources))
            !changed && kept != null -> app.wiki.discardDraft(key)
        }
    }

    val where = if (page == null) {
        val space = state.space(saved?.spaceId)?.name ?: ""
        state.page(saved?.parentId)?.title?.let { Words.Edit.under(it, space) } ?: space
    } else {
        ""
    }
    val preview = remember(text, sources) { Markup.document(text, state.people, sources) }

    fun check(): Boolean {
        titleError = if (title.isBlank()) Words.Edit.TITLE_MISSING else null
        textError = if (text.isBlank()) Words.Edit.BODY_MISSING else null
        return titleError == null && textError == null
    }

    fun create() {
        val draft = saved ?: return
        val id = app.wiki.create(draft.spaceId ?: state.prefs.homeSpace, draft.parentId, title.trim(), text, sources) ?: return
        done = true
        app.router.replace(Destination.PageView(id))
        app.notify(Words.Edit.created(title.trim()))
    }

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = if (page != null) Words.Edit.title(page.title) else Words.Edit.NEW_TITLE,
        description = if (page != null) Words.Edit.DESCRIPTION else Words.Edit.newDescription(where),
        backLabel = Words.Edit.BACK,
        onBack = { app.router.back() },
        onSubmit = {
            if (!check()) return@PMFormPage
            if (page == null) create() else publishing = true
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                if (kept != null) PMButton(label = Words.Edit.DISCARD, appearance = PMButtonAppearance.OutlineDanger, onClick = { discarding = true })
                PMButton(
                    label = if (page == null) Words.Edit.PUBLISH_NEW else Words.Edit.PUBLISH,
                    appearance = PMButtonAppearance.SolidAccent,
                    type = PMButtonType.Submit,
                    disabled = page != null && !changed,
                )
            }
        },
    ) {
        PMFormField(label = Words.Edit.TITLE_FIELD, error = titleError, required = true) {
            PMInput(value = title, onChange = {
                title = it
                if (it.isNotBlank()) titleError = null
            }, placeholder = Words.Edit.TITLE_PLACEHOLDER)
        }
        PMTabs(
            tabs = listOf(PMTabDescriptor(value = EditTab.Write.name, label = Words.Edit.WRITE), PMTabDescriptor(value = EditTab.Preview.name, label = Words.Edit.PREVIEW)),
            value = tab,
            onChange = { tab = it },
        ) {
            PMTabsContent(value = EditTab.Write.name) {
                PMStack(gap = PMSpaceStep.S2) {
                    PMFormField(label = Words.Edit.BODY, description = Words.Edit.BODY_HELP, error = textError, required = true) {
                        PMTextarea(
                            value = text,
                            onChange = {
                                text = it
                                if (it.isNotBlank()) textError = null
                            },
                            placeholder = Words.Edit.BODY_PLACEHOLDER,
                            rows = 12.0,
                            autosize = true,
                        )
                    }
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                        val status = when {
                            !changed -> Words.Edit.CLEAN
                            keptNow -> Words.Edit.SAVED
                            else -> ""
                        }
                        Text(listOf(Words.Edit.words(Doc.wordCount(preview), Doc.readingMinutes(preview)), status).filter { it.isNotEmpty() }.joinToString(" · "))
                    }
                }
            }
            PMTabsContent(value = EditTab.Preview.name) {
                if (Doc.isEmpty(preview)) {
                    PMText(tone = PMTextTone.Secondary) { Text(Words.Edit.PREVIEW_EMPTY) }
                } else {
                    PageBody(app = app, state = state, pageId = pageId ?: NEW_DRAFT, body = preview, contents = false)
                }
            }
        }
        Sources(sources, onRemove = { gone -> sources = sources.filterNot { it.id == gone.id } }, onAdd = { adding = true })
        PMCollapsible(label = Words.Edit.HELP) {
            PMStack(gap = PMSpaceStep.S3) {
                PMText(size = PMTextSize.Sm) { Text(Words.Edit.HELP_INTRO) }
                FormatTable()
            }
        }
    }

    if (page != null) {
        val (added, removed) = remember(page.body, title, text) { Doc.lineChanges(Doc.asLines(page.title, page.body), Doc.asLines(title, preview)) }
        PublishDialog(
            open = publishing,
            summary = Words.Edit.summary(added, removed),
            onOpenChange = { publishing = it },
            onPublish = { note ->
                publishing = false
                done = true
                app.wiki.publish(page.id, title.trim(), text, sources, note)
                app.router.replace(Destination.PageView(page.id))
                app.notify(Words.Edit.published(title.trim()), Words.Shell.UNDO) { app.undo() }
            },
        )
    }
    AddSource(
        open = adding,
        next = sources.size + 1,
        onOpenChange = { adding = it },
        onAdd = { source ->
            sources = sources + source
            adding = false
            app.notify(Words.Edit.sourceAdded(sources.size))
        },
    )
    PMConfirmDialog(
        title = Words.Edit.DISCARD_TITLE,
        description = if (page == null) Words.Edit.DISCARD_BODY_NEW else Words.Edit.DISCARD_BODY,
        confirmLabel = Words.Edit.DISCARD_CONFIRM,
        cancelLabel = Words.Edit.DISCARD_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = discarding,
        onOpenChange = { discarding = it },
        onConfirm = {
            discarding = false
            done = true
            app.wiki.discardDraft(key)
            app.router.back()
            app.notify(Words.Edit.DISCARDED)
        },
    )
}

/** What to type for each mark a page can carry. */
@Composable
fun FormatTable() {
    PMTable(caption = Words.Edit.HELP_CAPTION) {
        PMTableHead {
            PMTableRow {
                PMTableHeader { Text(Words.Edit.HELP_FOR) }
                PMTableHeader { Text(Words.Edit.HELP_TYPE) }
            }
        }
        PMTableBody {
            Words.Edit.HELP_ROWS.forEach { (want, type) ->
                PMTableRow {
                    PMTableCell { Text(want) }
                    PMTableCell { Text(type) }
                }
            }
        }
    }
}

@Composable
private fun Sources(sources: List<Source>, onRemove: (Source) -> Unit, onAdd: () -> Unit) {
    PMStack(gap = PMSpaceStep.S3) {
        PMHeading(children = Words.Edit.SOURCES, level = PMHeadingLevel.Level2)
        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Edit.SOURCES_NOTE) }
        if (sources.isEmpty()) {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Edit.SOURCES_NONE) }
        } else {
            PMList(label = Words.Edit.SOURCES) {
                sources.forEachIndexed { index, source ->
                    PMListItem(
                        title = Words.Edit.sourceRow(index + 1, source.title),
                        description = source.origin,
                        trailing = {
                            PMButton(label = Words.Edit.sourceRemove(source.title), icon = PMIconRole.Delete, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, onClick = { onRemove(source) })
                        },
                    )
                }
            }
        }
        PMInline {
            PMButton(label = Words.Edit.SOURCE_ADD, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineNeutral, onClick = onAdd)
        }
    }
}

@Composable
private fun AddSource(open: Boolean, next: Int, onOpenChange: (Boolean) -> Unit, onAdd: (Source) -> Unit) {
    var name by rememberSaveable(open) { mutableStateOf("") }
    var origin by rememberSaveable(open) { mutableStateOf("") }
    var snippet by rememberSaveable(open) { mutableStateOf("") }
    var error by rememberSaveable(open) { mutableStateOf<String?>(null) }
    PMDialog(
        title = Words.Edit.SOURCE_TITLE,
        description = Words.Edit.SOURCE_DESCRIPTION,
        open = open,
        onOpenChange = onOpenChange,
        closeLabel = Words.Edit.CANCEL,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Edit.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { onOpenChange(false) })
                PMButton(label = Words.Edit.SOURCE_SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    if (name.isBlank()) {
                        error = Words.Edit.SOURCE_MISSING
                        return@PMButton
                    }
                    onAdd(Source(id = "s-$next-${System.currentTimeMillis() % 100_000}", title = name.trim(), origin = origin.trim(), snippet = snippet.trim()))
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = Words.Edit.SOURCE_NAME, error = error, required = true) {
                PMInput(value = name, onChange = {
                    name = it
                    if (it.isNotBlank()) error = null
                })
            }
            PMFormField(label = Words.Edit.SOURCE_ORIGIN, description = Words.Edit.SOURCE_ORIGIN_HELP) { PMInput(value = origin, onChange = { origin = it }) }
            PMFormField(label = Words.Edit.SOURCE_SNIPPET) { PMTextarea(value = snippet, onChange = { snippet = it }, rows = 3.0, autosize = true) }
        }
    }
}

@Composable
private fun PublishDialog(open: Boolean, summary: String, onOpenChange: (Boolean) -> Unit, onPublish: (String) -> Unit) {
    var note by rememberSaveable(open) { mutableStateOf("") }
    var error by rememberSaveable(open) { mutableStateOf<String?>(null) }
    PMDialog(
        title = Words.Edit.PUBLISH_TITLE,
        description = Words.Edit.PUBLISH_DESCRIPTION,
        open = open,
        onOpenChange = onOpenChange,
        closeLabel = Words.Edit.PUBLISH_CANCEL,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Edit.PUBLISH_CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = { onOpenChange(false) })
                PMButton(label = Words.Edit.PUBLISH_CONFIRM, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    if (note.isBlank()) {
                        error = Words.Edit.NOTE_MISSING
                        return@PMButton
                    }
                    onPublish(note.trim())
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(summary) }
            PMFormField(label = Words.Edit.NOTE, error = error, required = true) {
                PMInput(value = note, onChange = {
                    note = it
                    if (it.isNotBlank()) error = null
                }, placeholder = Words.Edit.NOTE_PLACEHOLDER, autoFocus = true)
            }
        }
    }
}
