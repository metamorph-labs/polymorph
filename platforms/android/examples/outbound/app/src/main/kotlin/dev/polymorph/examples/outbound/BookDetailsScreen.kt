// Emitted from a screen spec (`polymorph-screen/1`): `BookDetailsScreen`, for Android. The screen
// is the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere.
// The app renders it from a store that owns the model, its coroutines and its router, and
// implements the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPhoneInput
import dev.polymorph.ui.PMSome
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTime
import dev.polymorph.ui.PMTimeInput

/** What `BookDetailsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BookDetailsModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val stayName: String,
    val words: BookWords,
    /** The three steps, a step with an error marked. */
    val steps: List<PMStep>,
    val errorTitle: String,
    /** What the last refused step or submit found; empty draws nothing. */
    val errors: List<PMErrorSummaryError>,
    val name: String,
    val nameError: String?,
    val email: String,
    val emailError: String?,
    val phone: String,
    val arrival: PMTime?,
    val notes: String,
    /** What the booking costs, in the person's currency. */
    val total: String,
    /** True while the confirm dialog is open. */
    val confirming: Boolean,
    val summaryTitle: String,
    /** The stay, dates, nights, guests, room, extras and total so far. */
    val summary: List<PMDescriptionListItem>,
    /** What the confirm dialog says: the total, and that nothing is charged. */
    val confirmBody: String,
) {
    /**
     * The app extends it with values of its own: `BookDetailsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `BookDetailsScreen`, one function per action. */
interface BookDetailsActions {
    fun onNameChange(value: String)
    fun onEmailChange(value: String)
    fun onPhoneChange(value: String)
    fun onArrivalChange(value: PMTime?)
    fun onNotesChange(value: String)
    fun onConfirmOpenChange(open: Boolean)
    fun onConfirm()
    fun onBack()
    /** Checks the form and opens the confirm dialog. */
    fun onSubmit()
}

/** Booking a stay, third step: the traveller's details, then the confirmation. */
@Composable
fun BookDetailsScreen(model: BookDetailsModel, actions: BookDetailsActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        actions = {
            PMButton(
                label = model.words.back,
                onClick = actions::onBack,
                appearance = PMButtonAppearance.OutlineNeutral,
            )
            PMButton(label = model.words.submit, onClick = actions::onSubmit)
        },
        description = model.stayName,
        onSubmit = actions::onSubmit,
        title = model.title,
    ) {
        PMStepper(activeIndex = 2.0, steps = model.steps)
        PMErrorSummary(errors = model.errors, title = model.errorTitle)
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    error = model.nameError,
                    id = "name",
                    label = model.words.nameLabel,
                    required = true,
                ) {
                    PMInput(
                        autoComplete = "name",
                        onChange = actions::onNameChange,
                        value = model.name,
                    )
                }
                PMFormField(
                    error = model.emailError,
                    id = "email",
                    label = model.words.emailLabel,
                    required = true,
                ) {
                    PMInput(
                        autoComplete = "email",
                        onChange = actions::onEmailChange,
                        type = PMInputType.Email,
                        value = model.email,
                    )
                }
                PMFormField(id = "phone", label = model.words.phoneLabel) {
                    PMPhoneInput(
                        defaultCountry = "GB",
                        onChange = actions::onPhoneChange,
                        value = model.phone,
                    )
                }
                PMFormField(id = "arrival", label = model.words.arrivalLabel) {
                    PMTimeInput(onChange = actions::onArrivalChange, value = PMSome(model.arrival))
                }
                PMFormField(id = "notes", label = model.words.notesLabel) {
                    PMTextarea(onChange = actions::onNotesChange, rows = 3.0, value = model.notes)
                }
            }
        }
        PMCard(title = model.summaryTitle) { PMDescriptionList(items = model.summary) }
        PMConfirmDialog(
            cancelLabel = model.words.cancelAction,
            confirmLabel = model.words.confirmAction,
            description = model.confirmBody,
            onConfirm = actions::onConfirm,
            onOpenChange = actions::onConfirmOpenChange,
            open = model.confirming,
            title = model.words.confirmTitle,
            tone = PMConfirmDialogTone.Accent,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object BookDetailsInert : BookDetailsActions {
    override fun onNameChange(value: String) {}
    override fun onEmailChange(value: String) {}
    override fun onPhoneChange(value: String) {}
    override fun onArrivalChange(value: PMTime?) {}
    override fun onNotesChange(value: String) {}
    override fun onConfirmOpenChange(open: Boolean) {}
    override fun onConfirm() {}
    override fun onBack() {}
    override fun onSubmit() {}
}
