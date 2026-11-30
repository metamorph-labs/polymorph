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
        title = model.title,
        actions = {
            PMButton(
                label = model.words.back,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = actions::onBack,
            )
            PMButton(label = model.words.submit, onClick = actions::onSubmit)
        },
        description = model.stayName,
        onSubmit = actions::onSubmit,
    ) {
        PMStepper(steps = model.steps, activeIndex = 2.0)
        PMErrorSummary(title = model.errorTitle, errors = model.errors)
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.nameLabel,
                    error = model.nameError,
                    required = true,
                    id = "name",
                ) {
                    PMInput(
                        value = model.name,
                        onChange = actions::onNameChange,
                        autoComplete = "name",
                    )
                }
                PMFormField(
                    label = model.words.emailLabel,
                    error = model.emailError,
                    required = true,
                    id = "email",
                ) {
                    PMInput(
                        value = model.email,
                        onChange = actions::onEmailChange,
                        type = PMInputType.Email,
                        autoComplete = "email",
                    )
                }
                PMFormField(label = model.words.phoneLabel, id = "phone") {
                    PMPhoneInput(
                        value = model.phone,
                        onChange = actions::onPhoneChange,
                        defaultCountry = "GB",
                    )
                }
                PMFormField(label = model.words.arrivalLabel, id = "arrival") {
                    PMTimeInput(value = PMSome(model.arrival), onChange = actions::onArrivalChange)
                }
                PMFormField(label = model.words.notesLabel, id = "notes") {
                    PMTextarea(rows = 3.0, value = model.notes, onChange = actions::onNotesChange)
                }
            }
        }
        PMCard(title = model.summaryTitle) { PMDescriptionList(items = model.summary) }
        PMConfirmDialog(
            title = model.words.confirmTitle,
            confirmLabel = model.words.confirmAction,
            onConfirm = actions::onConfirm,
            description = model.confirmBody,
            tone = PMConfirmDialogTone.Accent,
            cancelLabel = model.words.cancelAction,
            open = model.confirming,
            onOpenChange = actions::onConfirmOpenChange,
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
