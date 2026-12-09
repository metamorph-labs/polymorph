// One source in a project's library: its facts, its text a paragraph at a time
// with the cited one marked, and the way to remove it; and the screen that adds
// text files to the library. Written by hand: the reader marks a paragraph, and
// the add screen reads files as they arrive.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMByteCount
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFileRejectionReason
import dev.polymorph.ui.PMFileUpload
import dev.polymorph.ui.PMFileUploadItem
import dev.polymorph.ui.PMFileUploadMessages
import dev.polymorph.ui.PMFileUploadStatus
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHighlight
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import java.time.Instant
import kotlinx.coroutines.launch

@Composable
fun SourceRoute(app: Understory, at: Destination.SourceView) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val workspace = state.workspace
    val source = workspace.source(at.sourceId)
    if (source == null) {
        Missing(Words.Reader.GONE_TITLE, Words.Reader.GONE_BODY, Words.Missing.PROJECTS) { app.router.back() }
        return
    }
    var deleting by rememberSaveable(source.id) { mutableStateOf(false) }
    val cited = citedIn(workspace, source.id)
    val words = source.paragraphs.sumOf { TextKit.wordCount(it) }
    val marked = at.paragraph?.takeIf { it in source.paragraphs.indices }
    PMDetailPage(
        loadStatus = loadStatus(app, "source:${source.id}", fails = source.fails, failed = Words.Reader.FAILED),
        onRetry = { app.loads.retry("source:${source.id}") },
        title = source.title,
        backLabel = Words.Load.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Load.REFRESH,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(children = source.kind.label, variant = PMBadgeVariant.Outline)
                PMText(text = "${source.author} · ${source.published}", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
        },
        actions = {
            PMButton(label = Words.Reader.ASK, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Comment, onClick = { app.newConversation(source.projectId) })
            PMMenu(
                align = PMMenuAlign.End,
                trigger = { PMButton(label = Words.Reader.MORE, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Overflow, iconOnly = true) },
                items = listOf(item(Words.Reader.REMOVE, PMIconRole.Delete, danger = true) { deleting = true }),
            )
        },
        aside = {
            PMCard(title = Words.Reader.FACTS) {
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Reader.KIND) { PMText(text = source.kind.label) },
                        PMDescriptionListItem(Words.Reader.AUTHOR) { PMText(text = source.author) },
                        PMDescriptionListItem(Words.Reader.PUBLISHED) { PMText(text = source.published) },
                        PMDescriptionListItem(Words.Reader.ORIGIN) { PMText(text = source.origin) },
                        PMDescriptionListItem(Words.Reader.ADDED) { PMText(text = Words.day(source.addedAt)) },
                        PMDescriptionListItem(Words.Reader.LENGTH) { PMText(text = Words.Reader.length(words, source.paragraphs.size)) },
                        PMDescriptionListItem(Words.Reader.CITED) { PMText(text = Words.Reader.citedIn(cited)) },
                    ),
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            // The passage a citation opened comes first, so it is read without scrolling to it.
            marked?.let { index ->
                PMCard(title = Words.Reader.citedPassage(index + 1)) { PMText(text = source.paragraphs[index]) }
            }
            source.paragraphs.forEachIndexed { index, paragraph ->
                PMStack(gap = PMSpaceStep.S1) {
                    PMHeading(children = Words.Reader.paragraph(index + 1), level = PMHeadingLevel.Level3)
                    if (index == marked) {
                        PMHighlight(text = paragraph, ranges = listOf(0.0 to paragraph.length.toDouble()))
                    } else {
                        PMText(text = paragraph)
                    }
                }
            }
        }
    }
    PMConfirmDialog(
        title = Words.Reader.deleteTitle(source.title),
        description = if (cited > 0) Words.Reader.deleteBodyCited(cited) else Words.Reader.DELETE_BODY,
        confirmLabel = Words.Reader.DELETE_CONFIRM,
        cancelLabel = Words.Reader.KEEP,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            val removed = app.store.deleteSource(source.id)
            app.router.back()
            app.removed(Words.Reader.removed(source.title), removed)
        },
    )
}

/** A file on the add screen: being read, read, or refused. */
private data class Picked(val id: String, val file: PMFile, val status: PMFileUploadStatus, val message: String? = null, val paragraphs: List<String> = emptyList())

@Composable
fun AddSourcesRoute(app: Understory, projectId: String) {
    val state by app.store.state.collectAsState()
    val project = state.workspace.project(projectId)
    if (project == null) {
        Missing(Words.Project.GONE_TITLE, Words.Project.GONE_BODY, Words.Missing.PROJECTS) { app.router.back() }
        return
    }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val picked = remember(projectId) { mutableStateListOf<Picked>() }
    var tried by rememberSaveable(projectId) { mutableStateOf(false) }
    val ready = picked.filter { it.status == PMFileUploadStatus.Done }

    fun read(entry: Picked) {
        scope.launch {
            val read = Files.read(context, entry.file, FileWords.LIBRARY)
            val index = picked.indexOfFirst { it.id == entry.id }
            if (index < 0) return@launch
            picked[index] = when (read) {
                is Read.Text -> picked[index].copy(status = PMFileUploadStatus.Done, message = Words.Add.READY, paragraphs = read.paragraphs)
                is Read.Refused -> picked[index].copy(status = PMFileUploadStatus.Error, message = read.message)
            }
        }
    }

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Add.TITLE,
        description = Words.Add.HELP,
        backLabel = Words.Add.BACK,
        onBack = { app.router.back() },
        onSubmit = {
            tried = true
            if (ready.isEmpty()) return@PMFormPage
            val at = Instant.now()
            val author = state.person(state.me)?.name ?: ""
            app.store.addSources(ready.map { Uploads.source(app.store.newId("s"), project.id, it.file.name, author, at, it.paragraphs) })
            app.router.back()
            app.notify(Words.Add.added(ready.size))
        },
        actions = {
            PMButton(
                label = if (ready.isEmpty()) Words.Add.CONFIRM_NONE else Words.Add.confirm(ready.size),
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFileUpload(
                files = picked.map { PMFileUploadItem(id = it.id, name = it.file.name, size = it.file.size, status = it.status, message = it.message, retryable = false) },
                onFilesAdd = { files ->
                    files.forEach { file ->
                        val entry = Picked(app.store.newId("f"), file, PMFileUploadStatus.Uploading)
                        picked += entry
                        read(entry)
                    }
                },
                onReject = { rejections ->
                    rejections.forEach { rejection ->
                        picked += Picked(
                            app.store.newId("f"),
                            rejection.file,
                            PMFileUploadStatus.Error,
                            if (rejection.reason == PMFileRejectionReason.Size) Words.Add.TOO_BIG else Words.Add.WRONG_TYPE,
                        )
                    }
                },
                onRemove = { id -> picked.removeAll { it.id == id } },
                accept = Uploads.ACCEPT,
                multiple = true,
                maxSize = Uploads.MAX_BYTES.toDouble(),
                title = Words.Add.DROP,
                hint = Words.Add.HINT,
                messages = PMFileUploadMessages(
                    retry = Words.Add.RETRY,
                    remove = Words.Add::remove,
                    progress = Words.Add::progress,
                    announcement = { item -> Words.Add.announce(item.name, item.message ?: Words.Add.FAILED_STATE) },
                    formatSize = PMByteCount::format,
                ),
            )
            if (tried && ready.isEmpty()) PMAlert(text = Words.Add.NOTHING, tone = PMAlertTone.Warning)
        }
    }
}
