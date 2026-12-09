// Emitted from a screen spec (`polymorph-screen/1`): `RepliesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSettingsPage
import dev.polymorph.ui.PMSettingsRow
import dev.polymorph.ui.PMSettingsRowGroup
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMTextarea

/** What `RepliesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class RepliesModel(
    val loadStatus: PMLoadStatus,
    val words: RepliesWords,
    val backLabel: String,
    val signatures: List<SignatureRow>,
    val awayOn: Boolean,
    val awaySummary: String,
    val dates: PMDateRange?,
    val today: PMCalendarDate,
    val replySubject: String,
    val signatureOpen: Boolean,
    val signatureTitle: String,
    val signatureDescription: String,
    val signature: String,
    val replyOpen: Boolean,
    val subject: String,
    val subjectError: String?,
    val message: String,
    val messageError: String?,
) {
    /**
     * The app extends it with values of its own: `RepliesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `RepliesScreen`, one function per action. */
interface RepliesActions {
    fun onBack()
    fun onRetry()
    fun onSignatureEdit(account: String)
    fun onAwayChange(next: Boolean)
    fun onDatesChange(value: PMDateRange?)
    fun onReplyEdit()
    fun onSignatureOpenChange(open: Boolean)
    fun onSignatureChange(value: String)
    fun onSignatureSave()
    fun onSignatureCancel()
    fun onReplyOpenChange(open: Boolean)
    fun onSubjectChange(value: String)
    fun onMessageChange(value: String)
    fun onReplySave()
    fun onReplyCancel()
}

/**
 * Signatures for each address, and the out-of-office reply: whether it is on, its dates and what it
 * says.
 */
@Composable
fun RepliesScreen(model: RepliesModel, actions: RepliesActions) {
    PMSettingsPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        description = model.words.DESCRIPTION,
        backLabel = model.backLabel,
        onBack = actions::onBack,
    ) {
        PMSettingsRowGroup(title = model.words.SIGNATURES) {
            model.signatures.forEach { line ->
                key(line.account) {
                    PMSettingsRow(
                        label = line.label,
                        control = {
                            PMButton(
                                label = line.editLabel,
                                appearance = PMButtonAppearance.GhostNeutral,
                                icon = PMIconRole.Edit,
                                iconOnly = true,
                                onClick = { actions.onSignatureEdit(line.account) },
                            )
                        },
                        description = line.preview,
                    )
                }
            }
        }
        PMSettingsRowGroup(title = model.words.AWAY) {
            PMSettingsRow(
                label = model.words.AWAY_SWITCH,
                control = {
                    PMSwitch(
                        checked = model.awayOn,
                        onCheckedChange = actions::onAwayChange,
                        ariaLabel = model.words.AWAY_SWITCH,
                    )
                },
                description = model.awaySummary,
            )
            PMSettingsRow(
                label = model.words.DATES,
                control = {
                    PMDateRangePicker(
                        value = model.dates,
                        onChange = actions::onDatesChange,
                        minValue = model.today,
                        ariaLabel = model.words.DATES,
                    )
                },
                description = model.words.DATES_HELP,
            )
            PMSettingsRow(
                label = model.words.REPLY,
                control = {
                    PMButton(
                        label = model.words.REPLY_EDIT,
                        appearance = PMButtonAppearance.GhostNeutral,
                        icon = PMIconRole.Edit,
                        iconOnly = true,
                        onClick = actions::onReplyEdit,
                    )
                },
                description = model.replySubject,
            )
        }
        PMDrawer(
            title = model.signatureTitle,
            side = PMDrawerSide.Bottom,
            open = model.signatureOpen,
            onOpenChange = actions::onSignatureOpenChange,
            description = model.signatureDescription,
            footer = {
                PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End) {
                    PMButton(
                        label = model.words.CANCEL,
                        appearance = PMButtonAppearance.GhostNeutral,
                        onClick = actions::onSignatureCancel,
                    )
                    PMButton(label = model.words.SIGNATURE_SAVE, onClick = actions::onSignatureSave)
                }
            },
        ) {
            PMFormField(label = model.words.SIGNATURE_LABEL) {
                PMTextarea(
                    rows = 4.0,
                    value = model.signature,
                    onChange = actions::onSignatureChange,
                    placeholder = model.words.SIGNATURE_PLACEHOLDER,
                    autosize = true,
                )
            }
        }
        PMDrawer(
            title = model.words.REPLY_TITLE,
            side = PMDrawerSide.Bottom,
            open = model.replyOpen,
            onOpenChange = actions::onReplyOpenChange,
            description = model.words.REPLY_DESCRIPTION,
            footer = {
                PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End) {
                    PMButton(
                        label = model.words.CANCEL,
                        appearance = PMButtonAppearance.GhostNeutral,
                        onClick = actions::onReplyCancel,
                    )
                    PMButton(label = model.words.REPLY_SAVE, onClick = actions::onReplySave)
                }
            },
        ) {
            PMStack(gap = PMSpaceStep.S4) {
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
                PMFormField(
                    label = model.words.MESSAGE,
                    error = model.messageError,
                    required = true,
                ) {
                    PMTextarea(
                        rows = 6.0,
                        value = model.message,
                        onChange = actions::onMessageChange,
                        placeholder = model.words.MESSAGE_PLACEHOLDER,
                        autosize = true,
                    )
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object RepliesInert : RepliesActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onSignatureEdit(account: String) {}
    override fun onAwayChange(next: Boolean) {}
    override fun onDatesChange(value: PMDateRange?) {}
    override fun onReplyEdit() {}
    override fun onSignatureOpenChange(open: Boolean) {}
    override fun onSignatureChange(value: String) {}
    override fun onSignatureSave() {}
    override fun onSignatureCancel() {}
    override fun onReplyOpenChange(open: Boolean) {}
    override fun onSubjectChange(value: String) {}
    override fun onMessageChange(value: String) {}
    override fun onReplySave() {}
    override fun onReplyCancel() {}
}
