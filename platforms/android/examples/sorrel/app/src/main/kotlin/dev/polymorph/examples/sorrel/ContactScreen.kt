// Emitted from a screen spec (`polymorph-screen/1`): `ContactScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

/** What `ContactScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ContactModel(
    val loadStatus: PMLoadStatus,
    val words: PersonWords,
    val name: String,
    val roleAt: String,
    val email: String,
    val phone: String,
    val company: String,
    val role: String,
    val kind: String,
    val lastHeard: String,
    val favourite: Boolean,
    val favouriteLabel: String,
    val menuLabel: String,
    /** Edit and Delete. */
    val menu: List<PMMenuEntry>,
    val notes: String,
    val mailTitle: String,
    val hasMail: Boolean,
    val noMail: String,
    val threads: List<ThreadRow>,
    val deleteTitle: String,
    val deleteOpen: Boolean,
) {
    /**
     * The app extends it with values of its own: `ContactModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ContactScreen`, one function per action. */
interface ContactActions {
    fun onBack()
    fun onRetry()
    fun onWrite()
    fun onFavourite()
    fun onNotesChange(value: String)
    /** Saves the notes as the field loses focus. */
    fun onNotesCommit()
    fun onOpenThread(id: String)
    fun onDeleteOpenChange(open: Boolean)
    fun onDelete()
}

/**
 * One contact: how to reach them, notes of the person's own, the mail they share, and write,
 * favourite, edit and delete.
 */
@Composable
fun ContactScreen(model: ContactModel, actions: ContactActions) {
    PMDetailPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.name,
        backLabel = model.words.BACK,
        onBack = actions::onBack,
        meta = { PMText(tone = PMTextTone.Secondary) { Text(model.roleAt) } },
        actions = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMButton(
                    label = model.words.WRITE,
                    icon = PMIconRole.Mail,
                    onClick = actions::onWrite,
                )
                PMButton(
                    label = model.favouriteLabel,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    icon = PMIconRole.Favorite,
                    onClick = actions::onFavourite,
                    pressed = model.favourite,
                )
                PMMenu(
                    trigger = {
                        PMButton(
                            label = model.menuLabel,
                            appearance = PMButtonAppearance.GhostNeutral,
                            icon = PMIconRole.Overflow,
                            iconOnly = true,
                        )
                    },
                    items = model.menu,
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMCard(title = model.words.DETAILS) {
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(
                            term = model.words.EMAIL,
                            detail = { PMText { Text(model.email) } },
                        ),
                        PMDescriptionListItem(
                            term = model.words.PHONE,
                            detail = { PMText { Text(model.phone) } },
                        ),
                        PMDescriptionListItem(
                            term = model.words.COMPANY,
                            detail = { PMText { Text(model.company) } },
                        ),
                        PMDescriptionListItem(
                            term = model.words.ROLE,
                            detail = { PMText { Text(model.role) } },
                        ),
                        PMDescriptionListItem(
                            term = model.words.KIND,
                            detail = { PMText { Text(model.kind) } },
                        ),
                        PMDescriptionListItem(
                            term = model.words.LAST_HEARD,
                            detail = { PMText { Text(model.lastHeard) } },
                        ),
                    ),
                )
            }
            PMCard(title = model.words.NOTES) {
                PMFormField(label = model.words.NOTES, description = model.words.NOTES_HELP) {
                    PMTextarea(
                        rows = 3.0,
                        value = model.notes,
                        onChange = actions::onNotesChange,
                        placeholder = model.words.NOTES_PLACEHOLDER,
                        onBlur = actions::onNotesCommit,
                        autosize = true,
                    )
                }
            }
            PMCard(
                title = model.mailTitle,
                children = if (model.hasMail) {
                    {
                        PMList(label = model.mailTitle) {
                            model.threads.forEach { thread ->
                                key(thread.id) {
                                    PMListItem(
                                        title = thread.subject,
                                        description = thread.text,
                                        meta = thread.at,
                                        onSelect = { actions.onOpenThread(thread.id) },
                                    )
                                }
                            }
                        }
                    }
                } else if (!model.hasMail) {
                    { PMText(tone = PMTextTone.Secondary) { Text(model.noMail) } }
                } else {
                    null
                },
            )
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
object ContactInert : ContactActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onWrite() {}
    override fun onFavourite() {}
    override fun onNotesChange(value: String) {}
    override fun onNotesCommit() {}
    override fun onOpenThread(id: String) {}
    override fun onDeleteOpenChange(open: Boolean) {}
    override fun onDelete() {}
}
