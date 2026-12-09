// Add pictures: choose files on the phone, see each one read and checked, pick
// the album and tags for the batch, then add them. Each file is read, decoded
// and measured for its palette on a background thread; a file that is not a
// picture stays in the list with the reason. Written by hand: FileUpload's
// list is driven by the reading, which a spec does not describe.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFileRejectionReason
import dev.polymorph.ui.PMFileUpload
import dev.polymorph.ui.PMFileUploadItem
import dev.polymorph.ui.PMFileUploadMessages
import dev.polymorph.ui.PMFileUploadStatus
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeadingSize
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTagInput
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The most files one batch takes. */
private const val BATCH = 20

private const val ACCEPT = "image/png,image/jpeg,image/webp,image/gif"

/** One chosen file and how far its reading has got. */
private data class Chosen(
    val id: String,
    val name: String,
    val size: Double,
    val status: PMFileUploadStatus,
    val message: String? = null,
    val file: PMFile,
    val ready: NewPicture? = null,
)

@Composable
fun AddRoute(app: Fernlight, albumId: String?) {
    val state by app.studio.state.collectAsState()
    var chosen by remember { mutableStateOf(listOf<Chosen>()) }
    var album by rememberSaveable { mutableStateOf(albumId ?: NO_ALBUM) }
    var tags by remember { mutableStateOf(listOf<String>()) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val limit = state.prefs.maxMegabytes
    val reading = chosen.any { it.status == PMFileUploadStatus.Uploading }
    val ready = chosen.mapNotNull { it.ready }
    val error = when {
        !tried -> null
        reading -> Words.Upload.WAIT
        ready.isEmpty() -> Words.Upload.REQUIRED
        else -> null
    }

    fun update(id: String, change: (Chosen) -> Chosen) {
        chosen = chosen.map { if (it.id == id) change(it) else it }
    }

    fun read(item: Chosen) {
        app.scope.launch {
            val made = withContext(Dispatchers.IO) {
                val bytes = Platforms.picker?.read(item.file) ?: return@withContext Result.failure<NewPicture>(IllegalStateException(Words.Upload.REFUSED_READ))
                val bitmap = Pictures.decode(bytes, 1600) ?: return@withContext Result.failure(IllegalStateException(Words.Upload.REFUSED_DECODE))
                val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                val fileId = app.studio.newId("file")
                app.studio.files.write(fileId, bytes)
                Result.success(
                    NewPicture(
                        name = Library.nameFromFile(item.name),
                        fileId = fileId,
                        width = bounds.outWidth,
                        height = bounds.outHeight,
                        bytes = bytes.size.toLong(),
                        type = item.file.type.ifBlank { "image/jpeg" },
                        palette = Pictures.palette(bitmap),
                    ),
                )
            }
            update(item.id) {
                made.fold(
                    onSuccess = { picture -> it.copy(status = PMFileUploadStatus.Done, ready = picture, message = null) },
                    onFailure = { failure -> it.copy(status = PMFileUploadStatus.Error, message = failure.message) },
                )
            }
        }
    }

    fun drop(item: Chosen) {
        item.ready?.let { app.studio.files.delete(it.fileId) }
    }

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Upload.TITLE,
        description = Words.Upload.DESCRIPTION,
        backLabel = Words.Photo.BACK,
        onBack = {
            chosen.forEach(::drop)
            app.router.back()
        },
        onSubmit = {
            tried = true
            if (!reading && ready.isNotEmpty()) {
                val target = album.takeIf { it != NO_ALBUM }
                val ids = app.studio.addPictures(ready, target, tags)
                chosen = emptyList()
                app.router.back()
                app.notify(Words.Upload.added(ids.size), Words.Upload.VIEW) {
                    ids.singleOrNull()?.let { app.router.show(Tab.Library, Destination.Photo(it)) } ?: app.router.select(Tab.Library)
                }
            }
        },
        actions = {
            PMButton(label = Words.Upload.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = {
                chosen.forEach(::drop)
                app.router.back()
            })
            PMButton(label = Words.Upload.add(ready.size), appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (error != null) PMAlert(error, tone = PMAlertTone.Danger, title = Words.Upload.ERRORS)
            PMFormField(label = Words.Upload.FILES, required = true) {
                PMFileUpload(
                    files = chosen.map { PMFileUploadItem(id = it.id, name = it.name, size = it.size, status = it.status, message = it.message) },
                    accept = ACCEPT,
                    multiple = true,
                    maxSize = limit * 1_000_000.0,
                    title = Words.Upload.DROP,
                    hint = Words.Upload.hint(limit),
                    ariaLabel = Words.Upload.FILES,
                    onFilesAdd = { files ->
                        val room = (BATCH - chosen.size).coerceAtLeast(0)
                        val taken = files.take(room).map { file ->
                            Chosen(id = app.studio.newId("upload"), name = file.name, size = file.size, status = PMFileUploadStatus.Uploading, file = file)
                        }
                        val refused = files.drop(room).map { file ->
                            Chosen(id = app.studio.newId("upload"), name = file.name, size = file.size, status = PMFileUploadStatus.Error, message = Words.Upload.REFUSED_COUNT, file = file)
                        }
                        chosen = chosen + taken + refused
                        taken.forEach(::read)
                    },
                    onReject = { rejected ->
                        chosen = chosen + rejected.map { rejection ->
                            val message = when (rejection.reason) {
                                PMFileRejectionReason.Type -> Words.Upload.REFUSED_TYPE
                                PMFileRejectionReason.Size -> Words.Upload.refusedSize(Words.size(rejection.file.size.toLong()), limit)
                                PMFileRejectionReason.Count -> Words.Upload.REFUSED_COUNT
                            }
                            Chosen(id = app.studio.newId("upload"), name = rejection.file.name, size = rejection.file.size, status = PMFileUploadStatus.Error, message = message, file = rejection.file)
                        }
                    },
                    onRemove = { id ->
                        chosen.firstOrNull { it.id == id }?.let(::drop)
                        chosen = chosen.filterNot { it.id == id }
                    },
                    onRetry = { id ->
                        chosen.firstOrNull { it.id == id }?.takeIf { it.message == Words.Upload.REFUSED_READ }?.let { item ->
                            update(id) { it.copy(status = PMFileUploadStatus.Uploading, message = null) }
                            read(item)
                        }
                    },
                    messages = PMFileUploadMessages(
                        retry = Words.Upload.RETRY,
                        remove = Words.Upload::remove,
                        progress = { name -> Words.Upload.reading(name) },
                        announcement = { item -> Words.Upload.announce(item.name, item.status == PMFileUploadStatus.Error, item.message) },
                        formatSize = { Words.size(it.toLong()) },
                    ),
                )
            }
            PMHeading(Words.Upload.WHERE, level = PMHeadingLevel.Level3, size = PMHeadingSize.Md)
            PMFormField(label = Words.Upload.ALBUM, description = Words.Upload.ALBUM_HELP) {
                PMSelect(options = albumOptions(state, none = Words.Upload.ALBUM_NONE), value = album, onChange = { album = it ?: NO_ALBUM })
            }
            PMFormField(label = Words.Upload.TAGS, description = Words.Upload.TAGS_HELP) {
                PMTagInput(
                    value = tags,
                    onChange = { next -> tags = next.map(Library::cleanTag).filter { it.isNotEmpty() }.distinct() },
                    placeholder = Words.Upload.TAG_PLACEHOLDER,
                    removeLabel = Words.Library::removeTag,
                )
            }
        }
    }
}
