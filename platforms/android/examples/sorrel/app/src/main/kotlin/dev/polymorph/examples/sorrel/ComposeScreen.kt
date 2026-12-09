// Emitted from a screen spec (`polymorph-screen/1`): `ComposeScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFileRejection
import dev.polymorph.ui.PMFileUpload
import dev.polymorph.ui.PMFileUploadItem
import dev.polymorph.ui.PMFileUploadMessages
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSplitButton
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTextarea

/** What `ComposeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ComposeModel(
    val loadStatus: PMLoadStatus,
    val words: ComposeWords,
    val title: String,
    /** Which conversation it answers, and when it was last saved. */
    val description: String,
    /** The address it is sent from, as an account key. */
    val from: String?,
    val fromOptions: List<PMSelectOptionEntry>,
    /** Every contact, and every address already on the draft, by address. */
    val contacts: List<PMMultiSelectOption>,
    val to: List<String>,
    val toError: String?,
    val cc: List<String>,
    val subject: String,
    val subjectError: String?,
    val body: String,
    val files: List<PMFileUploadItem>,
    val fileMessages: PMFileUploadMessages,
    val maxSize: Double,
    /** Send later, under the Send button. */
    val sendEntries: List<PMMenuEntry>,
    val discardOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `ComposeModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ComposeScreen`, one function per action. */
interface ComposeActions {
    /** Leaves the draft saved and goes back. */
    fun onBack()
    fun onRetry()
    fun onFromChange(value: String?)
    fun onToChange(value: List<String>)
    fun onCcChange(value: List<String>)
    fun onSubjectChange(value: String)
    fun onBodyChange(value: String)
    fun onFilesAdd(files: List<PMFile>)
    fun onFilesReject(rejections: List<PMFileRejection>)
    fun onFileRemove(id: String)
    fun onSend()
    fun onDiscardAsk()
    fun onDiscardOpenChange(open: Boolean)
    fun onDiscard()
}

/**
 * Writing a message: who it is from and to, the subject, the words and the files, then Send, Send
 * later or Discard.
 */
@Composable
fun ComposeScreen(model: ComposeModel, actions: ComposeActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        actions = {
            PMInline(
                gap = PMSpaceStep.S3,
                align = PMInlineAlign.Center,
                justify = PMInlineJustify.End,
                wrap = true,
            ) {
                PMButton(
                    label = model.words.DISCARD,
                    appearance = PMButtonAppearance.GhostDanger,
                    icon = PMIconRole.Delete,
                    onClick = actions::onDiscardAsk,
                )
                PMSplitButton(
                    label = model.words.SEND,
                    entries = model.sendEntries,
                    menuLabel = model.words.SEND_MENU,
                    onClick = actions::onSend,
                    icon = PMIconRole.Send,
                )
            }
        },
        description = model.description,
        backLabel = model.words.BACK,
        onBack = actions::onBack,
        onSubmit = actions::onSend,
    ) {
        PMCard {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = model.words.FROM) {
                    PMSelect(
                        options = model.fromOptions,
                        value = model.from,
                        onChange = actions::onFromChange,
                        ariaLabel = model.words.FROM,
                    )
                }
                PMFormField(label = model.words.TO, error = model.toError, required = true) {
                    PMMultiSelect(
                        options = model.contacts,
                        value = model.to,
                        onChange = actions::onToChange,
                        allowCustom = true,
                        emptyMessage = model.words.NO_MATCH,
                        placeholder = model.words.RECIPIENT_PLACEHOLDER,
                        ariaLabel = model.words.TO,
                    )
                }
                PMFormField(label = model.words.CC) {
                    PMMultiSelect(
                        options = model.contacts,
                        value = model.cc,
                        onChange = actions::onCcChange,
                        allowCustom = true,
                        emptyMessage = model.words.NO_MATCH,
                        placeholder = model.words.RECIPIENT_PLACEHOLDER,
                        ariaLabel = model.words.CC,
                    )
                }
                PMFormField(
                    label = model.words.SUBJECT,
                    error = model.subjectError,
                    required = true,
                ) {
                    PMInput(
                        value = model.subject,
                        onChange = actions::onSubjectChange,
                        placeholder = model.words.SUBJECT_PLACEHOLDER,
                    )
                }
                PMFormField(label = model.words.BODY) {
                    PMTextarea(
                        rows = 10.0,
                        value = model.body,
                        onChange = actions::onBodyChange,
                        placeholder = model.words.BODY_PLACEHOLDER,
                        autosize = true,
                    )
                }
            }
        }
        PMCard(title = model.words.ATTACHMENTS) {
            PMFileUpload(
                onFilesAdd = actions::onFilesAdd,
                onReject = actions::onFilesReject,
                onRemove = actions::onFileRemove,
                files = model.files,
                multiple = true,
                maxSize = model.maxSize,
                title = model.words.ATTACH,
                hint = model.words.ATTACH_HINT,
                messages = model.fileMessages,
            )
        }
        PMConfirmDialog(
            title = model.words.DISCARD_TITLE,
            confirmLabel = model.words.DISCARD_CONFIRM,
            onConfirm = actions::onDiscard,
            description = model.words.DISCARD_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.DISCARD_CANCEL,
            open = model.discardOpen,
            onOpenChange = actions::onDiscardOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ComposeInert : ComposeActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onFromChange(value: String?) {}
    override fun onToChange(value: List<String>) {}
    override fun onCcChange(value: List<String>) {}
    override fun onSubjectChange(value: String) {}
    override fun onBodyChange(value: String) {}
    override fun onFilesAdd(files: List<PMFile>) {}
    override fun onFilesReject(rejections: List<PMFileRejection>) {}
    override fun onFileRemove(id: String) {}
    override fun onSend() {}
    override fun onDiscardAsk() {}
    override fun onDiscardOpenChange(open: Boolean) {}
    override fun onDiscard() {}
}
