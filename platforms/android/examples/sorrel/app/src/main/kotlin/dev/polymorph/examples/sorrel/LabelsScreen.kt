// Emitted from a screen spec (`polymorph-screen/1`): `LabelsScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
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
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `LabelsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class LabelsModel(
    val loadStatus: PMLoadStatus,
    val words: LabelSettingsWords,
    val emptyState: PMEmptyStateProps,
    val backLabel: String,
    val labels: List<LabelRow>,
    val editOpen: Boolean,
    val editTitle: String,
    val editDescription: String,
    val saveLabel: String,
    val name: String,
    val nameError: String?,
    val tone: String,
    val toneOptions: List<PMRadioOption>,
    val preview: String,
    val previewTone: PMBadgeTone,
    val deleteOpen: Boolean,
    val deleteTitle: String,
    val deleteBody: String,
) {
    /**
     * The app extends it with values of its own: `LabelsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `LabelsScreen`, one function per action. */
interface LabelsActions {
    fun onBack()
    fun onRetry()
    fun onAdd()
    fun onEditOpenChange(open: Boolean)
    fun onCancel()
    fun onNameChange(value: String)
    fun onToneChange(value: String)
    fun onSave()
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * The person's labels: each with its colour and how much mail it carries, a sheet to make or change
 * one, and deleting one after a question.
 */
@Composable
fun LabelsScreen(model: LabelsModel, actions: LabelsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.words.DESCRIPTION,
        actions = {
            PMButton(label = model.words.ADD, icon = PMIconRole.Add, onClick = actions::onAdd)
        },
        backLabel = model.backLabel,
        onBack = actions::onBack,
    ) {
        PMList(label = model.words.LIST) {
            model.labels.forEach { label ->
                key(label.id) {
                    PMListItem(
                        title = label.name,
                        description = label.count,
                        leading = {
                            PMBadge(tone = label.tone, dot = true, children = label.toneName)
                        },
                        trailing = {
                            PMMenu(
                                trigger = {
                                    PMButton(
                                        label = label.menuLabel,
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        icon = PMIconRole.Overflow,
                                        iconOnly = true,
                                    )
                                },
                                items = label.menu,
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
                PMFormField(label = model.words.COLOUR) {
                    PMRadioGroup(
                        options = model.toneOptions,
                        value = model.tone,
                        onChange = actions::onToneChange,
                    )
                }
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                        Text(model.words.PREVIEW)
                    }
                    PMBadge(tone = model.previewTone, children = model.preview)
                }
            }
        }
        PMConfirmDialog(
            title = model.deleteTitle,
            confirmLabel = model.words.DELETE_CONFIRM,
            onConfirm = actions::onDelete,
            description = model.deleteBody,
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
object LabelsInert : LabelsActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onAdd() {}
    override fun onEditOpenChange(open: Boolean) {}
    override fun onCancel() {}
    override fun onNameChange(value: String) {}
    override fun onToneChange(value: String) {}
    override fun onSave() {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
