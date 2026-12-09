// The acts on conversations, shared by a row's menu, its long press, the
// selection's toolbar and the conversation's toolbar: each changes the store,
// then says what it did with Undo. Snooze, label and delete-for-good ask first,
// in a sheet the frame draws over every screen.

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMenuLeafEntry
import dev.polymorph.ui.PMMenuSubmenuEntry
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTime
import dev.polymorph.ui.PMTimeInput
import dev.polymorph.ui.PMToolbarCommand
import dev.polymorph.ui.PMToolbarItem
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** A question the frame asks before an act. */
sealed interface Sheet {
    data class Snooze(val ids: Set<String>) : Sheet
    data class Labels(val ids: Set<String>) : Sheet
    data class Forever(val ids: Set<String>) : Sheet
    data object EmptyTrash : Sheet
}

class Acts(private val app: Sorrel) {
    private val store get() = app.store
    private val mutableSheet = MutableStateFlow<Sheet?>(null)
    val sheet: StateFlow<Sheet?> = mutableSheet.asStateFlow()

    /** Told after an act takes conversations out of the view, so a conversation screen can move on. */
    var onLeave: (Set<String>) -> Unit = {}

    fun ask(sheet: Sheet?) {
        mutableSheet.value = sheet
    }

    private fun conversations(ids: Set<String>) = store.state.value.conversations.filter { it.id in ids }

    private fun leaving(ids: Set<String>, act: () -> Unit) {
        act()
        onLeave(ids)
    }

    fun archive(ids: Set<String>) = leaving(ids) {
        store.triage(ids, Change.Move(Place.Archive))
        app.undoable(Words.Done.archived(ids.size))
    }

    fun toInbox(ids: Set<String>) = leaving(ids) {
        store.triage(ids, Change.Move(Place.Inbox))
        app.undoable(Words.Done.toInbox(ids.size))
    }

    fun trash(ids: Set<String>) = leaving(ids) {
        store.triage(ids, Change.Move(Place.Trash))
        app.undoable(Words.Done.trashed(ids.size))
    }

    fun read(ids: Set<String>, read: Boolean) {
        store.triage(ids, Change.Read(read))
        app.undoable(if (read) Words.Done.read(ids.size) else Words.Done.unread(ids.size))
    }

    fun star(ids: Set<String>, starred: Boolean) {
        store.triage(ids, Change.Star(starred))
        app.undoable(if (starred) Words.Done.starred(ids.size) else Words.Done.unstarred(ids.size))
    }

    fun snooze(ids: Set<String>, until: Long) = leaving(ids) {
        store.triage(ids, Change.Snooze(until))
        app.undoable(Words.Done.snoozed(ids.size, store.whenText.ahead(until)))
    }

    fun unsnooze(ids: Set<String>) {
        store.triage(ids, Change.Snooze(null))
        app.undoable(Words.Done.UNSNOOZED)
    }

    fun label(ids: Set<String>, labelId: String, on: Boolean) {
        val name = store.state.value.labels.firstOrNull { it.id == labelId }?.name ?: return
        store.triage(ids, Change.Labelling(labelId, on))
        app.undoable(if (on) Words.Done.labelled(ids.size, name) else Words.Done.unlabelled(ids.size, name))
    }

    fun forever(ids: Set<String>) = leaving(ids) {
        store.purge(ids)
        app.notify(Words.Done.purged(ids.size))
    }

    /** Every command for some conversations, in the order a menu lists them. */
    fun entries(ids: Set<String>, select: (() -> Unit)? = null): List<PMMenuEntry> {
        val held = conversations(ids)
        if (held.isEmpty()) return emptyList()
        val now = store.now
        val allTrash = held.all { it.place == Place.Trash }
        val unread = held.any(Mailbox::isUnread)
        val starred = held.all { it.starred }
        val snoozed = held.all { Mailbox.isSnoozed(it, now) }
        fun item(label: String, icon: PMIconRole, tone: PMMenuItemEntryTone? = null, act: () -> Unit) =
            PMMenuEntry.Item(PMMenuItemEntry(label = label, icon = icon, tone = tone, onSelect = act))
        fun leaf(label: String, act: () -> Unit) = PMMenuLeafEntry.Item(PMMenuItemEntry(label = label, onSelect = act))
        return buildList {
            select?.let { add(item(Words.Rows.SELECT, PMIconRole.Confirm, act = it)) }
            if (held.any { it.place == Place.Inbox } && !allTrash) add(item(Words.Act.ARCHIVE, PMIconRole.Archive) { archive(ids) })
            if (held.any { it.place != Place.Inbox }) add(item(if (allTrash) Words.Act.RESTORE else Words.Act.TO_INBOX, PMIconRole.Inbox) { toInbox(ids) })
            add(item(if (unread) Words.Act.READ else Words.Act.UNREAD, PMIconRole.Mail) { read(ids, unread) })
            add(item(if (starred) Words.Act.UNSTAR else Words.Act.STAR, PMIconRole.Favorite) { star(ids, !starred) })
            if (!allTrash) {
                add(
                    if (snoozed) item(Words.Act.UNSNOOZE, PMIconRole.Time) { unsnooze(ids) }
                    else item(Words.Act.SNOOZE, PMIconRole.Time) { ask(Sheet.Snooze(ids)) },
                )
                add(item(Words.Act.LABEL, PMIconRole.Tag) { ask(Sheet.Labels(ids)) })
            }
            add(
                PMMenuEntry.Submenu(
                    PMMenuSubmenuEntry(
                        label = Words.Act.MOVE,
                        icon = PMIconRole.Folder,
                        items = Place.entries.filter { place -> held.any { it.place != place } }.map { place ->
                            leaf(Words.place(place)) {
                                when (place) {
                                    Place.Inbox -> toInbox(ids)
                                    Place.Archive -> archive(ids)
                                    Place.Trash -> trash(ids)
                                }
                            }
                        },
                    ),
                ),
            )
            add(PMMenuEntry.Separator)
            if (allTrash) {
                add(item(Words.Act.FOREVER, PMIconRole.Delete, PMMenuItemEntryTone.Danger) { ask(Sheet.Forever(ids)) })
            } else {
                add(item(Words.Act.REMOVE, PMIconRole.Delete, PMMenuItemEntryTone.Danger) { trash(ids) })
            }
        }
    }

    /** The commands a toolbar shows, with the rest under its overflow. */
    fun toolbar(ids: Set<String>): List<PMToolbarItem> {
        val held = conversations(ids)
        if (held.isEmpty()) return emptyList()
        val allTrash = held.all { it.place == Place.Trash }
        val unread = held.any(Mailbox::isUnread)
        val starred = held.all { it.starred }
        val snoozed = held.all { Mailbox.isSnoozed(it, store.now) }
        fun command(id: String, label: String, icon: PMIconRole, pressed: Boolean? = null, act: () -> Unit) =
            PMToolbarItem.Item(PMToolbarCommand(id = id, label = label, icon = icon, pressed = pressed, onSelect = act))
        return buildList {
            if (allTrash) {
                add(command("restore", Words.Act.RESTORE, PMIconRole.Inbox) { toInbox(ids) })
                add(command("forever", Words.Act.FOREVER, PMIconRole.Delete) { ask(Sheet.Forever(ids)) })
            } else {
                if (held.any { it.place == Place.Inbox }) add(command("archive", Words.Act.ARCHIVE, PMIconRole.Archive) { archive(ids) })
                else add(command("inbox", Words.Act.TO_INBOX, PMIconRole.Inbox) { toInbox(ids) })
                add(command("delete", Words.Act.REMOVE, PMIconRole.Delete) { trash(ids) })
            }
            add(command("read", if (unread) Words.Act.READ else Words.Act.UNREAD, PMIconRole.Mail) { read(ids, unread) })
            add(command("star", Words.Act.STAR, PMIconRole.Favorite, pressed = starred) { star(ids, !starred) })
            if (!allTrash) {
                add(
                    if (snoozed) command("snooze", Words.Act.UNSNOOZE, PMIconRole.Time) { unsnooze(ids) }
                    else command("snooze", Words.Act.SNOOZE, PMIconRole.Time) { ask(Sheet.Snooze(ids)) },
                )
                add(command("label", Words.Act.LABEL, PMIconRole.Tag) { ask(Sheet.Labels(ids)) })
            }
        }
    }
}

/** The sheet open over the frame, if any. */
@Composable
fun Sheets(app: Sorrel) {
    val sheet by app.acts.sheet.collectAsState()
    val state by app.store.state.collectAsState()
    when (val open = sheet) {
        is Sheet.Snooze -> SnoozeSheet(app, open.ids)
        is Sheet.Labels -> {
            val held = state.conversations.filter { it.id in open.ids }
            val subject = held.singleOrNull()?.subject
            PMDrawer(
                title = subject?.let(Words.Labelling::of) ?: Words.Labelling.TITLE,
                open = true,
                onOpenChange = { if (!it) app.acts.ask(null) },
                footer = { PMButton(label = Words.Labelling.DONE, onClick = { app.acts.ask(null) }) },
            ) {
                if (state.labels.isEmpty()) {
                    PMText(Words.Labelling.NONE, tone = PMTextTone.Secondary)
                } else {
                    PMCheckboxGroup(
                        options = state.labels.map { PMCheckboxGroupOption(value = it.id, label = it.name) },
                        value = state.labels.filter { label -> held.isNotEmpty() && held.all { label.id in it.labels } }.map { it.id },
                        onChange = { next ->
                            val before = state.labels.filter { label -> held.all { label.id in it.labels } }.map { it.id }
                            (next - before.toSet()).forEach { app.acts.label(open.ids, it, true) }
                            (before - next.toSet()).forEach { app.acts.label(open.ids, it, false) }
                        },
                        ariaLabel = Words.Labelling.TITLE,
                    )
                }
            }
        }
        is Sheet.Forever -> PMConfirmDialog(
            title = Words.Forever.title(open.ids.size),
            description = Words.Forever.DESCRIPTION,
            confirmLabel = Words.Forever.CONFIRM,
            cancelLabel = Words.Forever.CANCEL,
            tone = PMConfirmDialogTone.Danger,
            open = true,
            onOpenChange = { if (!it) app.acts.ask(null) },
            onConfirm = {
                app.acts.ask(null)
                app.acts.forever(open.ids)
            },
        )
        Sheet.EmptyTrash -> {
            val trash = Mailbox.conversationsIn(state.conversations, View.Of(Folder.Trash), state.now).map { it.id }.toSet()
            PMConfirmDialog(
                title = Words.Forever.EMPTY_TITLE,
                description = Words.Forever.emptyDescription(trash.size),
                confirmLabel = Words.Forever.EMPTY_CONFIRM,
                cancelLabel = Words.Forever.CANCEL,
                tone = PMConfirmDialogTone.Danger,
                open = true,
                onOpenChange = { if (!it) app.acts.ask(null) },
                onConfirm = {
                    app.acts.ask(null)
                    app.acts.forever(trash)
                },
            )
        }
        null -> Unit
    }
}

/** When a snooze ends, or when a message leaves: the presets, or a date and a time. */
@Composable
fun WhenSheet(
    app: Sorrel,
    title: String,
    presetLabel: (PresetId) -> String,
    customLabel: String,
    applyLabel: String,
    onPick: (Long) -> Unit,
    onClose: () -> Unit,
) {
    val whenText = app.store.whenText
    val now = app.store.now
    var date by remember { mutableStateOf<LocalDate?>(null) }
    var time by remember { mutableStateOf<LocalTime?>(LocalTime.of(8, 0)) }
    var past by remember { mutableStateOf(false) }
    PMDrawer(
        title = title,
        open = true,
        onOpenChange = { if (!it) onClose() },
        footer = {
            PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End) {
                PMButton(label = Words.Snooze.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = applyLabel,
                    onClick = {
                        val picked = date?.let { day -> time?.let { whenText.instantOf(day, it, app.store.now) } }
                        if (picked == null) past = true else onPick(picked)
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMStack(gap = PMSpaceStep.S2) {
                whenText.presets(now).forEach { preset ->
                    PMButton(
                        label = "${presetLabel(preset.id)} · ${whenText.ahead(preset.at)}",
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Time,
                        onClick = { onPick(preset.at) },
                    )
                }
            }
            PMSeparator(label = customLabel)
            PMFormField(label = Words.Snooze.DATE, error = Words.Snooze.PAST.takeIf { past }) {
                PMDatePicker(
                    value = date?.let { PMCalendarDate(it.year.toDouble(), it.monthValue.toDouble(), it.dayOfMonth.toDouble()) },
                    onChange = {
                        past = false
                        date = it?.let { picked -> LocalDate.of(picked.year.toInt(), picked.month.toInt(), picked.day.toInt()) }
                    },
                    minValue = whenText.date(now).let { PMCalendarDate(it.year.toDouble(), it.monthValue.toDouble(), it.dayOfMonth.toDouble()) },
                )
            }
            PMFormField(label = Words.Snooze.TIME) {
                PMTimeInput(
                    value = time?.let { PMTime(it.hour.toDouble(), it.minute.toDouble(), 0.0, 0.0) },
                    onChange = {
                        past = false
                        time = it?.let { picked -> LocalTime.of(picked.hour.toInt(), picked.minute.toInt()) }
                    },
                )
            }
        }
    }
}

@Composable
private fun SnoozeSheet(app: Sorrel, ids: Set<String>) {
    WhenSheet(
        app = app,
        title = Words.Snooze.TITLE,
        presetLabel = Words.Snooze::preset,
        customLabel = Words.Snooze.CUSTOM,
        applyLabel = Words.Snooze.APPLY,
        onPick = {
            app.acts.ask(null)
            app.acts.snooze(ids, it)
        },
        onClose = { app.acts.ask(null) },
    )
}
