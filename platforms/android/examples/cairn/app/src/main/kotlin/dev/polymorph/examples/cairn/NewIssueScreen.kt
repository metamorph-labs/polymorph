// Emitted from a screen spec (`polymorph-screen/1`): `NewIssueScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.cairn

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTreeItem
import dev.polymorph.ui.PMTreeSelect

/** What `NewIssueScreen` shows. `loadStatus` says which of the four load states it is in. */
data class NewIssueModel(
    val loadStatus: PMLoadStatus,
    /** Names the template the form started from. */
    val title: String,
    val description: String,
    /** The form's words. */
    val words: NewIssueWords,
    val errorsTitle: String,
    /** What stops the draft, after a refused submit; empty before. */
    val errors: List<PMErrorSummaryError>,
    /** The form opened on a draft left earlier. */
    val restored: Boolean,
    val titleText: String,
    val titleError: String?,
    val projectId: String?,
    val projectError: String?,
    val projectOptions: List<PMSelectOptionEntry>,
    val status: String,
    val statusOptions: List<PMSelectOptionEntry>,
    val priority: String,
    val priorityOptions: List<PMSelectOptionEntry>,
    val assigneeId: String?,
    val people: List<PMComboboxOption>,
    val descriptionText: String,
    val labels: List<String>,
    val estimate: Double?,
    val due: PMCalendarDate?,
    val dueError: String?,
    val cycleId: String?,
    val cycleOptions: List<PMSelectOptionEntry>,
    val componentId: String?,
    /** The chosen project's component tree. */
    val components: List<PMTreeItem>,
    val hasComponents: Boolean,
    val discardOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `NewIssueModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `NewIssueScreen`, one function per action. */
interface NewIssueActions {
    /** Leaves the form; asks first when something has been written. */
    fun onBack()
    /** Creates the issue, or shows what stops it. */
    fun onSubmit()
    fun onDiscardAsk()
    fun onTitleChange(value: String)
    fun onProjectChange(value: String?)
    fun onStatusChange(value: String?)
    fun onPriorityChange(value: String?)
    fun onAssigneeChange(value: String?)
    fun onDescriptionChange(value: String)
    fun onLabelsChange(value: List<String>)
    fun onEstimateChange(value: Double?)
    fun onDueChange(value: PMCalendarDate?)
    fun onCycleChange(value: String?)
    fun onComponentChange(value: String?)
    fun onDiscardOpenChange(open: Boolean)
    /** Throws the draft away and leaves. */
    fun onDiscard()
}

/**
 * The whole new-issue form: what the work is, then who, when and where it belongs. It keeps its
 * draft until the issue is created or discarded.
 */
@Composable
fun NewIssueScreen(model: NewIssueModel, actions: NewIssueActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.title,
        actions = {
            PMButton(
                label = model.words.discard,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = actions::onDiscardAsk,
            )
            PMButton(
                label = model.words.submit,
                appearance = PMButtonAppearance.SolidAccent,
                type = PMButtonType.Submit,
                onClick = actions::onSubmit,
            )
        },
        description = model.description,
        backLabel = model.words.back,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        PMErrorSummary(title = model.errorsTitle, errors = model.errors)
        if (model.restored) {
            PMAlert(tone = PMAlertTone.Info) { Text(model.words.restored) }
        }
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.title,
                    error = model.titleError,
                    required = true,
                    id = "title",
                ) {
                    PMInput(
                        value = model.titleText,
                        onChange = actions::onTitleChange,
                        placeholder = model.words.titlePlaceholder,
                        maxLength = 200.0,
                    )
                }
                PMFormField(
                    label = model.words.project,
                    error = model.projectError,
                    required = true,
                    id = "project",
                ) {
                    PMSelect(
                        options = model.projectOptions,
                        placeholder = model.words.projectPlaceholder,
                        value = model.projectId,
                        onChange = actions::onProjectChange,
                    )
                }
                PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S4) {
                    PMFormField(label = model.words.status) {
                        PMSelect(
                            options = model.statusOptions,
                            value = model.status,
                            onChange = actions::onStatusChange,
                        )
                    }
                    PMFormField(label = model.words.priority) {
                        PMSelect(
                            options = model.priorityOptions,
                            value = model.priority,
                            onChange = actions::onPriorityChange,
                        )
                    }
                }
                PMFormField(label = model.words.assignee) {
                    PMCombobox(
                        options = model.people,
                        value = model.assigneeId,
                        onChange = actions::onAssigneeChange,
                        emptyMessage = model.words.noPeople,
                        clearable = true,
                        placeholder = model.words.assigneePlaceholder,
                    )
                }
                PMFormField(
                    label = model.words.description,
                    description = model.words.descriptionHint,
                ) {
                    PMTextarea(
                        rows = 6.0,
                        value = model.descriptionText,
                        onChange = actions::onDescriptionChange,
                        autosize = true,
                    )
                }
            }
        }
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(label = model.words.labels, description = model.words.labelsHint) {
                    PMTagInput(value = model.labels, onChange = actions::onLabelsChange)
                }
                PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S4) {
                    PMFormField(label = model.words.estimate) {
                        PMNumberInput(
                            value = model.estimate,
                            onChange = actions::onEstimateChange,
                            min = 0.0,
                            max = 40.0,
                            step = 1.0,
                            suffix = model.words.estimateSuffix,
                        )
                    }
                    PMFormField(label = model.words.due, error = model.dueError, id = "due") {
                        PMDatePicker(
                            value = model.due,
                            onChange = actions::onDueChange,
                            clearable = true,
                        )
                    }
                }
                PMFormField(label = model.words.cycle) {
                    PMSelect(
                        options = model.cycleOptions,
                        emptyOption = model.words.noCycle,
                        value = model.cycleId,
                        onChange = actions::onCycleChange,
                    )
                }
                if (model.hasComponents) {
                    PMFormField(label = model.words.component) {
                        PMTreeSelect(
                            label = model.words.componentTree,
                            items = model.components,
                            value = model.componentId,
                            onChange = actions::onComponentChange,
                            emptyOption = model.words.noComponent,
                        )
                    }
                } else {
                    PMFormField(label = model.words.component) {
                        PMText(tone = PMTextTone.Secondary) { Text(model.words.chooseProjectFirst) }
                    }
                }
            }
        }
        PMConfirmDialog(
            title = model.words.discardTitle,
            confirmLabel = model.words.discardConfirm,
            onConfirm = actions::onDiscard,
            description = model.words.discardBody,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.discardCancel,
            open = model.discardOpen,
            onOpenChange = actions::onDiscardOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object NewIssueInert : NewIssueActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onDiscardAsk() {}
    override fun onTitleChange(value: String) {}
    override fun onProjectChange(value: String?) {}
    override fun onStatusChange(value: String?) {}
    override fun onPriorityChange(value: String?) {}
    override fun onAssigneeChange(value: String?) {}
    override fun onDescriptionChange(value: String) {}
    override fun onLabelsChange(value: List<String>) {}
    override fun onEstimateChange(value: Double?) {}
    override fun onDueChange(value: PMCalendarDate?) {}
    override fun onCycleChange(value: String?) {}
    override fun onComponentChange(value: String?) {}
    override fun onDiscardOpenChange(open: Boolean) {}
    override fun onDiscard() {}
}
