// Emitted from a screen spec (`polymorph-screen/1`): `BookScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardColumns
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxFilter
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeadingSize
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStackAlign
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTime
import dev.polymorph.ui.PMTimeInput

/** What `BookScreen` shows. `loadStatus` says which of the four load states it is in. */
data class BookModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Book`. */
    val words: BookWords,
    /** The step shown. */
    val stage: Stage,
    /** The five steps, each marked when it was refused. */
    val steps: List<PMStep>,
    val stepIndex: Double,
    /** The booking was left part-way and is as it was. */
    val resumed: Boolean,
    /** What keeps the step shown from being finished, once Next was pressed. */
    val errors: List<PMErrorSummaryError>,
    val locale: String,
    val today: PMCalendarDate,
    /** The patients whose name matches what is typed, at most twenty. */
    val patientOptions: List<PMComboboxOption>,
    val patientId: String?,
    val patientQuery: String,
    val patientError: String?,
    val hasPatient: Boolean,
    val patientName: String,
    /** Born, phone, home clinic, allergies and the next visit. */
    val patientFacts: List<PMDescriptionListItem>,
    val canRegister: Boolean,
    val clinicOptions: List<PMSelectOptionEntry>,
    val clinicId: String?,
    val groupOptions: List<PMSelectOptionEntry>,
    val group: String?,
    /** The services of the kind chosen: name, length and price. */
    val serviceOptions: List<PMRadioOption>,
    val serviceId: String?,
    val serviceError: String?,
    /**
     * Anyone available, then each practitioner who offers the service, with their next free time.
     */
    val staffOptions: List<PMChoiceCardOption>,
    val staffId: String,
    val staffError: String?,
    val from: PMCalendarDate,
    val foundHelp: String,
    /** The first free times from that day. */
    val slotOptions: List<PMChoiceCardOption>,
    val slot: String,
    val slotError: String?,
    val noneFound: Boolean,
    /** A time is typed by hand instead of chosen. */
    val own: Boolean,
    val ownDay: PMCalendarDate?,
    val ownDayError: String?,
    /** The clinic's hours on the day typed, or that it is closed. */
    val ownHours: String,
    val ownStart: PMTime?,
    val ownStartError: String?,
    val ownMinutes: Double?,
    val ownMinutesError: String?,
    val minutesSuffix: String,
    /** The patient, service, practitioner, time, place and price. */
    val summary: List<PMDescriptionListItem>,
    val note: String,
    val reminder: Boolean,
    /** The patient agreed to reminders. */
    val reminds: Boolean,
    val fromWaitlist: Boolean,
    val canGoBack: Boolean,
    /** The step shown is the last, whose button books. */
    val last: Boolean,
) {
    enum class Stage(val value: String) {
        Patient("patient"),
        Service("service"),
        Staff("staff"),
        Time("time"),
        Confirm("confirm"),
    }

    /**
     * The app extends it with values of its own: `BookModel.placeholder`, the model before anything
     * loads.
     */
    companion object
}

/** The code the app supplies to `BookScreen`, one function per action. */
interface BookActions {
    /** Goes back to a step already passed. */
    fun onStepSelect(index: Double)
    fun onPatientChange(value: String?)
    fun onPatientQueryChange(value: String)
    fun onRegister()
    fun onClinicChange(value: String?)
    fun onGroupChange(value: String?)
    fun onServiceChange(value: String)
    fun onStaffChange(value: String)
    fun onFromChange(value: PMCalendarDate?)
    fun onSlotChange(value: String)
    fun onOwnChange(next: Boolean)
    fun onOwnDayChange(value: PMCalendarDate?)
    fun onOwnStartChange(value: PMTime?)
    fun onOwnMinutesChange(value: Double?)
    fun onNoteChange(value: String)
    fun onReminderChange(next: Boolean)
    fun onPrevious()
    /** Finishes the step shown, or books on the last. */
    fun onNext()
    fun onStartAgain()
    fun onClose()
}

/**
 * Booking a visit in five steps: the patient, the service, the practitioner, a free time, and a
 * last check before it is booked.
 */
@Composable
fun BookScreen(model: BookModel, actions: BookActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.words.TITLE,
        actions = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                if (model.canGoBack) {
                    PMButton(
                        label = model.words.PREVIOUS,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        icon = PMIconRole.Back,
                        onClick = actions::onPrevious,
                    )
                } else {
                    PMButton(
                        label = model.words.START_AGAIN,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = actions::onStartAgain,
                    )
                }
                if (model.last) {
                    PMButton(
                        label = model.words.SUBMIT,
                        appearance = PMButtonAppearance.SolidAccent,
                        icon = PMIconRole.Confirm,
                        type = PMButtonType.Submit,
                    )
                } else {
                    PMButton(
                        label = model.words.NEXT,
                        appearance = PMButtonAppearance.SolidAccent,
                        trailingIcon = PMIconRole.Next,
                        type = PMButtonType.Submit,
                    )
                }
            }
        },
        description = model.words.DESCRIPTION,
        backLabel = model.words.CLOSE,
        onBack = actions::onClose,
        onSubmit = actions::onNext,
    ) {
        if (model.resumed) {
            PMAlert(tone = PMAlertTone.Info) { Text(model.words.RESUMED) }
        }
        PMStepper(
            steps = model.steps,
            activeIndex = model.stepIndex,
            onStepSelect = actions::onStepSelect,
        )
        PMErrorSummary(title = model.words.ERRORS, errors = model.errors)
        when (model.stage) {
            BookModel.Stage.Patient -> {
                PMStack(gap = PMSpaceStep.S5) {
                    PMHeading(
                        level = PMHeadingLevel.Level2,
                        size = PMHeadingSize.Md,
                        children = model.words.PATIENT_TITLE,
                    )
                    PMFormField(
                        label = model.words.PATIENT_FIELD,
                        description = model.words.PATIENT_HELP,
                        error = model.patientError,
                        required = true,
                        id = "book-patient",
                    ) {
                        PMCombobox(
                            options = model.patientOptions,
                            value = model.patientId,
                            onChange = actions::onPatientChange,
                            inputValue = model.patientQuery,
                            onInputChange = actions::onPatientQueryChange,
                            filter = PMComboboxFilter.Off,
                            emptyMessage = model.words.PATIENT_NONE,
                            clearable = true,
                            placeholder = model.words.PATIENT_PLACEHOLDER,
                        )
                    }
                    if (model.hasPatient) {
                        PMCard(
                            title = model.patientName,
                            headingLevel = PMCardHeadingLevel.HeadingLevel3,
                        ) {
                            PMDescriptionList(items = model.patientFacts)
                        }
                    }
                    if (model.canRegister) {
                        PMStack(gap = PMSpaceStep.S2, align = PMStackAlign.Start) {
                            PMText(tone = PMTextTone.Secondary) { Text(model.words.REGISTER_HELP) }
                            PMButton(
                                label = model.words.REGISTER,
                                appearance = PMButtonAppearance.OutlineNeutral,
                                icon = PMIconRole.Add,
                                onClick = actions::onRegister,
                            )
                        }
                    }
                }
            }
            BookModel.Stage.Service -> {
                PMStack(gap = PMSpaceStep.S5) {
                    PMHeading(
                        level = PMHeadingLevel.Level2,
                        size = PMHeadingSize.Md,
                        children = model.words.SERVICE_TITLE,
                    )
                    PMFormField(label = model.words.SERVICE_CLINIC, required = true) {
                        PMSelect(
                            options = model.clinicOptions,
                            value = model.clinicId,
                            onChange = actions::onClinicChange,
                        )
                    }
                    PMFormField(label = model.words.SERVICE_GROUP) {
                        PMSelect(
                            options = model.groupOptions,
                            value = model.group,
                            onChange = actions::onGroupChange,
                        )
                    }
                    PMFormField(
                        label = model.words.SERVICE_FIELD,
                        error = model.serviceError,
                        required = true,
                        id = "book-service",
                    ) {
                        PMRadioGroup(
                            options = model.serviceOptions,
                            value = model.serviceId,
                            onChange = actions::onServiceChange,
                        )
                    }
                }
            }
            BookModel.Stage.Staff -> {
                PMStack(gap = PMSpaceStep.S5) {
                    PMHeading(
                        level = PMHeadingLevel.Level2,
                        size = PMHeadingSize.Md,
                        children = model.words.STAFF_TITLE,
                    )
                    PMFormField(
                        label = model.words.STAFF_FIELD,
                        error = model.staffError,
                        required = true,
                        id = "book-staff",
                    ) {
                        PMChoiceCard(
                            options = model.staffOptions,
                            label = model.words.STAFF_FIELD,
                            value = model.staffId,
                            onChange = actions::onStaffChange,
                            columns = PMChoiceCardColumns.Columns1,
                        )
                    }
                }
            }
            BookModel.Stage.Time -> {
                PMStack(gap = PMSpaceStep.S5) {
                    PMHeading(
                        level = PMHeadingLevel.Level2,
                        size = PMHeadingSize.Md,
                        children = model.words.TIME_TITLE,
                    )
                    if (model.own) {
                        PMStack(gap = PMSpaceStep.S5) {
                            PMFormField(
                                label = model.words.OWN_DAY,
                                error = model.ownDayError,
                                required = true,
                                id = "book-own-day",
                            ) {
                                PMDatePicker(
                                    value = model.ownDay,
                                    onChange = actions::onOwnDayChange,
                                    minValue = model.today,
                                    locale = model.locale,
                                )
                            }
                            PMFormField(
                                label = model.words.OWN_START,
                                description = model.ownHours,
                                error = model.ownStartError,
                                required = true,
                                id = "book-own-start",
                            ) {
                                PMTimeInput(
                                    value = model.ownStart,
                                    onChange = actions::onOwnStartChange,
                                    locale = model.locale,
                                )
                            }
                            PMFormField(
                                label = model.words.OWN_LENGTH,
                                description = model.words.OWN_LENGTH_HELP,
                                error = model.ownMinutesError,
                                required = true,
                                id = "book-own-length",
                            ) {
                                PMNumberInput(
                                    value = model.ownMinutes,
                                    onChange = actions::onOwnMinutesChange,
                                    min = 5.0,
                                    max = 180.0,
                                    step = 5.0,
                                    suffix = model.minutesSuffix,
                                )
                            }
                        }
                    } else {
                        PMStack(gap = PMSpaceStep.S5) {
                            PMFormField(
                                label = model.words.FROM,
                                description = model.words.FROM_HELP,
                            ) {
                                PMDatePicker(
                                    value = model.from,
                                    onChange = actions::onFromChange,
                                    minValue = model.today,
                                    locale = model.locale,
                                )
                            }
                            if (model.noneFound) {
                                PMAlert(
                                    tone = PMAlertTone.Warning,
                                    title = model.words.NONE_TITLE,
                                ) {
                                    Text(model.words.NONE)
                                }
                            } else {
                                PMFormField(
                                    label = model.words.FOUND,
                                    description = model.foundHelp,
                                    error = model.slotError,
                                    required = true,
                                    id = "book-slot",
                                ) {
                                    PMChoiceCard(
                                        options = model.slotOptions,
                                        label = model.words.FOUND,
                                        value = model.slot,
                                        onChange = actions::onSlotChange,
                                        columns = PMChoiceCardColumns.Columns1,
                                    )
                                }
                            }
                        }
                    }
                    PMSwitch(
                        label = model.words.OWN,
                        checked = model.own,
                        onCheckedChange = actions::onOwnChange,
                    )
                }
            }
            BookModel.Stage.Confirm -> {
                PMStack(gap = PMSpaceStep.S5) {
                    PMHeading(
                        level = PMHeadingLevel.Level2,
                        size = PMHeadingSize.Md,
                        children = model.words.CONFIRM_TITLE,
                    )
                    PMDescriptionList(items = model.summary)
                    if (model.fromWaitlist) {
                        PMAlert(tone = PMAlertTone.Info) { Text(model.words.FROM_WAITLIST) }
                    }
                    PMFormField(label = model.words.NOTE) {
                        PMTextarea(
                            rows = 3.0,
                            value = model.note,
                            onChange = actions::onNoteChange,
                            placeholder = model.words.NOTE_PLACEHOLDER,
                        )
                    }
                    if (model.reminds) {
                        PMSwitch(
                            label = model.words.REMINDER,
                            checked = model.reminder,
                            onCheckedChange = actions::onReminderChange,
                        )
                    } else {
                        PMText(tone = PMTextTone.Secondary) { Text(model.words.REMINDER_OFF) }
                    }
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object BookInert : BookActions {
    override fun onStepSelect(index: Double) {}
    override fun onPatientChange(value: String?) {}
    override fun onPatientQueryChange(value: String) {}
    override fun onRegister() {}
    override fun onClinicChange(value: String?) {}
    override fun onGroupChange(value: String?) {}
    override fun onServiceChange(value: String) {}
    override fun onStaffChange(value: String) {}
    override fun onFromChange(value: PMCalendarDate?) {}
    override fun onSlotChange(value: String) {}
    override fun onOwnChange(next: Boolean) {}
    override fun onOwnDayChange(value: PMCalendarDate?) {}
    override fun onOwnStartChange(value: PMTime?) {}
    override fun onOwnMinutesChange(value: Double?) {}
    override fun onNoteChange(value: String) {}
    override fun onReminderChange(next: Boolean) {}
    override fun onPrevious() {}
    override fun onNext() {}
    override fun onStartAgain() {}
    override fun onClose() {}
}
