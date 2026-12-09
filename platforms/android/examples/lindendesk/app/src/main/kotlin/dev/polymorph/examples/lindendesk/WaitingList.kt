// The waiting list: the people who want an earlier time than the diary has, each with the free
// times that fit what they asked for, and the dialog that adds someone. Written by hand: the
// detail finds its free times as it is drawn, and each carries its own Book button.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val ALL = "all"

@Composable
fun WaitingRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val scope = rememberCoroutineScope()
    var clinic by rememberSaveable { mutableStateOf(ALL) }
    var adding by rememberSaveable { mutableStateOf(false) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    val entries = state.waitlist.filter { clinic == ALL || it.clinicId == clinic }.sortedBy { it.added }
    val selected = entries.firstOrNull { it.id == app.waitingId }
    // MasterDetailPage draws `empty` as `ready`, so the list draws the empty state itself.
    val status = loadStatus(desk, "waiting", empty = entries.isEmpty())
    PMMasterDetailPage(
        loadStatus = status,
        onRetry = { desk.loads.retry("waiting") },
        title = Words.Waiting.TITLE,
        description = Words.Waiting.description(state.waitlist.size),
        actions = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMSelect(
                    options = options(listOf(ALL to Words.Common.ALL_CLINICS) + state.clinics.map { it.id to it.name }),
                    value = clinic,
                    onChange = { clinic = it ?: ALL },
                    ariaLabel = Words.Waiting.CLINIC,
                    size = PMControlSize.Sm,
                )
                if (state.can.desk) {
                    PMButton(label = Words.Waiting.ADD, icon = PMIconRole.Add, appearance = PMButtonAppearance.SolidAccent, size = PMControlSize.Sm, onClick = { adding = true })
                }
            }
        },
        listLabel = Words.Waiting.LIST,
        emptyState = PMEmptyStateProps(title = Words.Waiting.PICK_TITLE, icon = PMIconRole.Time, description = Words.Waiting.PICK_BODY),
        backLabel = Words.Waiting.BACK,
        onBack = { app.waitingId = null },
        onRefresh = {
            scope.launch {
                refreshing = true
                delay(600)
                refreshing = false
            }
        },
        refreshing = refreshing,
        list = {
            if (status == PMLoadStatus.Empty) {
                PMEmptyState(
                    title = Words.Waiting.NONE_TITLE,
                    icon = PMIconRole.Time,
                    description = if (state.waitlist.isEmpty()) Words.Waiting.NONE_BODY else Words.Waiting.NONE_FILTERED,
                )
            }
            else PMList(label = Words.Waiting.LIST) {
                entries.forEach { entry ->
                    PMListItem(
                        title = state.patientName(entry.patientId),
                        description = Words.Waiting.item(state.serviceName(entry.serviceId), maxOf(0, Time.daysBetween(entry.added, now.day))),
                        meta = state.clinic(entry.clinicId)?.name,
                        current = entry.id == selected?.id,
                        onSelect = { app.waitingId = entry.id },
                    )
                }
            }
        },
        detail = selected?.let { { WaitingDetail(app, state, now, it) } },
    )
    WaitDialog(app, state, now, open = adding, onClose = { adding = false }, patientId = null)
}

@Composable
private fun WaitingDetail(app: LindenDeskModel, state: AppState, now: Now, entry: WaitlistEntry) {
    val desk = app.desk
    val format = state.format
    val patient = state.patient(entry.patientId)
    val service = state.service(entry.serviceId)
    var removing by rememberSaveable(entry.id) { mutableStateOf(false) }
    val slots = remember(state.appointments, state.shifts, entry, now) {
        service?.let {
            Schedule.freeSlots(state.diary, SlotSearch(entry.clinicId, it, entry.staffId, now.day, entry.patientId, parts = entry.parts, limit = 5), now)
        }.orEmpty()
    }
    val name = state.patientName(entry.patientId)
    PMStack(gap = PMSpaceStep.S5) {
        PMCard(title = name, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMDescriptionList(
                items = listOf(
                    PMDescriptionListItem(Words.Waiting.SERVICE) { PMText(service?.name ?: Words.Common.UNKNOWN_SERVICE) },
                    PMDescriptionListItem(Words.Waiting.STAFF) { PMText(entry.staffId?.let(state::personName) ?: Words.Common.ANYONE) },
                    PMDescriptionListItem(Words.Waiting.PARTS) { PMText(if (entry.parts.isEmpty()) Words.Waiting.ANY_TIME else entry.parts.joinToString(", ") { Words.dayPart(it) }) },
                    PMDescriptionListItem(Words.Waiting.NOTE) { PMText(entry.note.ifBlank { Words.Waiting.NO_NOTE }) },
                    PMDescriptionListItem(Words.Waiting.ADDED) { PMText(format.date(entry.added)) },
                    PMDescriptionListItem(Words.Waiting.PHONE) { PMText(patient?.phone?.let(Format::phone) ?: "") },
                ),
            )
        }
        PMCard(title = Words.Waiting.TIMES, headingLevel = PMCardHeadingLevel.HeadingLevel2, description = Words.Waiting.TIMES_HELP) {
            if (slots.isEmpty()) {
                PMText(text = Words.Waiting.NO_TIMES, tone = PMTextTone.Secondary)
            } else {
                PMList(label = Words.Waiting.TIMES) {
                    slots.forEach { slot ->
                        val time = Words.Waiting.slot(format.day(slot.day, now.day), format.time(slot.start))
                        PMListItem(
                            title = time,
                            description = state.personName(slot.staffId),
                            trailing = if (state.can.desk) {
                                {
                                    PMButton(
                                        label = Words.Waiting.OFFER,
                                        appearance = PMButtonAppearance.OutlineNeutral,
                                        size = PMControlSize.Sm,
                                        onClick = { bookWaiting(app, state, now, entry, slot, time) },
                                    )
                                }
                            } else {
                                null
                            },
                        )
                    }
                }
            }
        }
        PMInline(gap = PMSpaceStep.S2, wrap = true) {
            PMButton(
                label = Words.Waiting.RECORD,
                icon = PMIconRole.User,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = { desk.router.open(Destination.PatientRecord(entry.patientId)) },
            )
            if (state.can.desk) {
                PMButton(label = Words.Waiting.REMOVE, icon = PMIconRole.Remove, appearance = PMButtonAppearance.OutlineDanger, onClick = { removing = true })
            }
        }
    }
    PMConfirmDialog(
        title = Words.Waiting.removeTitle(name),
        description = Words.Waiting.REMOVE_BODY,
        confirmLabel = Words.Waiting.REMOVE_CONFIRM,
        cancelLabel = Words.Waiting.REMOVE_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = removing,
        onOpenChange = { removing = it },
        onConfirm = {
            removing = false
            app.waitingId = null
            desk.run(Action.RemoveWait(entry.id, Words.Waiting.removed(name)))
        },
    )
}

private fun bookWaiting(app: LindenDeskModel, state: AppState, now: Now, entry: WaitlistEntry, slot: Slot, time: String) {
    val desk = app.desk
    val ask = SlotAsk(slot.clinicId, slot.staffId, slot.day, slot.start, slot.minutes, entry.patientId)
    val room = Schedule.roomFor(state.diary, ask)
    if (Schedule.checkSlot(state.diary, ask, now) != null || room == null) {
        desk.notify(Words.Waiting.NO_ROOM, success = false)
        return
    }
    val patient = state.patient(entry.patientId)
    val visit = Appointment(
        id = desk.newId("a-"),
        patientId = entry.patientId,
        staffId = slot.staffId,
        clinicId = slot.clinicId,
        roomId = room,
        serviceId = entry.serviceId,
        day = slot.day,
        start = slot.start,
        minutes = slot.minutes,
        status = AppointmentStatus.Booked,
        note = entry.note,
        reminder = patient?.consents?.contains(Consent.Reminders) == true,
        history = listOf(desk.event(EventKind.Booked)),
    )
    app.waitingId = null
    desk.run(Action.Book(visit, entry.id, Words.Waiting.booked(state.patientName(entry.patientId), time)))
}

/** Adds someone to the waiting list, for the patient given or one found by name. */
@Composable
fun WaitDialog(app: LindenDeskModel, state: AppState, now: Now, open: Boolean, onClose: () -> Unit, patientId: String?) {
    val desk = app.desk
    var chosen by rememberSaveable(patientId) { mutableStateOf(patientId) }
    var query by rememberSaveable(patientId) { mutableStateOf(state.patient(patientId)?.name ?: "") }
    var clinicId by rememberSaveable(patientId) { mutableStateOf(state.patient(patientId)?.clinicId ?: state.clinicShown(now.day)) }
    var serviceId by rememberSaveable(patientId) { mutableStateOf<String?>(null) }
    var staffId by rememberSaveable(patientId) { mutableStateOf(BookingDraft.ANY) }
    var parts by rememberSaveable(patientId) { mutableStateOf(listOf<String>()) }
    var note by rememberSaveable(patientId) { mutableStateOf("") }
    var tried by rememberSaveable(patientId) { mutableStateOf(false) }
    val service = state.service(serviceId)
    val people = service?.let { Schedule.offering(state.diary, it, clinicId) }.orEmpty()
    val duplicate = chosen != null && serviceId != null &&
        state.waitlist.any { it.patientId == chosen && it.serviceId == serviceId && it.clinicId == clinicId }
    val patientError = if (tried && chosen == null) Words.WaitDialog.PATIENT_REQUIRED else null
    val serviceError = when {
        !tried -> null
        serviceId == null -> Words.WaitDialog.SERVICE_REQUIRED
        duplicate -> Words.WaitDialog.DUPLICATE
        else -> null
    }
    val words = query.trim().lowercase().split(" ").filter(String::isNotBlank)
    val matches = if (words.isEmpty()) {
        emptyList()
    } else {
        state.patients.filter { p -> words.all { w -> p.first.lowercase().startsWith(w) || p.last.lowercase().startsWith(w) } }.take(20)
    }
    val reset = {
        chosen = patientId
        serviceId = null
        staffId = BookingDraft.ANY
        parts = emptyList()
        note = ""
        tried = false
    }
    PMDialog(
        title = Words.WaitDialog.TITLE,
        description = Words.WaitDialog.DESCRIPTION,
        open = open,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = Words.WaitDialog.KEEP, appearance = PMButtonAppearance.OutlineNeutral, onClick = onClose)
                PMButton(
                    label = Words.WaitDialog.CONFIRM,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        tried = true
                        val who = chosen
                        val what = serviceId
                        if (who != null && what != null && !duplicate) {
                            val entry = WaitlistEntry(
                                id = desk.newId("w-"),
                                patientId = who,
                                clinicId = clinicId,
                                serviceId = what,
                                staffId = staffId.takeUnless { it == BookingDraft.ANY },
                                parts = parts.map { value -> DayPart.entries.first { it.value == value } },
                                note = note.trim(),
                                added = now.day,
                            )
                            desk.run(Action.AddWait(entry, Words.WaitDialog.said(state.patientName(who))))
                            reset()
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(
                title = Words.WaitDialog.ERRORS,
                errors = listOfNotNull(patientError?.let { PMErrorSummaryError(it, "wait-patient") }, serviceError?.let { PMErrorSummaryError(it, "wait-service") }),
            )
            if (patientId == null) {
                PMFormField(label = Words.WaitDialog.PATIENT, error = patientError, required = true, id = "wait-patient") {
                    PMCombobox(
                        options = (matches + listOfNotNull(state.patient(chosen))).distinctBy { it.id }.map {
                            PMComboboxOption(value = it.id, label = it.name, description = Words.Book.patientOption(state.format.date(it.dob), Format.phone(it.phone)))
                        },
                        value = chosen,
                        onChange = { value ->
                            chosen = value
                            state.patient(value)?.let {
                                query = it.name
                                clinicId = it.clinicId
                            }
                        },
                        inputValue = query,
                        onInputChange = { query = it },
                        placeholder = Words.WaitDialog.PATIENT_PLACEHOLDER,
                        emptyMessage = Words.WaitDialog.PATIENT_NONE,
                        filter = dev.polymorph.ui.PMComboboxFilter.Off,
                    )
                }
            }
            PMFormField(label = Words.WaitDialog.CLINIC, required = true) {
                PMSelect(options = options(state.clinics.map { it.id to it.name }), value = clinicId, onChange = { value -> value?.let { clinicId = it } })
            }
            PMFormField(label = Words.WaitDialog.SERVICE, error = serviceError, required = true, id = "wait-service") {
                PMSelect(
                    options = options(state.services.map { it.id to "${it.name} · ${Words.group(it.group)}" }),
                    value = serviceId,
                    placeholder = Words.WaitDialog.SERVICE_PLACEHOLDER,
                    onChange = {
                        serviceId = it
                        staffId = BookingDraft.ANY
                    },
                )
            }
            PMFormField(label = Words.WaitDialog.STAFF) {
                PMSelect(
                    options = options(listOf(BookingDraft.ANY to Words.Common.ANYONE) + people.map { it.id to it.name }),
                    value = staffId,
                    onChange = { staffId = it ?: BookingDraft.ANY },
                    disabled = service == null,
                )
            }
            PMFormField(label = Words.WaitDialog.PARTS, description = Words.WaitDialog.PARTS_HELP) {
                PMCheckboxGroup(
                    options = DayPart.entries.map { PMCheckboxGroupOption(value = it.value, label = Words.dayPart(it)) },
                    value = parts,
                    onChange = { parts = it },
                )
            }
            PMFormField(label = Words.WaitDialog.NOTE) {
                PMTextarea(value = note, onChange = { note = it }, placeholder = Words.WaitDialog.NOTE_PLACEHOLDER, rows = 2.0, autosize = true)
            }
        }
    }
}
