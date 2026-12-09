// The dialogs more than one screen opens: a report's details (`parts/ReportDetailsDialog.tsx`),
// which saves a new report, saves a copy and edits a saved one, and an annotation
// (`parts/AnnotationDialog.tsx`), which the report screen and Annotations both open.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTreeItem
import dev.polymorph.ui.PMTreeSelect

fun treeItems(nodes: List<FolderNode>): List<PMTreeItem> =
    nodes.map { PMTreeItem(id = it.id, label = it.label, children = it.children.takeIf(List<FolderNode>::isNotEmpty)?.let(::treeItems)) }

/**
 * A report's name, what it answers, its folder and its tags. A folder can be added here, inside
 * the one chosen.
 */
@Composable
fun DetailsDialog(
    store: TidemarkStore,
    session: Session,
    title: String,
    submitLabel: String,
    initial: ReportDetails,
    /** The report being described, so its own name is not taken. */
    reportId: String?,
    onSave: (ReportDetails) -> Unit,
    onClose: () -> Unit,
) {
    val words = Words.Details
    val state = session.state
    var name by rememberSaveable { mutableStateOf(initial.name) }
    var description by rememberSaveable { mutableStateOf(initial.description) }
    var folderId by rememberSaveable { mutableStateOf(initial.folderId) }
    var tags by rememberSaveable { mutableStateOf(initial.tags) }
    var tried by rememberSaveable { mutableStateOf(false) }
    var adding by rememberSaveable { mutableStateOf(false) }
    var folderName by rememberSaveable { mutableStateOf("") }
    val trimmed = name.trim()
    val taken = state.reports.any { it.id != reportId && it.name.equals(trimmed, ignoreCase = true) }
    val error = when {
        trimmed.isEmpty() -> words.NAME_ERROR
        taken -> words.NAME_TAKEN
        else -> null
    }
    val save = {
        tried = true
        if (error == null) onSave(ReportDetails(trimmed, description.trim(), folderId, tags))
    }
    val addFolder = {
        val label = folderName.trim()
        if (label.isNotEmpty()) {
            val id = store.nextId("f")
            store.dispatch(Action.AddFolder(id, label, folderId))
            folderId = id
            folderName = ""
            adding = false
            store.notify(words.folderAdded(label))
        }
    }
    PMDialog(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = title,
        description = words.DESCRIPTION,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = words.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = submitLabel, appearance = PMButtonAppearance.SolidAccent, onClick = save)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = words.NAME, error = if (tried) error else null, required = true) {
                PMInput(value = name, onChange = { name = it }, placeholder = words.NAME_PLACEHOLDER, maxLength = 80.0)
            }
            PMFormField(label = words.ABOUT) {
                PMTextarea(value = description, onChange = { description = it }, rows = 2.0, placeholder = words.ABOUT_PLACEHOLDER, maxLength = 200.0)
            }
            PMFormField(label = words.FOLDER) {
                PMTreeSelect(
                    label = words.FOLDER,
                    items = treeItems(folderTree(state.folders)),
                    value = folderId,
                    onChange = { folderId = it },
                    emptyOption = words.NO_FOLDER,
                    valueLabel = folderId?.let { folderPath(state.folders, it) },
                )
            }
            if (adding) {
                PMStack(gap = PMSpaceStep.S2) {
                    PMFormField(
                        label = words.NEW_FOLDER_NAME,
                        description = if (folderId == null) words.NEW_FOLDER_TOP else words.newFolderIn(folderPath(state.folders, folderId)),
                    ) {
                        PMInput(value = folderName, onChange = { folderName = it }, maxLength = 40.0)
                    }
                    PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                        PMButton(label = words.CANCEL, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, onClick = { adding = false })
                        PMButton(
                            label = words.ADD_FOLDER,
                            appearance = PMButtonAppearance.SoftAccent,
                            size = PMControlSize.Sm,
                            disabled = folderName.isBlank(),
                            onClick = addFolder,
                        )
                    }
                }
            } else {
                PMInline {
                    PMButton(label = words.NEW_FOLDER, icon = PMIconRole.Add, appearance = PMButtonAppearance.GhostAccent, size = PMControlSize.Sm, onClick = { adding = true })
                }
            }
            PMFormField(label = words.TAGS, description = words.TAGS_HELP) {
                PMTagInput(value = tags, onChange = { tags = it }, max = 6.0, removeLabel = words::removeTag)
            }
        }
    }
}

/** A date, a few words and a kind. Saved, the date shows on every trend that covers it. */
@Composable
fun AnnotationDialog(store: TidemarkStore, session: Session, annotation: Annotation?, onClose: () -> Unit) {
    val words = Words.Annotate
    val data = session.data
    val preferences = session.state.settings.preferences
    var day by rememberSaveable { mutableStateOf<String?>(annotation?.date ?: Time.isoOfDay(data.lastDay)) }
    var label by rememberSaveable { mutableStateOf(annotation?.label ?: "") }
    var kind by rememberSaveable { mutableStateOf(annotation?.kind ?: AnnotationKind.Note) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val dateError = if (day == null) words.DATE_ERROR else null
    val labelError = if (label.isBlank()) words.LABEL_ERROR else null
    val save = {
        tried = true
        val date = day
        if (date != null && labelError == null) {
            store.dispatch(Action.SaveAnnotation(Annotation(annotation?.id ?: store.nextId("n"), date, label.trim(), kind)))
            store.notify(if (annotation == null) words.saved(label.trim()) else words.CHANGED)
            onClose()
        }
    }
    PMDialog(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = if (annotation == null) words.NEW_TITLE else words.EDIT_TITLE,
        description = words.DESCRIPTION,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = words.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = if (annotation == null) words.ADD else words.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = save)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = words.DATE, error = if (tried) dateError else null, required = true) {
                PMDatePicker(
                    value = day?.let { Time.dayOfIso(it) }?.let(::calendarDate),
                    onChange = { day = it?.iso() },
                    minValue = calendarDate(data.firstDay),
                    maxValue = calendarDate(data.lastDay + 1),
                    firstDayOfWeek = preferences.weekStart.firstDayOfWeek(),
                    locale = preferences.locale.value,
                )
            }
            PMFormField(label = words.LABEL, description = words.LABEL_HELP, error = if (tried) labelError else null, required = true) {
                PMInput(value = label, onChange = { label = it }, placeholder = words.LABEL_PLACEHOLDER, maxLength = 28.0)
            }
            PMFormField(label = words.KIND) {
                PMRadioGroup(
                    options = AnnotationKind.entries.map { PMRadioOption(value = it.value, label = Words.annotationKind(it)) },
                    value = kind.value,
                    onChange = { value -> keyOf<AnnotationKind>(value)?.let { kind = it } },
                )
            }
        }
    }
}

/** A line of secondary text, the size a note under a control takes. */
@Composable
fun Note(text: String) {
    PMText(text = text, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
}
