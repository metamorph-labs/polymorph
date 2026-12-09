// The tabs of an episode's page: its chapters, show notes, transcript and
// takes. The chapters and the transcript move the episode's player; the takes
// record, trim, rename and choose the episode's audio.

package dev.polymorph.examples.fernlight

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAttachmentChip
import dev.polymorph.ui.PMAudioPlayer
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMContextMenu
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDurationInput
import dev.polymorph.ui.PMDurationInputMessages
import dev.polymorph.ui.PMDurationUnit
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMInlineEditMessages
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMRecordButton
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMSlider
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.floor
import kotlin.math.max

private val UNITS = listOf(PMDurationUnit.Minutes, PMDurationUnit.Seconds)

/* Chapters ------------------------------------------------------------------- */

@Composable
fun ChaptersPart(app: Fernlight, episode: Episode, listening: Listening, total: Double) {
    var editing by remember { mutableStateOf<Chapter?>(null) }
    var adding by rememberSaveable { mutableStateOf(false) }
    val chapters = episode.chapters.sortedBy { it.start }
    val playing = if (total > 0 && (listening.moved || listening.seconds > 0)) Episodes.chapterAt(chapters, listening.seconds)?.id else null
    val covered = chapters.sumOf { it.duration }
    val add: @Composable () -> Unit = {
        PMButton(label = Words.Chapters.ADD, icon = PMIconRole.Add, appearance = PMButtonAppearance.SoftAccent, onClick = { adding = true })
    }
    if (chapters.isEmpty()) {
        PMEmptyState(title = Words.Chapters.EMPTY_TITLE, description = Words.Chapters.EMPTY_BODY, icon = PMIconRole.ListBulleted, action = add)
    } else {
        PMStack(gap = PMSpaceStep.S4) {
            PMList(label = Words.Chapters.LIST) {
                chapters.forEachIndexed { index, chapter ->
                    PMListItem(
                        title = "${index + 1}. ${chapter.title}",
                        description = Words.Chapters.row(Words.clock(chapter.start), Words.clock(chapter.duration)),
                        meta = if (playing == chapter.id) Words.Chapters.PLAYING else null,
                        current = playing == chapter.id,
                        onSelect = if (total > 0) {
                            { listening.seek(chapter.start) }
                        } else {
                            null
                        },
                        trailing = {
                            PMMenu(
                                trigger = { PMButton(label = Words.Chapters.edit(chapter.title), icon = PMIconRole.Overflow, iconOnly = true, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral) },
                                items = listOf(
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Chapters.EDIT_TITLE, icon = PMIconRole.Edit, onSelect = { editing = chapter })),
                                    PMMenuEntry.Item(
                                        PMMenuItemEntry(label = Words.Chapters.remove(chapter.title), icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = {
                                            app.studio.removeChapter(episode.id, chapter.id)
                                            app.changed(Words.Chapters.removed(chapter.title))
                                        }),
                                    ),
                                ),
                            )
                        },
                    )
                }
            }
            PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
                if (total > 0) PMText(Words.Chapters.covered(Words.clock(covered), Words.clock(total)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                add()
            }
        }
    }
    if (adding || editing != null) {
        val chapter = editing
        ChapterForm(
            chapter = chapter,
            others = chapters.filter { it.id != chapter?.id },
            total = total,
            onClose = {
                adding = false
                editing = null
            },
        ) { next ->
            app.studio.saveChapter(episode.id, next.copy(id = chapter?.id ?: app.studio.newId("chapter")))
            app.notify(Words.Chapters.saved(next.title))
            adding = false
            editing = null
        }
    }
}

/** One chapter's title, start and length. It refuses a chapter that overlaps or runs past the end. */
@Composable
private fun ChapterForm(chapter: Chapter?, others: List<Chapter>, total: Double, onClose: () -> Unit, onSave: (Chapter) -> Unit) {
    var title by remember { mutableStateOf(chapter?.title ?: "") }
    var start by remember { mutableStateOf<Double?>(chapter?.start ?: Episodes.afterChapters(others)) }
    var duration by remember { mutableStateOf<Double?>(chapter?.duration ?: 5.0) }
    var tried by remember { mutableStateOf(false) }
    val next = Chapter(id = chapter?.id ?: "", title = title.trim(), start = start ?: 0.0, duration = duration ?: 0.0)
    val fault = Episodes.chapterFault(next, others, total)
    val shown = fault.takeIf { tried }
    fun words(f: Episodes.ChapterFault) = Words.Chapters.FAULTS.getValue(f)
    PMDrawer(
        title = if (chapter == null) Words.Chapters.ADD_TITLE else Words.Chapters.EDIT_TITLE,
        description = if (total > 0) Words.Chapters.about(Words.clock(total)) else Words.Chapters.ABOUT_NO_AUDIO,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Chapters.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Chapters.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = if (chapter == null) Words.Chapters.ADD_CONFIRM else Words.Chapters.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    tried = true
                    if (fault == null) onSave(next)
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = Words.Chapters.NAME, required = true, error = shown?.takeIf { it == Episodes.ChapterFault.Title }?.let(::words)) {
                PMInput(value = title, onChange = { title = it }, placeholder = Words.Chapters.NAME_PLACEHOLDER, maxLength = 60.0)
            }
            PMFormField(label = Words.Chapters.START, description = Words.Chapters.START_HELP, error = shown?.takeIf { it == Episodes.ChapterFault.Overlap }?.let(::words)) {
                PMDurationInput(value = start, onChange = { start = it }, units = UNITS, min = 0.0, messages = PMDurationInputMessages(empty = Words.Chapters.EMPTY))
            }
            PMFormField(
                label = Words.Chapters.LENGTH,
                description = Words.Chapters.LENGTH_HELP,
                error = shown?.takeIf { it == Episodes.ChapterFault.Length || it == Episodes.ChapterFault.PastEnd }?.let(::words),
            ) {
                PMDurationInput(value = duration, onChange = { duration = it }, units = UNITS, min = 0.0, messages = PMDurationInputMessages(empty = Words.Chapters.EMPTY))
            }
        }
    }
}

/* Show notes ----------------------------------------------------------------- */

@Composable
fun NotesPart(app: Fernlight, episode: Episode) {
    var editing by rememberSaveable(episode.id) { mutableStateOf(false) }
    var draft by rememberSaveable(episode.id) { mutableStateOf("") }
    val empty = Notes.isEmpty(episode.notes)
    PMStack(gap = PMSpaceStep.S5) {
        when {
            editing -> PMStack(gap = PMSpaceStep.S3) {
                PMFormField(label = Words.ShowNotes.LABEL, description = Words.ShowNotes.HELP) {
                    PMTextarea(value = draft, onChange = { draft = it }, placeholder = Words.ShowNotes.PLACEHOLDER, rows = 10.0, autosize = true)
                }
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                    PMButton(label = Words.ShowNotes.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = { editing = false })
                    PMButton(label = Words.ShowNotes.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = {
                        app.studio.setNotes(episode.id, Notes.fromMarkup(draft))
                        app.notify(Words.ShowNotes.SAVED)
                        editing = false
                    })
                }
            }
            empty -> PMEmptyState(
                title = Words.ShowNotes.EMPTY_TITLE,
                description = Words.ShowNotes.EMPTY_BODY,
                icon = PMIconRole.Document,
                action = {
                    PMButton(label = Words.ShowNotes.WRITE, icon = PMIconRole.Edit, appearance = PMButtonAppearance.SoftAccent, onClick = {
                        draft = ""
                        editing = true
                    })
                },
            )
            else -> PMStack(gap = PMSpaceStep.S4) {
                PMRichTextContent(value = episode.notes.member(), onNavigate = { href -> app.router.follow(href) })
                PMInline {
                    PMButton(label = Words.ShowNotes.EDIT, icon = PMIconRole.Edit, appearance = PMButtonAppearance.OutlineNeutral, onClick = {
                        draft = Notes.toMarkup(episode.notes)
                        editing = true
                    })
                }
            }
        }
        PMCard(title = Words.ShowNotes.FILES, description = Words.ShowNotes.FILES_ABOUT) {
            if (episode.files.isEmpty()) {
                PMText(Words.ShowNotes.NO_FILES, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            } else {
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    episode.files.forEach { file -> PMAttachmentChip(name = file.name, size = file.bytes.toDouble()) }
                }
            }
        }
    }
}

/* Transcript ----------------------------------------------------------------- */

@Composable
fun TranscriptPart(app: Fernlight, episode: Episode, listening: Listening, total: Double) {
    var follow by rememberSaveable { mutableStateOf(true) }
    var correcting by remember { mutableStateOf<Line?>(null) }
    if (episode.transcript.isEmpty()) {
        PMEmptyState(title = Words.Transcript.EMPTY_TITLE, description = Words.Transcript.EMPTY_BODY, icon = PMIconRole.Document)
        return
    }
    val speaking = if (follow && total > 0 && (listening.moved || listening.seconds > 0)) Episodes.lineAt(episode.transcript, listening.seconds)?.id else null
    PMStack(gap = PMSpaceStep.S4) {
        PMSwitch(label = Words.Transcript.FOLLOW, checked = follow, onCheckedChange = { follow = it })
        PMText(Words.Transcript.HINT, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        PMList(label = Words.Transcript.LABEL) {
            episode.transcript.forEach { line ->
                PMContextMenu(
                    entries = listOf(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Transcript.CORRECT, icon = PMIconRole.Edit, onSelect = { correcting = line }))),
                ) {
                    PMListItem(
                        title = line.text,
                        description = Words.Transcript.line(line.speaker, Words.clock(line.start)),
                        meta = if (speaking == line.id) Words.Transcript.SPEAKING else null,
                        current = speaking == line.id,
                        onSelect = if (total > 0) {
                            { listening.seek(line.start) }
                        } else {
                            null
                        },
                    )
                }
            }
        }
    }
    correcting?.let { line ->
        var text by remember(line.id) { mutableStateOf(line.text) }
        PMDialog(
            title = Words.Transcript.CORRECT,
            description = Words.Transcript.lineLabel(line.speaker, Words.clock(line.start)),
            open = true,
            onOpenChange = { if (!it) correcting = null },
            closeLabel = Words.Chapters.CLOSE,
            footer = {
                PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                    PMButton(label = Words.Transcript.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = { correcting = null })
                    PMButton(label = Words.Transcript.SAVE, appearance = PMButtonAppearance.SolidAccent, disabled = text.isBlank(), onClick = {
                        app.studio.editLine(episode.id, line.id, text.trim())
                        app.notify(Words.Transcript.SAVED)
                        correcting = null
                    })
                }
            },
        ) {
            PMFormField(label = Words.Transcript.LABEL) {
                PMTextarea(value = text, onChange = { text = it }, rows = 4.0, autosize = true)
            }
        }
    }
}

/* Takes ---------------------------------------------------------------------- */

private enum class Mic { Idle, Asking, Recording, Denied, Failed, Unsupported, Limit }

@Composable
fun TakesPart(app: Fernlight, episode: Episode) {
    var trimming by remember { mutableStateOf<Take?>(null) }
    PMStack(gap = PMSpaceStep.S5) {
        RecordCard(app, episode)
        if (episode.takes.isEmpty()) {
            PMEmptyState(title = Words.Takes.EMPTY_TITLE, description = Words.Takes.EMPTY_BODY, icon = PMIconRole.Record)
        } else {
            episode.takes.sortedByDescending { it.at }.forEach { take -> TakeCard(app, episode, take) { trimming = take } }
        }
    }
    trimming?.let { take -> TrimForm(app, episode, take) { trimming = null } }
}

@Composable
private fun RecordCard(app: Fernlight, episode: Episode) {
    val context = LocalContext.current
    val recorder = remember { Recorder() }
    var mic by rememberSaveable { mutableStateOf(Mic.Idle) }
    var elapsed by remember { mutableDoubleStateOf(0.0) }
    var level by remember { mutableDoubleStateOf(0.0) }
    val supported = remember { context.packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE) }

    fun finish(limit: Boolean) {
        val bytes = recorder.stop()
        mic = if (limit) Mic.Limit else Mic.Idle
        if (bytes == null) {
            mic = Mic.Failed
            return
        }
        app.scope.launch {
            val fileId = app.studio.newId("take")
            withContext(Dispatchers.IO) { app.studio.files.write(fileId, bytes) }
            val seconds = Synth.seconds((bytes.size - 44) / 2, Synth.RATE)
            val id = app.studio.addTake(episode.id, fileId, seconds, bytes.size.toLong())
            val name = app.studio.state.value.episode(episode.id)?.takes?.firstOrNull { it.id == id }?.name ?: ""
            app.notify(Words.Takes.saved(name))
        }
    }

    fun begin() {
        if (recorder.start()) {
            mic = Mic.Recording
        } else {
            mic = Mic.Failed
        }
    }

    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) begin() else mic = Mic.Denied
    }

    LaunchedEffect(mic) {
        while (mic == Mic.Recording) {
            elapsed = recorder.seconds
            level = recorder.level
            if (elapsed >= Recorder.LIMIT_SECONDS) {
                finish(limit = true)
                break
            }
            delay(100)
        }
    }
    DisposableEffect(Unit) {
        onDispose { if (recorder.recording) recorder.stop() }
    }

    PMCard(title = Words.Takes.RECORD_CARD, description = Words.Takes.RECORD_ABOUT) {
        PMStack(gap = PMSpaceStep.S4) {
            if (!supported) {
                PMAlert(Words.Takes.UNSUPPORTED_BODY, tone = PMAlertTone.Info, title = Words.Takes.UNSUPPORTED_TITLE)
            } else {
                // The status comes first and the RecordButton last, at the row's end, so the stop
                // Button appears where the record Button was pressed while the meter grows before it.
                PMInline(gap = PMSpaceStep.S4, align = PMInlineAlign.Center, justify = PMInlineJustify.Between) {
                    PMText(
                        when (mic) {
                            Mic.Asking -> Words.Takes.ASKING
                            Mic.Recording -> Words.Takes.RECORDING
                            Mic.Limit -> Words.Takes.LIMIT
                            else -> Words.Takes.IDLE
                        },
                        size = PMTextSize.Sm,
                        tone = PMTextTone.Secondary,
                    )
                    PMRecordButton(
                        label = Words.Takes.START,
                        stopLabel = Words.Takes.STOP,
                        recording = mic == Mic.Recording,
                        elapsed = if (mic == Mic.Recording) elapsed else null,
                        level = if (mic == Mic.Recording) level else null,
                        disabled = mic == Mic.Asking,
                        onStart = {
                            elapsed = 0.0
                            if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                begin()
                            } else {
                                mic = Mic.Asking
                                ask.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        },
                        onStop = { finish(limit = false) },
                    )
                }
                when (mic) {
                    Mic.Denied -> PMAlert(Words.Takes.DENIED_BODY, tone = PMAlertTone.Warning, title = Words.Takes.DENIED_TITLE, onDismiss = { mic = Mic.Idle }, dismissLabel = Words.Takes.DISMISS)
                    Mic.Failed -> PMAlert(Words.Takes.FAILED_BODY, tone = PMAlertTone.Danger, title = Words.Takes.FAILED_TITLE, onDismiss = { mic = Mic.Idle }, dismissLabel = Words.Takes.DISMISS)
                    else -> Unit
                }
            }
        }
    }
}

/** One take: its name, who recorded it, its player, and what can be done with it. */
@Composable
private fun TakeCard(app: Fernlight, episode: Episode, take: Take, onTrim: () -> Unit) {
    val state by app.studio.state.collectAsState()
    val chosen = episode.audioTakeId == take.id
    val seconds = Episodes.takeSeconds(take)
    PMCard {
        PMStack(gap = PMSpaceStep.S4) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
                PMInlineEdit(
                    value = take.name,
                    label = Words.Takes.RENAME_LABEL,
                    required = true,
                    maxLength = 40.0,
                    messages = PMInlineEditMessages(edit = Words.Takes::rename, save = Words.Episode.SAVE, cancel = Words.Episode.CANCEL),
                    onCommit = { name -> app.studio.renameTake(episode.id, take.id, name) },
                )
                PMMenu(
                    trigger = { PMButton(label = Words.Takes.more(take.name), icon = PMIconRole.Overflow, iconOnly = true, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral) },
                    items = listOf(
                        PMMenuEntry.Item(
                            PMMenuItemEntry(label = Words.Takes.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = {
                                app.studio.deleteTake(episode.id, take.id)
                                app.changed(Words.Takes.deleted(take.name), Words.Takes.UNDONE)
                            }),
                        ),
                    ),
                )
            }
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (chosen) PMBadge(Words.Takes.IS_AUDIO, tone = PMBadgeTone.Accent)
                if (take.trim != null) PMBadge(Words.Takes.TRIMMED, tone = PMBadgeTone.Neutral)
                PMText("${Words.Takes.by(state.nameOf(take.by))} · ${Dates.ago(take.at, app.now)} · ${Words.clock(seconds)}", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
            PMAudioPlayer(src = Sounds.src(episode, take), label = Words.Takes.player(take.name), duration = seconds, messages = audioWords())
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = Words.Takes.USE, size = PMControlSize.Sm, appearance = PMButtonAppearance.SoftAccent, disabled = chosen, onClick = {
                    app.studio.useTake(episode.id, take.id)
                    app.notify(Words.Takes.used(take.name))
                })
                PMButton(label = Words.Takes.TRIM, icon = PMIconRole.Edit, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, onClick = onTrim)
            }
        }
    }
}

/** The part of a take to keep, by a two-ended slider or by typing each end. */
@Composable
private fun TrimForm(app: Fernlight, episode: Episode, take: Take, onClose: () -> Unit) {
    val whole = max(1.0, floor(take.sound.seconds))
    var range by remember(take.id) {
        mutableStateOf(Episodes.clampTrim(take.trim?.start ?: 0.0, take.trim?.end ?: whole, whole).let { it.start to it.end })
    }
    fun set(start: Double, end: Double) {
        val held = Episodes.clampTrim(start, end, whole)
        range = held.start to held.end
    }
    val (start, end) = range
    PMDrawer(
        title = Words.Takes.trimTitle(take.name),
        description = Words.Takes.trimAbout(Words.clock(take.sound.seconds)),
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Chapters.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Takes.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = Words.Takes.TRIM_RESET, appearance = PMButtonAppearance.OutlineNeutral, disabled = take.trim == null, onClick = {
                    app.studio.trimTake(episode.id, take.id, null)
                    app.notify(Words.Takes.TRIM_WAS_RESET)
                    onClose()
                })
                PMButton(label = Words.Takes.TRIM_SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    val trim = if (start == 0.0 && end == whole) null else Trim(start, end)
                    app.studio.trimTake(episode.id, take.id, trim)
                    app.notify(if (trim == null) Words.Takes.TRIM_WAS_RESET else Words.Takes.trimSaved(Words.clock(end - start)))
                    onClose()
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = Words.Takes.RANGE) {
                PMSlider(
                    value = range,
                    onChange = { (from, to) -> set(from, to) },
                    min = 0.0,
                    max = whole,
                    step = 1.0,
                    showValue = true,
                    formatValue = Words::clock,
                )
            }
            PMFormField(label = Words.Chapters.START) {
                PMDurationInput(value = start, onChange = { set(it ?: 0.0, end) }, units = UNITS, min = 0.0, max = whole - 1, messages = PMDurationInputMessages(empty = Words.Chapters.EMPTY))
            }
            PMFormField(label = Words.Takes.END) {
                PMDurationInput(value = end, onChange = { set(start, it ?: whole) }, units = UNITS, min = 1.0, max = whole, messages = PMDurationInputMessages(empty = Words.Chapters.EMPTY))
            }
            PMText(Words.Takes.kept(Words.clock(end - start)), tone = PMTextTone.Secondary)
        }
    }
}
