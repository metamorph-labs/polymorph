// Emitted from a screen spec (`polymorph-screen/1`): `BookRoomScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardMode
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMChoiceValue
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper

/** What `BookRoomScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BookRoomModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val stayName: String,
    val words: BookWords,
    /** The three steps, a step with an error marked. */
    val steps: List<PMStep>,
    val errorTitle: String,
    /** What the last refused step or submit found; empty draws nothing. */
    val errors: List<PMErrorSummaryError>,
    /** Each room with what it adds to a night, in the person's currency. */
    val roomOptions: List<PMChoiceCardOption>,
    val room: PMChoiceValue?,
    val roomError: String?,
    val extraOptions: List<PMChoiceCardOption>,
    val extras: PMChoiceValue,
    val summaryTitle: String,
    /** The stay, dates, nights, guests, room, extras and total so far. */
    val summary: List<PMDescriptionListItem>,
) {
    /**
     * The app extends it with values of its own: `BookRoomModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `BookRoomScreen`, one function per action. */
interface BookRoomActions {
    fun onRoomChange(value: PMChoiceValue)
    fun onExtrasChange(value: PMChoiceValue)
    fun onNext()
    fun onBack()
    fun onSubmit()
}

/** Booking a stay, second step: the room and the extras. */
@Composable
fun BookRoomScreen(model: BookRoomModel, actions: BookRoomActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        actions = {
            PMButton(
                label = model.words.back,
                onClick = actions::onBack,
                appearance = PMButtonAppearance.OutlineNeutral,
            )
            PMButton(
                label = model.words.next,
                onClick = actions::onNext,
                trailingIcon = PMIconRole.Forward,
            )
        },
        description = model.stayName,
        onSubmit = actions::onSubmit,
        title = model.title,
    ) {
        PMStepper(activeIndex = 1.0, steps = model.steps)
        PMErrorSummary(errors = model.errors, title = model.errorTitle)
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    error = model.roomError,
                    id = "room",
                    label = model.words.roomLabel,
                    required = true,
                ) {
                    PMChoiceCard(
                        columns = PMChoiceCardColumns.Columns1,
                        label = model.words.roomLabel,
                        mode = PMChoiceCardMode.Single,
                        onChange = actions::onRoomChange,
                        options = model.roomOptions,
                        value = model.room,
                    )
                }
                PMFormField(id = "extras", label = model.words.extrasLabel) {
                    PMChoiceCard(
                        columns = PMChoiceCardColumns.Columns1,
                        label = model.words.extrasLabel,
                        mode = PMChoiceCardMode.Multiple,
                        onChange = actions::onExtrasChange,
                        options = model.extraOptions,
                        value = model.extras,
                    )
                }
            }
        }
        PMCard(title = model.summaryTitle) { PMDescriptionList(items = model.summary) }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object BookRoomInert : BookRoomActions {
    override fun onRoomChange(value: PMChoiceValue) {}
    override fun onExtrasChange(value: PMChoiceValue) {}
    override fun onNext() {}
    override fun onBack() {}
    override fun onSubmit() {}
}
