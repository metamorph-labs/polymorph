// Emitted from a screen spec (`polymorph-screen/1`): `BookDatesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMSome
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper

/** What `BookDatesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BookDatesModel(
    val loadStatus: PMLoadStatus,
    val title: String,
    val stayName: String,
    val words: BookWords,
    /** The three steps, a step with an error marked. */
    val steps: List<PMStep>,
    val errorTitle: String,
    /** What the last refused step or submit found; empty draws nothing. */
    val errors: List<PMErrorSummaryError>,
    val datesLabel: String,
    val guestsLabel: String,
    val dates: PMDateRange?,
    /** No night before today can be booked. */
    val today: PMCalendarDate,
    val datesError: String?,
    val guests: Double?,
    /** How many the stay sleeps. */
    val maxGuests: Double,
    val summaryTitle: String,
    /** The stay, dates, nights, guests, room, extras and total so far. */
    val summary: List<PMDescriptionListItem>,
) {
    /**
     * The app extends it with values of its own: `BookDatesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `BookDatesScreen`, one function per action. */
interface BookDatesActions {
    fun onDatesChange(value: PMDateRange?)
    fun onGuestsChange(value: Double?)
    fun onNext()
    /** Leaves the form. */
    fun onBack()
    /** Enter in a field continues. */
    fun onSubmit()
}

/** Booking a stay, first step: the dates and the guests. */
@Composable
fun BookDatesScreen(model: BookDatesModel, actions: BookDatesActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.title,
        actions = {
            PMButton(
                label = model.words.back,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = actions::onBack,
            )
            PMButton(
                label = model.words.next,
                trailingIcon = PMIconRole.Forward,
                onClick = actions::onNext,
            )
        },
        description = model.stayName,
        onSubmit = actions::onSubmit,
    ) {
        PMStepper(steps = model.steps, activeIndex = 0.0)
        PMErrorSummary(title = model.errorTitle, errors = model.errors)
        PMCard {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.datesLabel,
                    error = model.datesError,
                    required = true,
                    id = "dates",
                ) {
                    PMDateRangePicker(
                        value = PMSome(model.dates),
                        onChange = actions::onDatesChange,
                        minValue = model.today,
                    )
                }
                PMFormField(label = model.guestsLabel, id = "guests") {
                    PMNumberInput(
                        value = PMSome(model.guests),
                        onChange = actions::onGuestsChange,
                        min = 1.0,
                        max = model.maxGuests,
                        step = 1.0,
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
object BookDatesInert : BookDatesActions {
    override fun onDatesChange(value: PMDateRange?) {}
    override fun onGuestsChange(value: Double?) {}
    override fun onNext() {}
    override fun onBack() {}
    override fun onSubmit() {}
}
