// Booking a visit: the store side of `BookScreen`. The draft lives in the app's state, so a booking
// left part-way waits for the person, across a relaunch too.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTime

private val stages = BookModel.Stage.entries

private fun fieldId(field: BookField) = when (field) {
    BookField.Patient -> "book-patient"
    BookField.Service -> "book-service"
    BookField.Staff -> "book-staff"
    BookField.Slot -> "book-slot"
    BookField.OwnDay -> "book-own-day"
    BookField.OwnStart -> "book-own-start"
    BookField.OwnLength -> "book-own-length"
}

private fun item(term: String, detail: String) = PMDescriptionListItem(term) { PMText(detail) }

@Composable
fun BookRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val fallbackClinic = state.clinicShown(now.day)
    val draft = state.bookingDraft ?: BookingDraft()
    val resumed = rememberSaveable { state.bookingDraft?.let { it.step > 0 || it.patientId != null } == true }
    var tried by rememberSaveable(draft.step) { mutableStateOf(false) }
    var query by rememberSaveable { mutableStateOf(state.patient(draft.patientId)?.name ?: "") }
    val view = remember(state.appointments, state.shifts, state.services, draft, now) { Booking.view(state, draft, now, fallbackClinic) }
    var group by rememberSaveable { mutableStateOf(view.service?.group?.value ?: ServiceGroup.General.value) }
    val errors = if (tried) Booking.errors(view, draft.step) else emptyList()
    fun errorOf(vararg fields: BookField) = errors.firstOrNull { it.field in fields }?.text
    fun change(next: BookingDraft) = desk.dispatch(Action.SetBookingDraft(next))

    val patient = view.patient
    val matches = remember(state.patients, query) {
        val words = query.trim().lowercase().split(" ").filter(String::isNotBlank)
        if (words.isEmpty()) {
            emptyList()
        } else {
            state.patients.filter { p -> words.all { w -> p.first.lowercase().startsWith(w) || p.last.lowercase().startsWith(w) || p.preferred.lowercase().startsWith(w) } }.take(20)
        }
    }
    val patientOptions = (matches + listOfNotNull(patient)).distinctBy { it.id }.map {
        PMComboboxOption(value = it.id, label = it.name, description = Words.Book.patientOption(format.date(it.dob), Format.phone(it.phone)))
    }
    val nextVisit = patient?.let { p ->
        state.appointments.filter { it.patientId == p.id && it.status == AppointmentStatus.Booked && (it.day > now.day || (it.day == now.day && it.start >= now.minute)) }.minWithOrNull(Schedule.byTime)
    }
    val people = view.people
    val nextFree = remember(state.appointments, state.shifts, view.service, view.clinicId, draft.patientId, draft.step, now) {
        val service = view.service
        if (service == null || draft.step != 2) {
            emptyMap()
        } else {
            people.associate { person ->
                person.id to Schedule.freeSlots(state.diary, SlotSearch(view.clinicId, service, person.id, now.day, draft.patientId, limit = 1), now).firstOrNull()
            }
        }
    }
    val firstFree = nextFree.values.filterNotNull().minWithOrNull(compareBy({ it.day }, { it.start }))
    val clinicName = view.clinic?.name ?: Words.Common.CLINIC
    val ownHours = draft.day?.let { day -> view.clinic?.let { Schedule.hoursOn(it, day) } }
    val picked = view.picked

    // The key gives each step a page of its own, so a new step opens at the top.
    key(draft.step) {
        BookScreen(
            model = BookModel(
                loadStatus = loadStatus(desk, "book"),
                words = Words.Book,
                stage = stages[draft.step.coerceIn(0, Booking.STEPS - 1)],
                steps = Words.Book.STEPS.mapIndexed { index, label -> PMStep(label = label, error = tried && index == draft.step && errors.isNotEmpty()) },
                stepIndex = draft.step.toDouble(),
                resumed = resumed && draft.step == (state.bookingDraft?.step ?: -1),
                errors = errors.map { PMErrorSummaryError(it.text, fieldId(it.field)) },
                locale = format.locale.toLanguageTag(),
                today = calendarDate(now.day),
                patientOptions = patientOptions,
                patientId = draft.patientId,
                patientQuery = query,
                patientError = errorOf(BookField.Patient),
                hasPatient = patient != null,
                patientName = patient?.name ?: "",
                patientFacts = patient?.let { p ->
                    listOf(
                        item(Words.Book.BORN, Words.Book.bornDetail(format.date(p.dob), Words.Common.years(Time.ageOn(p.dob, now.day)))),
                        item(Words.Book.PHONE, Format.phone(p.phone)),
                        item(Words.Book.HOME_CLINIC, state.clinic(p.clinicId)?.name ?: Words.Common.CLINIC),
                        item(Words.Book.ALLERGIES, p.allergies.ifBlank { Words.Book.NO_ALLERGIES }),
                        item(
                            Words.Book.NEXT_VISIT,
                            nextVisit?.let { Words.Book.nextDetail(state.serviceName(it.serviceId), format.day(it.day, now.day), format.time(it.start)) } ?: Words.Book.NO_NEXT,
                        ),
                    )
                }.orEmpty(),
                canRegister = state.can.records,
                clinicOptions = options(state.clinics.map { it.id to it.name }),
                clinicId = view.clinicId,
                groupOptions = options(ServiceGroup.entries.map { it.value to Words.group(it) }),
                group = group,
                serviceOptions = state.services.filter { it.group.value == group }.map {
                    PMRadioOption(value = it.id, label = Words.Book.serviceOption(it.name, Format.duration(it.minutes), format.money(it.price)))
                },
                serviceId = draft.serviceId,
                serviceError = errorOf(BookField.Service),
                staffOptions = listOf(
                    PMChoiceCardOption(
                        value = BookingDraft.ANY,
                        label = Words.Book.STAFF_ANY,
                        description = firstFree?.let { "${Words.Book.STAFF_ANY_HELP}. ${Words.Book.nextFree(format.day(it.day, now.day), format.time(it.start))}" } ?: Words.Book.STAFF_ANY_HELP,
                    ),
                ) + people.map { person ->
                    PMChoiceCardOption(
                        value = person.id,
                        label = person.name,
                        description = nextFree[person.id]?.let { Words.Book.nextFree(format.day(it.day, now.day), format.time(it.start)) } ?: Words.Book.NO_FREE,
                    )
                },
                staffId = draft.staffId ?: "",
                staffError = errorOf(BookField.Staff),
                from = calendarDate(view.from),
                foundHelp = view.service?.let { Words.Book.foundHelp(it.name, Format.duration(it.minutes)) } ?: "",
                slotOptions = view.found.map { slot ->
                    PMChoiceCardOption(value = slot.key, label = Words.Book.slot(format.day(slot.day, now.day), format.time(slot.start)), description = state.personName(slot.staffId))
                },
                slot = draft.slot ?: "",
                slotError = errorOf(BookField.Slot),
                noneFound = view.service != null && view.found.isEmpty(),
                own = draft.own,
                ownDay = draft.day?.let(::calendarDate),
                ownDayError = errorOf(BookField.OwnDay),
                ownHours = when {
                    draft.day == null -> ""
                    ownHours == null -> Words.Book.ownClosed(clinicName)
                    else -> Words.Book.ownHours(clinicName, format.span(ownHours.open, ownHours.close - ownHours.open))
                },
                ownStart = timeOf(draft.ownStart),
                ownStartError = errorOf(BookField.OwnStart),
                ownMinutes = view.minutes.toDouble(),
                ownMinutesError = errorOf(BookField.OwnLength),
                minutesSuffix = "min",
                summary = listOfNotNull(
                    patient?.let { item(Words.Book.CONFIRM_PATIENT, it.name) },
                    view.service?.let { item(Words.Book.CONFIRM_SERVICE, Words.Book.serviceDetail(it.name, Format.duration(view.minutes))) },
                    picked?.let { item(Words.Book.CONFIRM_WITH, state.personName(it.staffId)) },
                    picked?.let { item(Words.Book.CONFIRM_WHEN, Words.Book.whenDetail(format.longDay(it.day), format.span(it.start, it.minutes))) },
                    item(Words.Book.CONFIRM_WHERE, clinicName),
                    view.service?.let { item(Words.Book.PRICE, format.money(it.price)) },
                ),
                note = draft.note,
                reminder = draft.reminder,
                reminds = patient?.consents?.contains(Consent.Reminders) == true,
                fromWaitlist = draft.waitlistId != null,
                canGoBack = draft.step > 0,
                last = draft.step == Booking.STEPS - 1,
            ),
            actions = object : BookActions {
                override fun onStepSelect(index: Double) {
                    if (index.toInt() < draft.step) change(draft.copy(step = index.toInt()))
                }

                override fun onPatientChange(value: String?) {
                    change(draft.copy(patientId = value, slot = null))
                    state.patient(value)?.let { query = it.name }
                }

                override fun onPatientQueryChange(value: String) {
                    query = value
                }

                override fun onRegister() {
                    desk.dispatch(Action.SetPatientDraft(PatientDraft(first = query.trim().substringBefore(" "), last = query.trim().substringAfter(" ", ""), forBooking = true)))
                    desk.router.open(Destination.Intake)
                }

                override fun onClinicChange(value: String?) {
                    value?.let { change(draft.copy(clinicId = it, slot = null, staffId = BookingDraft.ANY)) }
                }

                override fun onGroupChange(value: String?) {
                    value?.let {
                        group = it
                        if (view.service?.group?.value != it) change(draft.copy(serviceId = null, slot = null))
                    }
                }

                override fun onServiceChange(value: String) {
                    change(draft.copy(serviceId = value, slot = null, ownMinutes = null, staffId = draft.staffId?.takeIf { id -> id == BookingDraft.ANY || people.none { it.id == id } }?.let { BookingDraft.ANY } ?: draft.staffId))
                }

                override fun onStaffChange(value: String) {
                    change(draft.copy(staffId = value, slot = null))
                }

                override fun onFromChange(value: PMCalendarDate?) {
                    value?.let { change(draft.copy(day = it.dayString(), slot = null)) }
                }

                override fun onSlotChange(value: String) {
                    change(draft.copy(slot = value))
                }

                override fun onOwnChange(next: Boolean) {
                    val chosen = view.chosen
                    change(
                        draft.copy(
                            own = next,
                            day = chosen?.day ?: draft.day ?: now.day,
                            ownStart = chosen?.start ?: draft.ownStart,
                            staffId = if (next && chosen != null && draft.staffId == BookingDraft.ANY) chosen.staffId else draft.staffId,
                        ),
                    )
                }

                override fun onOwnDayChange(value: PMCalendarDate?) {
                    change(draft.copy(day = value?.dayString()))
                }

                override fun onOwnStartChange(value: PMTime?) {
                    change(draft.copy(ownStart = value?.minutes()))
                }

                override fun onOwnMinutesChange(value: Double?) {
                    change(draft.copy(ownMinutes = value?.toInt()))
                }

                override fun onNoteChange(value: String) {
                    change(draft.copy(note = value))
                }

                override fun onReminderChange(next: Boolean) {
                    change(draft.copy(reminder = next))
                }

                override fun onPrevious() {
                    if (draft.step > 0) change(draft.copy(step = draft.step - 1))
                }

                override fun onNext() {
                    val refused = Booking.errors(view, draft.step)
                    if (refused.isNotEmpty()) {
                        tried = true
                        return
                    }
                    if (draft.step < Booking.STEPS - 1) {
                        change(draft.copy(step = draft.step + 1))
                        return
                    }
                    val visit = Booking.appointment(state, view, now, desk.newId("a-"), desk.event(EventKind.Booked))
                    if (visit == null) {
                        desk.notify(Words.Book.TAKEN, success = false)
                        change(draft.copy(step = 3, slot = null))
                        return
                    }
                    val name = state.patientName(visit.patientId)
                    desk.run(Action.Book(visit, draft.waitlistId, Words.Book.said(name, format.day(visit.day, now.day), format.time(visit.start))))
                    desk.dispatch(Action.SetBookingDraft(null))
                    desk.router.back()
                }

                override fun onStartAgain() {
                    query = ""
                    change(BookingDraft())
                }

                override fun onClose() {
                    desk.router.back()
                }
            },
        )
    }
}
