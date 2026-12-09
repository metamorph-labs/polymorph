// Emitted from a screen spec (`polymorph-screen/1`): `FiltersScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch

/** What `FiltersScreen` shows. `loadStatus` says which of the four load states it is in. */
data class FiltersModel(
    val loadStatus: PMLoadStatus,
    val words: FilterSettingsWords,
    val backLabel: String,
    val emptyState: PMEmptyStateProps,
    val filters: List<FilterRow>,
    val editOpen: Boolean,
    val editTitle: String,
    val editDescription: String,
    val saveLabel: String,
    val name: String,
    val nameError: String?,
    val field: String?,
    val fieldOptions: List<PMSelectOptionEntry>,
    val text: String,
    val textError: String?,
    val action: String?,
    val actionOptions: List<PMSelectOptionEntry>,
    /** Whether the action applies a label, so the label is asked for. */
    val labelling: Boolean,
    val label: String?,
    val labelOptions: List<PMSelectOptionEntry>,
    val labelError: String?,
    val deleteOpen: Boolean,
    val deleteTitle: String,
) {
    /**
     * The app extends it with values of its own: `FiltersModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `FiltersScreen`, one function per action. */
interface FiltersActions {
    fun onBack()
    fun onRetry()
    fun onAdd()
    fun onRun()
    fun onEnabledChange(id: String, next: Boolean)
    fun onEditOpenChange(open: Boolean)
    fun onCancel()
    fun onNameChange(value: String)
    fun onFieldChange(value: String?)
    fun onTextChange(value: String)
    fun onActionChange(value: String?)
    fun onLabelChange(value: String?)
    fun onSave()
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The rules that sort new mail: each one on or off, a sheet to make or change one, running them on
 * the inbox, and deleting one after a question.
 */
@Composable
fun FiltersScreen(model: FiltersModel, actions: FiltersActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.words.DESCRIPTION,
        actions = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = model.words.ADD, icon = PMIconRole.Add, onClick = actions::onAdd)
                PMButton(
                    label = model.words.RUN,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    icon = PMIconRole.Run,
                    onClick = actions::onRun,
                )
            }
        },
        backLabel = model.backLabel,
        onBack = actions::onBack,
    ) {
        PMList(label = model.words.LIST) {
            model.filters.forEach { filter ->
                key(filter.id) {
                    PMListItem(
                        title = filter.name,
                        description = filter.rule,
                        leading = {
                            PMSwitch(
                                checked = filter.enabled,
                                onCheckedChange = { next -> actions.onEnabledChange(filter.id, next) },
                                ariaLabel = filter.enabledLabel,
                            )
                        },
                        trailing = {
                            PMMenu(
                                trigger = {
                                    PMButton(
                                        label = filter.menuLabel,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        icon = PMIconRole.Overflow,
                                        iconOnly = true,
                                    )
                                },
                                items = filter.menu,
                            )
                        },
                    )
                }
            }
        }
        PMDrawer(
            title = model.editTitle,
            side = PMDrawerSide.Bottom,
            open = model.editOpen,
            onOpenChange = actions::onEditOpenChange,
            description = model.editDescription,
            footer = {
                PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End) {
                    PMButton(
                        label = model.words.CANCEL,
                        appearance = PMButtonAppearance.GhostNeutral,
                        onClick = actions::onCancel,
                    )
                    PMButton(label = model.saveLabel, onClick = actions::onSave)
                }
            },
        ) {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = model.words.NAME, error = model.nameError, required = true) {
                    PMInput(
                        value = model.name,
                        onChange = actions::onNameChange,
                        placeholder = model.words.NAME_PLACEHOLDER,
                    )
                }
                PMFormField(label = model.words.FIELD) {
                    PMSelect(
                        options = model.fieldOptions,
                        value = model.field,
                        onChange = actions::onFieldChange,
                    )
                }
                PMFormField(
                    label = model.words.TEXT,
                    description = model.words.TEXT_HELP,
                    error = model.textError,
                    required = true,
                ) {
                    PMInput(
                        value = model.text,
                        onChange = actions::onTextChange,
                        placeholder = model.words.TEXT_PLACEHOLDER,
                    )
                }
                PMFormField(label = model.words.ACTION) {
                    PMSelect(
                        options = model.actionOptions,
                        value = model.action,
                        onChange = actions::onActionChange,
                    )
                }
                if (model.labelling) {
                    PMFormField(
                        label = model.words.LABEL,
                        error = model.labelError,
                        required = true,
                    ) {
                        PMSelect(
                            options = model.labelOptions,
                            placeholder = model.words.LABEL_PLACEHOLDER,
                            value = model.label,
                            onChange = actions::onLabelChange,
                        )
                    }
                }
            }
        }
        PMConfirmDialog(
            title = model.deleteTitle,
            confirmLabel = model.words.DELETE_CONFIRM,
            onConfirm = actions::onDelete,
            description = model.words.DELETE_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.DELETE_CANCEL,
            open = model.deleteOpen,
            onOpenChange = actions::onDeleteOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object FiltersInert : FiltersActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onAdd() {}
    override fun onRun() {}
    override fun onEnabledChange(id: String, next: Boolean) {}
    override fun onEditOpenChange(open: Boolean) {}
    override fun onCancel() {}
    override fun onNameChange(value: String) {}
    override fun onFieldChange(value: String?) {}
    override fun onTextChange(value: String) {}
    override fun onActionChange(value: String?) {}
    override fun onLabelChange(value: String?) {}
    override fun onSave() {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
