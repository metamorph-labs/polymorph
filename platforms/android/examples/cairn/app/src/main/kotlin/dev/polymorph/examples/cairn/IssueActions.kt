// What a person can do to one issue or to several at once, shared by Issues,
// an issue's page and the board: the menu of changes, and the two dialogs it
// opens, delete with its confirmation and add labels. Every change says what it
// did, with the way to undo it.

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMenuLeafEntry
import dev.polymorph.ui.PMMenuSubmenuEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** Makes a change to the issues named and says so, with Undo. */
fun Cairn.change(ids: List<String>, change: Change, label: String) {
    if (ids.isEmpty()) return
    tracker.edit(ids, listOf(change), label)
    changed(label)
}

private fun leaf(label: String, icon: PMIconRole? = null, onSelect: () -> Unit) =
    PMMenuLeafEntry.Item(PMMenuItemEntry(label = label, icon = icon, onSelect = onSelect))

private fun item(label: String, icon: PMIconRole? = null, tone: PMMenuItemEntryTone? = null, onSelect: () -> Unit) =
    PMMenuEntry.Item(PMMenuItemEntry(label = label, icon = icon, tone = tone, onSelect = onSelect))

fun statusEntries(app: Cairn, ids: List<String>): List<PMMenuLeafEntry> = Status.entries.map { status ->
    leaf(Words.status(status)) { app.change(ids, Change.ToStatus(status), Words.Said.status(ids, Words.status(status))) }
}

fun priorityEntries(app: Cairn, ids: List<String>): List<PMMenuLeafEntry> = Priority.entries.map { priority ->
    leaf(Words.priority(priority)) { app.change(ids, Change.ToPriority(priority), Words.Said.priority(ids, Words.priority(priority))) }
}

/** The people an issue may go to: the signed-in person first, then no one, then the team. */
fun assignEntries(app: Cairn, ids: List<String>): List<PMMenuLeafEntry> {
    val state = app.tracker.state.value
    val me = state.me
    return buildList {
        if (me != null) add(leaf(Words.IssueMenu.ME) { app.change(ids, Change.Assign(me.id), Words.Said.assigned(ids, me.name)) })
        add(leaf(Words.IssueMenu.NO_ONE) { app.change(ids, Change.Assign(null), Words.Said.unassigned(ids)) })
        add(PMMenuLeafEntry.Separator)
        state.people.filter { it.id != me?.id }.forEach { person ->
            add(leaf(person.name) { app.change(ids, Change.Assign(person.id), Words.Said.assigned(ids, person.name)) })
        }
    }
}

fun cycleEntries(app: Cairn, ids: List<String>): List<PMMenuLeafEntry> {
    val open = app.seed.cycles.filter { Logic.phase(it, app.today) != Logic.Phase.Past }
    return open.map { cycle ->
        leaf(cycle.name) { app.change(ids, Change.ToCycle(cycle.id), Words.Said.cycle(ids, cycle.name)) }
    } + leaf(Words.IssueMenu.NO_CYCLE) { app.change(ids, Change.ToCycle(null), Words.Said.noCycle(ids)) }
}

/**
 * The menu of changes for the issues named. `onLabels` and `onDelete` open the dialogs; a single
 * issue can also be duplicated, which opens the copy.
 */
fun issueMenu(app: Cairn, ids: List<String>, onLabels: () -> Unit, onDelete: () -> Unit, onDuplicated: ((String) -> Unit)? = null): List<PMMenuEntry> = buildList {
    add(PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.IssueMenu.STATUS, icon = PMIconRole.Indeterminate, items = statusEntries(app, ids))))
    add(PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.IssueMenu.PRIORITY, icon = PMIconRole.Up, items = priorityEntries(app, ids))))
    add(PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.IssueMenu.ASSIGN, icon = PMIconRole.User, items = assignEntries(app, ids))))
    add(PMMenuEntry.Submenu(PMMenuSubmenuEntry(label = Words.IssueMenu.CYCLE, icon = PMIconRole.Calendar, items = cycleEntries(app, ids))))
    add(item(Words.IssueMenu.ADD_LABELS, PMIconRole.Tag, onSelect = onLabels))
    if (ids.size == 1 && onDuplicated != null) {
        add(
            item(Words.IssueMenu.DUPLICATE, PMIconRole.Duplicate) {
                app.tracker.duplicate(ids.first())?.let { id ->
                    app.changed(Words.Said.duplicated(id))
                    onDuplicated(id)
                }
            },
        )
    }
    add(PMMenuEntry.Separator)
    add(item(Words.IssueMenu.DELETE, PMIconRole.Delete, PMMenuItemEntryTone.Danger, onSelect = onDelete))
}

/** Asks before deleting the issues named, and deletes them with Undo. */
@Composable
fun DeleteIssues(app: Cairn, ids: List<String>, open: Boolean, onOpenChange: (Boolean) -> Unit, onDeleted: () -> Unit = {}) {
    if (ids.isEmpty()) return
    PMConfirmDialog(
        title = Words.DeleteDialog.title(ids),
        description = Words.DeleteDialog.body(ids.size),
        confirmLabel = Words.DeleteDialog.confirm(ids.size),
        cancelLabel = Words.DeleteDialog.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = open,
        onOpenChange = onOpenChange,
        onConfirm = {
            onOpenChange(false)
            val label = Words.Said.deleted(ids)
            app.tracker.delete(ids, label)
            app.changed(label)
            onDeleted()
        },
    )
}

/** Adds labels to what each of the issues named already has. */
@Composable
fun AddLabels(app: Cairn, ids: List<String>, open: Boolean, onOpenChange: (Boolean) -> Unit) {
    var labels by remember(open) { mutableStateOf(emptyList<String>()) }
    fun close() = onOpenChange(false)
    PMDialog(
        title = Words.LabelsDialog.title(ids),
        description = Words.LabelsDialog.BODY,
        open = open,
        onOpenChange = onOpenChange,
        closeLabel = Words.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.LabelsDialog.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = ::close)
                PMButton(
                    label = Words.LabelsDialog.CONFIRM,
                    appearance = PMButtonAppearance.SolidAccent,
                    type = PMButtonType.Submit,
                    disabled = labels.isEmpty(),
                    onClick = {
                        close()
                        app.change(ids, Change.AddLabels(labels), Words.Said.labels(ids))
                    },
                )
            }
        },
    ) {
        PMFormField(label = Words.LabelsDialog.FIELD) {
            PMTagInput(
                value = labels,
                onChange = { next -> labels = next.map(Logic::cleanLabel).filter { it.isNotEmpty() }.distinct() },
            )
        }
        val state by app.tracker.state.collectAsState()
        val inUse = Logic.labelsInUse(state.issues).take(8)
        if (inUse.isNotEmpty()) PMText(tone = PMTextTone.Secondary) { Text(Words.Issue.labelsInUse(inUse.joinToString(", "))) }
    }
}
