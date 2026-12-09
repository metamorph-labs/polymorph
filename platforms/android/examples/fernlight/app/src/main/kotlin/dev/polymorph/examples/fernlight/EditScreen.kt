// The editor for one picture: a crop shape, then ImageEditor's own framing by
// touch, saved as a new version of the picture or as a copy beside it. The
// result is written by the encoder the app provides, measured for its size and
// palette, and kept on the phone.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMImageEditor
import dev.polymorph.ui.PMImageEditorExportType
import dev.polymorph.ui.PMImageEditorMessages
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val SIZES = listOf(800, 1200, 1600, 2400)

/** A ratio's width over its height. The free one is the picture's own. */
private fun numberOf(ratio: Ratio, version: Version): Double =
    ratio.value ?: if (version.width > 0 && version.height > 0) version.width.toDouble() / version.height else 1.0

/** The type the editor writes: the picture's own where the encoder can, PNG for the rest. */
private fun exportTypeOf(type: String): PMImageEditorExportType = when (type) {
    "image/jpeg" -> PMImageEditorExportType.ImageJpeg
    "image/webp" -> PMImageEditorExportType.ImageWebp
    else -> PMImageEditorExportType.ImagePng
}

@Composable
fun EditRoute(app: Fernlight, to: Destination.Edit) {
    val state by app.studio.state.collectAsState()
    val picture = state.picture(to.pictureId)
    if (picture == null) {
        Missing(Words.Photo.MISSING_TITLE, Words.Photo.MISSING_BODY, Words.Photo.BACK) { app.router.back() }
        return
    }
    if (picture.deleted || picture.current.source == Source.Missing) {
        val deleted = picture.deleted
        Missing(
            if (deleted) Words.Editor.DELETED_TITLE else Words.Editor.LOST_TITLE,
            if (deleted) Words.Editor.DELETED_BODY else Words.Editor.LOST_BODY,
            Words.Editor.TO_PICTURE,
        ) { app.router.back() }
        return
    }
    val version = picture.current
    var ratio by rememberSaveable(picture.id) { mutableStateOf(to.ratio?.let(Ratio::of) ?: state.prefs.ratio) }
    var saveAs by rememberSaveable(picture.id) { mutableStateOf(if (to.asCopy) "copy" else "version") }
    var size by rememberSaveable(picture.id) { mutableStateOf(state.prefs.exportSize) }
    var failed by rememberSaveable(picture.id) { mutableStateOf(false) }
    var saving by rememberSaveable(picture.id) { mutableStateOf(false) }
    val type = exportTypeOf(version.type)

    fun save(bytes: ByteArray) {
        if (saving) return
        failed = false
        saving = true
        app.scope.launch {
            val measured = withContext(Dispatchers.IO) {
                val bitmap = Pictures.decode(bytes, 1600) ?: return@withContext null
                val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                val fileId = app.studio.newId("edit")
                app.studio.files.write(fileId, bytes)
                Triple(fileId, bounds.outWidth to bounds.outHeight, Pictures.palette(bitmap))
            }
            saving = false
            if (measured == null) {
                failed = true
                return@launch
            }
            val (fileId, dimensions, palette) = measured
            val note = if (ratio == Ratio.Free) Words.Editor.REFRAMED else Words.Editor.cropNote(ratio.id)
            val copy = saveAs == "copy"
            val id = app.studio.saveEdit(picture.id, fileId, dimensions.first, dimensions.second, bytes.size.toLong(), type.value, palette, note, asCopy = copy)
            val saved = app.studio.state.value.picture(id)
            app.notify(if (copy) Words.Editor.savedCopy(saved?.name ?: picture.name) else Words.Editor.savedVersion(saved?.versions?.size ?: 0))
            if (copy) app.router.replace(Destination.Photo(id)) else app.router.back()
        }
    }

    PMDetailPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Editor.title(picture.name),
        backLabel = Words.Editor.BACK,
        onBack = { app.router.back() },
        aside = {
            PMStack(gap = PMSpaceStep.S4) {
                PMCard {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMChoiceCard(
                            label = Words.Editor.SAVE_AS,
                            columns = PMChoiceCardColumns.Columns1,
                            value = saveAs,
                            onChange = { saveAs = it },
                            options = listOf(
                                PMChoiceCardOption("version", Words.Editor.VERSION, Words.Editor.VERSION_ABOUT),
                                PMChoiceCardOption("copy", Words.Editor.COPY, Words.Editor.COPY_ABOUT),
                            ),
                        )
                        PMFormField(label = Words.Editor.SIZE, description = Words.Editor.SIZE_HELP) {
                            PMSelect(
                                value = size.toString(),
                                onChange = { value -> value?.toIntOrNull()?.let { size = it } },
                                options = SIZES.map { option(it.toString(), Words.Editor.sizes(it)) },
                            )
                        }
                    }
                }
                PMCard {
                    PMCollapsible(label = Words.Editor.GUIDE, defaultOpen = true) {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMText(Words.Editor.GUIDE_BODY, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                            PMText(Words.Editor.STRAIGHTEN, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                        }
                    }
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (failed) PMAlert(Words.Editor.FAILED, tone = PMAlertTone.Danger, onDismiss = { failed = false }, dismissLabel = Words.Library.CLOSE)
            PMFormField(label = Words.Editor.CROP, description = Words.Editor.CROP_HELP) {
                PMSelect(
                    value = ratio.id,
                    onChange = { value -> value?.let { ratio = Ratio.of(it) } },
                    options = Ratio.entries.map { option(it.id, Words.Editor.RATIOS.getValue(it)) },
                )
            }
            PMImageEditor(
                src = Pictures.src(version, full = true),
                aspectRatio = numberOf(ratio, version),
                flip = true,
                reset = true,
                grid = true,
                exportSize = size.toDouble(),
                exportType = type,
                onConfirm = ::save,
                onCancel = { app.router.back() },
                messages = PMImageEditorMessages(
                    rotate = Words.Editor.ROTATE,
                    flip = Words.Editor.FLIP,
                    reset = Words.Editor.RESET,
                    zoom = Words.Editor.ZOOM,
                    cancel = Words.Editor.CANCEL,
                    confirm = if (saveAs == "copy") Words.Editor.CONFIRM_COPY else Words.Editor.CONFIRM_VERSION,
                    alt = Words.Editor.ALT,
                    stage = Words.Editor.STAGE,
                    loadError = Words.Editor.LOAD_ERROR,
                ),
            )
        }
    }
}
