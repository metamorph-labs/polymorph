// One episode: its title and summary, its player, and its chapters, show
// notes, transcript and takes, with its release, production checklist, cover
// and people beside them. Scheduling, the cover, the people and deleting each
// open their own dialog. Written by hand: a detail page whose parts share one
// player, which a spec does not describe.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAudioPlayer
import dev.polymorph.ui.PMAudioPlayerMessages
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCountdown
import dev.polymorph.ui.PMCountdownLargestUnit
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDatePickerMessages
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMInlineEditMessages
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSplitButton
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTime
import dev.polymorph.ui.PMTimeInput
import dev.polymorph.ui.PMTimeInputHourCycle
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters

/** The parts of an episode, in the order its tabs list them. */
val EPISODE_TABS = listOf("chapters", "notes", "transcript", "takes", "release")

/** Where the episode's player is, shared by the chapters and the transcript, which move it. */
@Stable
class Listening(val src: String?) {
    var seconds by mutableDoubleStateOf(0.0)

    /** Whether the player has moved since the page opened, so a chapter is marked only once it has. */
    var moved by mutableStateOf(false)

    fun seek(to: Double) {
        val at = src ?: return
        seconds = to
        moved = true
        Platforms.sounds?.seek(at, to)
        Platforms.sounds?.play(at)
    }
}

@Composable
fun EpisodeRoute(app: Fernlight, episodeId: String, asked: String?) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val episode = state.episode(episodeId)
    if (episode == null) {
        Missing(Words.Episode.MISSING_TITLE, Words.Episode.MISSING_BODY, Words.Episode.BACK) { app.router.back() }
        return
    }
    var tab by rememberSaveable(episodeId) { mutableStateOf(asked?.takeIf { it in EPISODE_TABS } ?: "chapters") }
    var scheduling by rememberSaveable { mutableStateOf(false) }
    var covering by rememberSaveable { mutableStateOf(false) }
    var casting by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    val take = Episodes.audioOf(episode)
    val src = take?.let { Sounds.src(episode, it) }
    val listening = remember(src) { Listening(src) }
    val total = Episodes.secondsOf(episode)
    val blocker = Episodes.blockerOf(episode)
    val studio = app.studio

    val publish = {
        studio.publish(episode.id)
        app.changed(Words.Release.PUBLISHED, Words.Release.UNDONE)
    }
    val draft = {
        studio.draft(episode.id)
        app.changed(Words.Release.DRAFTED, Words.Release.UNDONE)
    }
    val duplicate = {
        val title = Words.Episode.copyOf(episode.title)
        val id = studio.createEpisode(title, Episodes.nextNumber(state.episodes), episode.summary, episode.hostId, episode.guests)
        studio.patchEpisode(id) {
            it.copy(chapters = episode.chapters, notes = episode.notes, transcript = episode.transcript, takes = episode.takes, audioTakeId = episode.audioTakeId, coverId = episode.coverId, done = episode.done)
        }
        app.notify(Words.Episode.duplicated(title))
        app.router.open(Destination.EpisodeView(id))
    }
    val publishEntry = PMMenuEntry.Item(PMMenuItemEntry(label = Words.Release.PUBLISH, icon = PMIconRole.Send, disabled = blocker != null, onSelect = publish))
    val draftEntry = PMMenuEntry.Item(PMMenuItemEntry(label = Words.Release.UNPUBLISH, icon = PMIconRole.Undo, onSelect = draft))

    PMDetailPage(
        loadStatus = loadStatus(app, "episode"),
        onRetry = { app.loads.retry("episode") },
        title = episode.title.ifBlank { Words.Episode.number(episode.number) },
        backLabel = Words.Episode.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        titleEdit = {
            PMInlineEdit(
                value = episode.title,
                label = Words.Episode.RENAME_LABEL,
                required = true,
                maxLength = 80.0,
                messages = PMInlineEditMessages(edit = Words.Episode::rename, save = Words.Episode.SAVE, cancel = Words.Episode.CANCEL),
                onCommit = { title -> studio.patchEpisode(episode.id) { it.copy(title = title.trim()) } },
            )
        },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(Words.Episodes.STATE.getValue(episode.state), tone = stateTone(episode.state))
                PMText(
                    listOfNotNull(
                        Words.Episode.number(episode.number),
                        Words.Episode.length(Words.clock(total)).takeIf { total > 0 },
                        Words.Episode.updated(Dates.ago(episode.updatedAt, app.now)),
                    ).joinToString(" · "),
                    size = PMTextSize.Sm,
                    tone = PMTextTone.Secondary,
                )
            }
        },
        actions = {
            if (episode.state != EpisodeState.Published) {
                PMSplitButton(
                    label = if (episode.state == EpisodeState.Scheduled) Words.Release.RESCHEDULE else Words.Release.SCHEDULE,
                    icon = PMIconRole.Calendar,
                    menuLabel = Words.Release.MENU,
                    disabled = blocker != null,
                    onClick = { scheduling = true },
                    entries = if (episode.state == EpisodeState.Scheduled) listOf(publishEntry, draftEntry) else listOf(publishEntry),
                )
            }
            PMMenu(
                trigger = { PMButton(label = Words.Episode.MORE, icon = PMIconRole.Overflow, appearance = PMButtonAppearance.OutlineNeutral) },
                items = listOfNotNull(
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Episode.DUPLICATE, icon = PMIconRole.Duplicate, onSelect = duplicate)),
                    draftEntry.takeIf { episode.state == EpisodeState.Published },
                    PMMenuEntry.Separator,
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Episode.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = true })),
                ),
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            PMFormField(label = Words.Episode.SUMMARY) {
                PMInlineEdit(
                    value = episode.summary,
                    label = Words.Episode.SUMMARY,
                    placeholder = Words.Episode.SUMMARY_PLACEHOLDER,
                    maxLength = 200.0,
                    messages = PMInlineEditMessages(edit = Words.Episode::rename, save = Words.Episode.SAVE, cancel = Words.Episode.CANCEL),
                    onCommit = { summary -> studio.patchEpisode(episode.id) { it.copy(summary = summary.trim()) } },
                )
            }
            PMCard(title = Words.Episode.AUDIO) {
                Listen(episode, take, src, listening) { tab = "takes" }
            }
            PMTabs(
                tabs = listOf(
                    PMTabDescriptor("chapters", Words.Tabs.CHAPTERS, count = episode.chapters.size.toDouble()),
                    PMTabDescriptor("notes", Words.Tabs.NOTES),
                    PMTabDescriptor("transcript", Words.Tabs.TRANSCRIPT),
                    PMTabDescriptor("takes", Words.Tabs.TAKES, count = episode.takes.size.toDouble()),
                    PMTabDescriptor("release", Words.Tabs.RELEASE),
                ),
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent("chapters") { ChaptersPart(app, episode, listening, total) }
                PMTabsContent("notes") { NotesPart(app, episode) }
                PMTabsContent("transcript") { TranscriptPart(app, episode, listening, total) }
                PMTabsContent("takes") { TakesPart(app, episode) }
                PMTabsContent("release") {
                    ReleasePart(app, episode, blocker, onCover = { covering = true }, onPeople = { casting = true })
                }
            }
        }
    }
    if (scheduling) {
        ScheduleDialog(app, episode, onClose = { scheduling = false }) { at ->
            studio.schedule(episode.id, at)
            app.changed(Words.Release.scheduled(Dates.moment(at)), Words.Release.UNDONE)
            scheduling = false
        }
    }
    if (covering) CoverDialog(app, episode) { covering = false }
    if (casting) PeopleDialog(app, episode) { casting = false }
    PMConfirmDialog(
        title = Words.Episode.removeTitle(episode.title),
        description = if (episode.state == EpisodeState.Published) "${Words.Episode.REMOVE_ABOUT} ${Words.Episode.REMOVE_PUBLISHED}" else Words.Episode.REMOVE_ABOUT,
        confirmLabel = Words.Episode.DELETE,
        cancelLabel = Words.Episode.REMOVE_KEEP,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            app.router.back()
            studio.deleteEpisode(episode.id)
            app.changed(Words.Episode.removed(episode.title), Words.Episode.UNDONE)
        },
    )
}

/** The episode's player, or what stands in its place while there is nothing to play. */
@Composable
private fun Listen(episode: Episode, take: Take?, src: String?, listening: Listening, onTakes: () -> Unit) {
    if (take == null || src == null) {
        PMEmptyState(
            title = Words.Audio.NONE_TITLE,
            description = Words.Audio.NONE_BODY,
            icon = PMIconRole.Record,
            action = { PMButton(label = Words.Audio.NONE_ACTION, appearance = PMButtonAppearance.SoftAccent, onClick = onTakes) },
        )
        return
    }
    val chapter = if (listening.moved || listening.seconds > 0) Episodes.chapterAt(episode.chapters, listening.seconds) else null
    PMStack(gap = PMSpaceStep.S3) {
        PMAudioPlayer(
            src = src,
            label = Words.Audio.label(episode.title),
            duration = Episodes.takeSeconds(take),
            messages = audioWords(),
            onPositionChange = {
                listening.seconds = it
                listening.moved = true
            },
        )
        PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
            PMText(Words.Audio.from(take.name), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            if (chapter != null) PMText(Words.Audio.nowChapter(chapter.title), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
}

fun audioWords() = PMAudioPlayerMessages(
    play = Words.Audio.PLAY,
    pause = Words.Audio.PAUSE,
    scrubber = Words.Audio.SCRUBBER,
    position = Words.Audio::position,
    failed = Words.Audio.FAILED,
)

/** The release, the production checklist, the cover and who is on the episode. */
@Composable
private fun ReleasePart(app: Fernlight, episode: Episode, blocker: Episodes.Blocker?, onCover: () -> Unit, onPeople: () -> Unit) {
    val state by app.studio.state.collectAsState()
    val cover = state.picture(episode.coverId)
    val publishAt = episode.publishAt
    val publishedAt = episode.publishedAt
    PMStack(gap = PMSpaceStep.S4) {
        PMCard(title = Words.Release.CARD) {
            PMStack(gap = PMSpaceStep.S4) {
                PMDescriptionList(
                    items = when {
                        episode.state == EpisodeState.Scheduled && publishAt != null -> listOf(
                            PMDescriptionListItem(Words.Release.GOES_OUT) { PMText(Dates.moment(publishAt)) },
                            PMDescriptionListItem(Words.Release.IN) {
                                PMCountdown(until = publishAt.toString(), label = Words.Release.COUNTDOWN, largestUnit = PMCountdownLargestUnit.Day)
                            },
                        )
                        episode.state == EpisodeState.Published && publishedAt != null -> listOf(
                            PMDescriptionListItem(Words.Release.WENT_OUT) { PMText(Dates.moment(publishedAt)) },
                            PMDescriptionListItem(Words.Release.PLAYS) { PMText(Words.number(episode.plays)) },
                        )
                        else -> listOf(PMDescriptionListItem(Words.Release.GOES_OUT) { PMText(Words.Release.NOT_SCHEDULED) })
                    },
                )
                if (blocker != null && episode.state != EpisodeState.Published) {
                    PMAlert(
                        when (blocker) {
                            Episodes.Blocker.Audio -> Words.Release.BLOCKED_AUDIO
                            Episodes.Blocker.Title -> Words.Release.BLOCKED_TITLE
                        },
                        tone = PMAlertTone.Info,
                    )
                }
            }
        }
        PMCard(title = Words.Release.CHECKLIST) {
            PMStack(gap = PMSpaceStep.S4) {
                PMProgress(value = Episodes.progressOf(episode).toDouble(), label = Words.Release.PROGRESS)
                PMText(Words.Release.done(episode.done.size, Step.entries.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                PMStack(gap = PMSpaceStep.S2) {
                    Step.entries.forEach { step ->
                        PMCheckbox(
                            label = Words.Release.STEPS.getValue(step),
                            checked = if (step in episode.done) PMCheckedState.Checked else PMCheckedState.Unchecked,
                            onCheckedChange = { app.studio.toggleStep(episode.id, step, it == PMCheckedState.Checked) },
                        )
                    }
                }
            }
        }
        PMCard(title = Words.Episode.COVER) {
            PMStack(gap = PMSpaceStep.S3) {
                if (cover == null) {
                    PMText(Words.Episode.NO_COVER, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                } else {
                    PMImage(src = Pictures.src(cover, full = true), alt = cover.alt, aspectRatio = 1.0, fit = PMImageFit.Cover)
                    PMLink(cover.name, href = Href.photo(cover.id), onNavigate = { app.router.show(Tab.Library, Destination.Photo(cover.id)) })
                }
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    PMButton(
                        label = if (cover == null) Words.Episode.COVER_CHOOSE else Words.Episode.COVER_CHANGE,
                        size = PMControlSize.Sm,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = onCover,
                    )
                    if (cover != null) {
                        PMButton(
                            label = Words.Episode.COVER_REMOVE,
                            size = PMControlSize.Sm,
                            appearance = PMButtonAppearance.GhostNeutral,
                            onClick = { app.studio.patchEpisode(episode.id) { it.copy(coverId = null) } },
                        )
                    }
                }
            }
        }
        PMCard(title = Words.Episode.PEOPLE) {
            PMStack(gap = PMSpaceStep.S3) {
                val host = state.person(episode.hostId)
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Episode.HOST) {
                            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                PMAvatar(name = host?.name ?: Words.Shell.SOMEONE, size = PMControlSize.Sm)
                                PMText(host?.name ?: Words.Shell.SOMEONE)
                            }
                        },
                        PMDescriptionListItem(Words.Episode.GUESTS) {
                            PMText(if (episode.guests.isEmpty()) Words.Episode.NO_GUESTS else episode.guests.joinToString(", "))
                        },
                    ),
                )
                PMButton(label = Words.Episode.PEOPLE_CHANGE, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, onClick = onPeople)
            }
        }
    }
}

/** When a scheduled episode goes out: a date and a time, in the phone's time zone. */
@Composable
private fun ScheduleDialog(app: Fernlight, episode: Episode, onClose: () -> Unit, onSave: (java.time.Instant) -> Unit) {
    val zone = ZoneId.systemDefault()
    val now = app.now
    val today = now.atZone(zone).toLocalDate()
    var date by remember {
        mutableStateOf<LocalDate?>(
            episode.publishAt?.atZone(zone)?.toLocalDate()
                // The show goes out on Fridays, so a new date starts on the next one.
                ?: today.with(TemporalAdjusters.next(DayOfWeek.FRIDAY)),
        )
    }
    var time by remember { mutableStateOf<LocalTime?>(episode.publishAt?.atZone(zone)?.toLocalTime() ?: LocalTime.of(7, 0)) }
    var tried by remember { mutableStateOf(false) }
    val at = date?.let { d -> time?.let { t -> d.atTime(t).atZone(zone).toInstant() } }
    val past = at != null && !at.isAfter(now)
    PMDialog(
        title = Words.Release.DIALOG_TITLE,
        description = Words.Release.DIALOG_ABOUT,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Chapters.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Release.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = Words.Release.CONFIRM, appearance = PMButtonAppearance.SolidAccent, onClick = {
                    tried = true
                    if (at != null && !past) onSave(at)
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = Words.Release.DATE, required = true, error = Words.Release.DATE_REQUIRED.takeIf { tried && date == null }) {
                PMDatePicker(
                    value = date?.calendar(),
                    onChange = { date = it?.local() },
                    minValue = today.calendar(),
                    locale = "en-GB",
                    messages = PMDatePickerMessages(
                        previousMonth = Words.Release.PREVIOUS_MONTH,
                        nextMonth = Words.Release.NEXT_MONTH,
                        showCalendar = Words.Release.SHOW_CALENDAR,
                        clear = Words.Release.CLEAR,
                        chooseDate = Words.Release.CHOOSE_DATE,
                    ),
                )
            }
            PMFormField(
                label = Words.Release.TIME,
                description = Words.Release.TIME_HELP,
                required = true,
                error = when {
                    tried && time == null -> Words.Release.TIME_REQUIRED
                    tried && past -> Words.Release.PAST
                    else -> null
                },
            ) {
                PMTimeInput(
                    value = time?.let { PMTime(hour = it.hour.toDouble(), minute = it.minute.toDouble(), second = 0.0, millisecond = 0.0) },
                    onChange = { value -> time = value?.let { LocalTime.of(it.hour.toInt(), it.minute.toInt()) } },
                    locale = "en-GB",
                    hourCycle = PMTimeInputHourCycle.HourCycle24,
                )
            }
            if (at != null && !past) PMText(Words.Release.preview(Dates.moment(at)), tone = PMTextTone.Secondary)
        }
    }
}

/** Any live picture from the library as the episode's cover. */
@Composable
private fun CoverDialog(app: Fernlight, episode: Episode, onClose: () -> Unit) {
    val state by app.studio.state.collectAsState()
    var coverId by remember { mutableStateOf(episode.coverId) }
    val pictures = state.pictures.filter { !it.deleted && it.current.source != Source.Missing }.sortedBy { it.name.lowercase() }
    val cover = state.picture(coverId)
    PMDialog(
        title = Words.Episode.COVER_TITLE,
        description = Words.Episode.COVER_ABOUT,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Chapters.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Episode.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = Words.Episode.COVER_SAVE, appearance = PMButtonAppearance.SolidAccent, disabled = coverId == null, onClick = {
                    app.studio.patchEpisode(episode.id) { it.copy(coverId = coverId) }
                    app.notify(Words.Episode.CHANGED)
                    onClose()
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = Words.Episode.COVER_PICK, description = Words.Episode.COVER_HELP) {
                PMCombobox(
                    options = pictures.map { PMComboboxOption(value = it.id, label = it.name) },
                    value = coverId,
                    onChange = { coverId = it },
                    placeholder = Words.Episode.COVER_PLACEHOLDER,
                    emptyMessage = Words.Episode.COVER_EMPTY,
                    clearable = true,
                )
            }
            if (cover != null) PMImage(src = Pictures.src(cover, full = true), alt = cover.alt, aspectRatio = 16.0 / 9.0, fit = PMImageFit.Cover)
        }
    }
}

/** Who hosts the episode and who its guests are. */
@Composable
private fun PeopleDialog(app: Fernlight, episode: Episode, onClose: () -> Unit) {
    val state by app.studio.state.collectAsState()
    var hostId by remember { mutableStateOf<String?>(episode.hostId) }
    var guests by remember { mutableStateOf(episode.guests) }
    PMDialog(
        title = Words.Episode.PEOPLE_TITLE,
        description = Words.Episode.PEOPLE_ABOUT,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Chapters.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Episode.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = Words.Episode.PEOPLE_SAVE, appearance = PMButtonAppearance.SolidAccent, disabled = hostId == null, onClick = {
                    val host = hostId ?: return@PMButton
                    app.studio.patchEpisode(episode.id) { it.copy(hostId = host, guests = guests) }
                    app.notify(Words.Episode.CHANGED)
                    onClose()
                })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = Words.Episode.HOST, required = true) {
                PMCombobox(
                    options = state.people.map { PMComboboxOption(value = it.id, label = it.name, description = it.role) },
                    value = hostId,
                    onChange = { hostId = it },
                    emptyMessage = Words.Episode.HOST_EMPTY,
                )
            }
            PMFormField(label = Words.Episode.GUESTS, description = Words.Episode.GUESTS_HELP) {
                PMTagInput(
                    value = guests,
                    onChange = { next -> guests = next.map { it.trim() }.filter { it.isNotEmpty() } },
                    placeholder = Words.Episode.GUEST_PLACEHOLDER,
                    removeLabel = Words.Episode::removeGuest,
                    max = 6.0,
                )
            }
        }
    }
}
