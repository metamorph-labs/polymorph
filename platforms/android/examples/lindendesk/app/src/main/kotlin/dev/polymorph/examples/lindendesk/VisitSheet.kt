// A visit, opened from any screen that lists one: its details, note and history in a sheet, the
// status changes the desk makes from it, and the three dialogs it opens: cancel with a reason,
// offer the freed time to the waiting list, and move to another time.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTimeInput
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone

/** Which sheet or dialog is open over the screens, and for which visit. */
class Sheets {
    var visitId by mutableStateOf<String?>(null)
        private set
    var cancelling by mutableStateOf(false)
    var moving by mutableStateOf(false)

    /** The visit whose freed time is offered to the waiting list. */
    var offering by mutableStateOf<String?>(null)

    fun open(id: String) {
        visitId = id
        cancelling = false
        moving = false
    }

    fun close() {
        visitId = null
        cancelling = false
        moving = false
        offering = null
    }
}

@Composable
fun VisitSheets(app: LindenDeskModel, state: AppState, now: Now) {
    val sheets = app.sheets
    val visit = state.visit(sheets.visitId)
    PMDrawer(
        title = visit?.let { state.patientName(it.patientId) } ?: Words.Visit.MISSING,
        side = PMDrawerSide.Bottom,
        size = PMControlSize.Lg,
        open = sheets.visitId != null && !sheets.cancelling && !sheets.moving,
        onOpenChange = { if (!it) sheets.close() },
        description = visit?.let {
            Words.Visit.description(state.serviceName(it.serviceId), state.format.day(it.day, now.day), state.format.span(it.start, it.minutes))
        },
        closeLabel = Words.Visit.CLOSE,
        footer = visit?.let { { VisitActions(app, state, now, it) } },
    ) {
        if (visit == null) {
            PMText(text = Words.Visit.MISSING, tone = PMTextTone.Secondary)
        } else {
            VisitBody(app, state, now, visit)
        }
    }
    visit?.let {
        CancelDialog(app, state, now, it)
        MoveDialog(app, state, now, it)
    }
    OfferDialog(app, state, now)
}

@Composable
private fun VisitBody(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment) {
    val format = state.format
    val patient = state.patient(visit.patientId)
    val service = state.service(visit.serviceId)
    var note by rememberSaveable(visit.id) { mutableStateOf(visit.note) }
    val late = Schedule.lateBy(visit, now)
    PMStack(gap = PMSpaceStep.S5) {
        if (late >= 5) {
            PMAlert(text = Words.Visit.lateAlert(late, patient?.phone?.let(Format::phone) ?: ""), tone = PMAlertTone.Warning)
        }
        PMInline(gap = PMSpaceStep.S2) { StatusBadge(visit.status, late) }
        PMDescriptionList(
            items = buildList {
                add(PMDescriptionListItem(Words.Visit.WHEN) { PMText(Words.Visit.whenDetail(format.longDay(visit.day), format.span(visit.start, visit.minutes), Format.duration(visit.minutes))) })
                add(PMDescriptionListItem(Words.Visit.WITH) { PMText(state.personName(visit.staffId)) })
                add(PMDescriptionListItem(Words.Visit.WHERE) { PMText(Words.Visit.whereDetail(state.clinic(visit.clinicId)?.name ?: Words.Common.CLINIC, state.roomName(visit.clinicId, visit.roomId))) })
                add(PMDescriptionListItem(Words.Visit.SERVICE) { PMText(service?.let { Words.Visit.serviceDetail(it.name, format.money(it.price)) } ?: Words.Common.UNKNOWN_SERVICE) })
                patient?.let {
                    add(PMDescriptionListItem(Words.Visit.PATIENT) { PMText(Words.Visit.patientDetail(Words.Common.years(Time.ageOn(it.dob, now.day)), Format.phone(it.phone))) })
                }
                add(PMDescriptionListItem(Words.Visit.REMINDER) { PMText(if (visit.reminder) Words.Visit.REMINDER_ON else Words.Visit.REMINDER_OFF) })
                visit.cancelReason?.let { reason ->
                    add(PMDescriptionListItem(Words.Visit.CANCELLED) {
                        PMText(listOfNotNull(Words.cancelReason(reason), visit.cancelNote?.takeIf(String::isNotBlank)).joinToString(". "))
                    })
                }
            },
        )
        if (state.can.desk) {
            PMFormField(label = Words.Visit.NOTE) {
                PMTextarea(value = note, onChange = { note = it }, placeholder = Words.Visit.NOTE_PLACEHOLDER, rows = 2.0, autosize = true)
            }
            if (note != visit.note) {
                PMButton(
                    label = Words.Visit.SAVE_NOTE,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = {
                        app.desk.dispatch(Action.VisitNote(visit.id, note.trim()))
                        app.desk.notify(Words.Visit.NOTE_SAVED)
                    },
                )
            }
        } else if (visit.note.isNotBlank()) {
            PMDescriptionList(items = listOf(PMDescriptionListItem(Words.Visit.NOTE) { PMText(visit.note) }))
        }
        PMHeading(children = Words.Visit.HISTORY, level = PMHeadingLevel.Level3)
        PMTimeline(
            label = Words.Visit.HISTORY_LABEL,
            events = visit.history.reversed().map { event ->
                PMTimelineEvent(
                    title = Words.Visit.event(event.kind),
                    time = format.moment(event.at),
                    detail = listOfNotNull(Words.Visit.eventBy(state.personName(event.actorId)), event.detail).joinToString(" · "),
                    tone = when (event.kind) {
                        EventKind.Cancelled, EventKind.NoShow -> PMTimelineTone.Danger
                        EventKind.Completed -> PMTimelineTone.Success
                        EventKind.Arrived -> PMTimelineTone.Info
                        else -> PMTimelineTone.Neutral
                    },
                )
            },
        )
        PMButton(
            label = Words.Visit.RECORD,
            icon = PMIconRole.User,
            appearance = PMButtonAppearance.GhostNeutral,
            onClick = {
                app.sheets.close()
                app.desk.router.open(Destination.PatientRecord(visit.patientId))
            },
        )
    }
}

/** What the desk can do with the visit now, its next step first. */
@Composable
private fun VisitActions(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment) {
    if (!state.can.desk) return
    val desk = app.desk
    val sheets = app.sheets
    val started = visit.day < now.day || (visit.day == now.day && visit.start <= now.minute)
    PMInline(gap = PMSpaceStep.S2, wrap = true) {
        when (visit.status) {
            AppointmentStatus.Booked -> {
                PMMenu(
                    trigger = { PMButton(label = Words.Visit.MORE, icon = PMIconRole.Overflow, appearance = PMButtonAppearance.OutlineNeutral) },
                    items = buildList {
                        add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Visit.MOVE, icon = PMIconRole.Calendar) { sheets.moving = true }))
                        if (started) {
                            add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Visit.NO_SHOW, icon = PMIconRole.Warning) { setStatus(desk, state, visit, AppointmentStatus.NoShow) }))
                        }
                        add(PMMenuEntry.Separator)
                        add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Visit.CANCEL, icon = PMIconRole.Close, tone = PMMenuItemEntryTone.Danger) { sheets.cancelling = true }))
                    },
                )
                if (visit.day == now.day) {
                    PMButton(label = Words.Visit.CHECK_IN, icon = PMIconRole.Confirm, appearance = PMButtonAppearance.SolidAccent, onClick = { setStatus(desk, state, visit, AppointmentStatus.Arrived) })
                } else {
                    PMButton(label = Words.Visit.MOVE, icon = PMIconRole.Calendar, appearance = PMButtonAppearance.SolidAccent, onClick = { sheets.moving = true })
                }
            }
            AppointmentStatus.Arrived -> {
                PMButton(label = Words.Visit.UNDO_CHECK_IN, appearance = PMButtonAppearance.OutlineNeutral, onClick = { setStatus(desk, state, visit, AppointmentStatus.Booked) })
                PMButton(label = Words.Visit.COMPLETE, icon = PMIconRole.Success, appearance = PMButtonAppearance.SolidAccent, onClick = { setStatus(desk, state, visit, AppointmentStatus.Completed) })
            }
            AppointmentStatus.Completed ->
                PMButton(label = Words.Visit.REOPEN, appearance = PMButtonAppearance.OutlineNeutral, onClick = { setStatus(desk, state, visit, AppointmentStatus.Arrived) })
            AppointmentStatus.NoShow ->
                PMButton(label = Words.Visit.UNDO_NO_SHOW, appearance = PMButtonAppearance.OutlineNeutral, onClick = { setStatus(desk, state, visit, AppointmentStatus.Arrived) })
            AppointmentStatus.Cancelled -> {
                val ask = SlotAsk(visit.clinicId, visit.staffId, visit.day, visit.start, visit.minutes, visit.patientId, ignoreId = visit.id)
                val free = Schedule.checkSlot(state.diary, ask, now) == null
                if (free) {
                    PMButton(
                        label = Words.Visit.RESTORE,
                        icon = PMIconRole.Undo,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = {
                            desk.run(Action.Status(visit.id, AppointmentStatus.Booked, desk.event(EventKind.Restored), Words.Visit.restored(state.patientName(visit.patientId))))
                        },
                    )
                } else {
                    PMText(text = Words.Visit.RESTORE_REFUSED, tone = PMTextTone.Secondary)
                    PMButton(
                        label = Words.Visit.BOOK_AGAIN,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = {
                            desk.dispatch(
                                Action.SetBookingDraft(
                                    BookingDraft(step = 2, patientId = visit.patientId, clinicId = visit.clinicId, serviceId = visit.serviceId, staffId = visit.staffId),
                                ),
                            )
                            sheets.close()
                            desk.router.open(Destination.Book)
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun CancelDialog(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment) {
    val sheets = app.sheets
    var reason by rememberSaveable(visit.id) { mutableStateOf<String?>(null) }
    var note by rememberSaveable(visit.id) { mutableStateOf("") }
    var tried by rememberSaveable(visit.id) { mutableStateOf(false) }
    val chosen = reason?.let { value -> CancelReason.entries.firstOrNull { it.value == value } }
    val reasonError = if (tried && chosen == null) Words.CancelVisit.REASON_REQUIRED else null
    val noteError = if (tried && chosen == CancelReason.Other && note.isBlank()) Words.CancelVisit.NOTE_REQUIRED else null
    val patient = state.patientName(visit.patientId)
    val confirm = {
        tried = true
        if (chosen != null && !(chosen == CancelReason.Other && note.isBlank())) {
            val desk = app.desk
            desk.run(Action.Cancel(visit.id, chosen, note.trim(), desk.event(EventKind.Cancelled, Words.cancelReason(chosen)), Words.CancelVisit.said(patient)))
            val freed = visit.copy(status = AppointmentStatus.Cancelled)
            sheets.close()
            if (visit.day >= now.day && Schedule.waitersFor(state.diary, state.waitlist, freed).isNotEmpty()) sheets.offering = visit.id
            reason = null
            note = ""
            tried = false
        }
    }
    PMDialog(
        title = Words.CancelVisit.TITLE,
        description = Words.CancelVisit.description(patient, state.format.day(visit.day, now.day), state.format.time(visit.start)),
        open = sheets.cancelling,
        onOpenChange = { if (!it) sheets.cancelling = false },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = Words.CancelVisit.KEEP, appearance = PMButtonAppearance.OutlineNeutral, onClick = { sheets.cancelling = false })
                PMButton(label = Words.CancelVisit.CONFIRM, appearance = PMButtonAppearance.SolidDanger, onClick = confirm)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(
                title = Words.CancelVisit.ERRORS,
                errors = listOfNotNull(
                    reasonError?.let { PMErrorSummaryError(it, "cancel-reason") },
                    noteError?.let { PMErrorSummaryError(it, "cancel-note") },
                ),
            )
            PMFormField(label = Words.CancelVisit.REASON, error = reasonError, required = true, id = "cancel-reason") {
                PMRadioGroup(
                    options = Words.CANCEL_REASONS.map { PMRadioOption(value = it.value, label = Words.cancelReason(it)) },
                    value = reason,
                    onChange = { reason = it },
                )
            }
            PMFormField(
                label = Words.CancelVisit.NOTE,
                description = Words.CancelVisit.NOTE_HELP,
                error = noteError,
                required = chosen == CancelReason.Other,
                id = "cancel-note",
            ) {
                PMTextarea(value = note, onChange = { note = it }, rows = 2.0, autosize = true)
            }
        }
    }
}

/** The waiting-list entries a freed time fits, each with Offer, which books it and takes them off the list. */
@Composable
private fun OfferDialog(app: LindenDeskModel, state: AppState, now: Now) {
    val sheets = app.sheets
    val freed = state.visit(sheets.offering)
    val waiters = freed?.let { Schedule.waitersFor(state.diary, state.waitlist, it) }.orEmpty()
    LaunchedEffect(freed?.id, waiters.isEmpty()) { if (freed != null && waiters.isEmpty()) sheets.offering = null }
    val format = state.format
    PMDialog(
        title = Words.Offer.TITLE,
        description = freed?.let { Words.Offer.description(format.day(it.day, now.day), format.span(it.start, it.minutes), state.personName(it.staffId)) },
        open = freed != null && waiters.isNotEmpty(),
        onOpenChange = { if (!it) sheets.offering = null },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMButton(label = Words.Offer.SKIP, appearance = PMButtonAppearance.OutlineNeutral, onClick = { sheets.offering = null })
        },
    ) {
        if (freed != null) {
            PMList(label = Words.Offer.LIST) {
                waiters.forEach { entry ->
                    val patient = state.patientName(entry.patientId)
                    val service = state.service(entry.serviceId)
                    PMListItem(
                        title = patient,
                        description = Words.Offer.detail(service?.name ?: Words.Common.UNKNOWN_SERVICE, maxOf(0, Time.daysBetween(entry.added, now.day))),
                        trailing = {
                            PMButton(
                                label = Words.Offer.GIVE,
                                ariaLabel = Words.Offer.giveLabel(patient),
                                appearance = PMButtonAppearance.OutlineNeutral,
                                size = PMControlSize.Sm,
                                onClick = { offer(app, state, now, freed, entry) },
                            )
                        },
                    )
                }
            }
        }
    }
}

private fun offer(app: LindenDeskModel, state: AppState, now: Now, freed: Appointment, entry: WaitlistEntry) {
    val desk = app.desk
    val service = state.service(entry.serviceId) ?: return
    val ask = SlotAsk(freed.clinicId, freed.staffId, freed.day, freed.start, service.minutes, entry.patientId)
    if (Schedule.checkSlot(state.diary, ask, now) != null) {
        desk.notify(Words.Waiting.NO_ROOM, success = false)
        return
    }
    val room = Schedule.roomFor(state.diary, ask) ?: freed.roomId
    val patient = state.patient(entry.patientId)
    val visit = Appointment(
        id = desk.newId("a-"),
        patientId = entry.patientId,
        staffId = freed.staffId,
        clinicId = freed.clinicId,
        roomId = room,
        serviceId = service.id,
        day = freed.day,
        start = freed.start,
        minutes = service.minutes,
        status = AppointmentStatus.Booked,
        note = entry.note,
        reminder = patient?.consents?.contains(Consent.Reminders) == true,
        history = listOf(desk.event(EventKind.Booked)),
    )
    val name = state.patientName(entry.patientId)
    desk.run(Action.Book(visit, entry.id, Words.Offer.said(name, "${state.format.day(freed.day, now.day)} ${state.format.time(freed.start)}")))
    app.sheets.offering = null
}

@Composable
private fun MoveDialog(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment) {
    val sheets = app.sheets
    val format = state.format
    var day by rememberSaveable(visit.id) { mutableStateOf(visit.day) }
    var start by rememberSaveable(visit.id) { mutableStateOf<Int?>(visit.start) }
    var staffId by rememberSaveable(visit.id) { mutableStateOf(visit.staffId) }
    var tried by rememberSaveable(visit.id) { mutableStateOf(false) }
    val service = state.service(visit.serviceId)
    val clinic = state.clinic(visit.clinicId)
    val people = service?.let { Schedule.offering(state.diary, it, visit.clinicId) }.orEmpty().ifEmpty { listOfNotNull(state.person(visit.staffId)) }
    val hours = clinic?.let { Schedule.hoursOn(it, day) }
    val free = remember(state.appointments, state.shifts, visit.id, staffId, day) {
        service?.let {
            Schedule.freeSlots(state.diary, SlotSearch(visit.clinicId, it.copy(minutes = visit.minutes), staffId, maxOf(day, now.day), visit.patientId, limit = 4, ignoreId = visit.id), now)
        }.orEmpty()
    }
    val ask = start?.let { SlotAsk(visit.clinicId, staffId, day, it, visit.minutes, visit.patientId, ignoreId = visit.id) }
    val same = day == visit.day && start == visit.start && staffId == visit.staffId
    val problem = ask?.let { Schedule.checkSlot(state.diary, it, now) }
    val timeError = when {
        !tried -> null
        start == null -> Words.MoveVisit.TIME_REQUIRED
        same -> Words.MoveVisit.SAME
        problem != null -> state.refusalText(problem, ask)
        else -> null
    }
    val confirm = {
        tried = true
        if (ask != null && !same && problem == null) {
            val desk = app.desk
            val room = Schedule.roomFor(state.diary, ask) ?: visit.roomId
            val patient = state.patientName(visit.patientId)
            desk.run(
                Action.MoveVisit(
                    visit.id,
                    Move(day, ask.start, visit.minutes, staffId, visit.clinicId, room),
                    desk.event(EventKind.Moved, Words.MoveVisit.detail(format.day(visit.day, now.day), format.time(visit.start))),
                    Words.MoveVisit.said(patient, format.day(day, now.day), format.time(ask.start)),
                ),
            )
            sheets.moving = false
            tried = false
        }
    }
    PMDialog(
        title = Words.MoveVisit.TITLE,
        description = Words.MoveVisit.description(state.patientName(visit.patientId), service?.name ?: Words.Common.UNKNOWN_SERVICE, Format.duration(visit.minutes)),
        open = sheets.moving,
        onOpenChange = { if (!it) sheets.moving = false },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMButton(label = Words.MoveVisit.KEEP, appearance = PMButtonAppearance.OutlineNeutral, onClick = { sheets.moving = false })
                PMButton(label = Words.MoveVisit.CONFIRM, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit, onClick = confirm)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(title = Words.MoveVisit.ERRORS, errors = listOfNotNull(timeError?.let { PMErrorSummaryError(it, "move-time") }))
            PMFormField(label = Words.MoveVisit.DAY, required = true) {
                PMDatePicker(
                    value = calendarDate(day),
                    onChange = { date -> date?.let { day = it.dayString() } },
                    minValue = calendarDate(now.day),
                    locale = format.locale.toLanguageTag(),
                    firstDayOfWeek = format.firstDayOfWeek(),
                )
            }
            PMFormField(
                label = Words.MoveVisit.TIME,
                description = clinic?.let { c -> hours?.let { Words.MoveVisit.timeHelp(c.name, format.span(it.open, it.close - it.open)) } ?: Words.MoveVisit.timeClosed(c.name) },
                error = timeError,
                required = true,
                id = "move-time",
            ) {
                PMTimeInput(
                    value = timeOf(start),
                    onChange = { start = it?.minutes() },
                    hourCycle = format.hourCycleInput(),
                    locale = format.locale.toLanguageTag(),
                    invalid = timeError != null,
                )
            }
            PMFormField(label = Words.MoveVisit.STAFF) {
                PMSelect(
                    options = options(people.map { it.id to it.name }),
                    value = staffId,
                    onChange = { value -> value?.let { staffId = it } },
                )
            }
            PMFormField(label = Words.MoveVisit.FREE, description = if (free.isEmpty()) Words.MoveVisit.FREE_NONE else Words.MoveVisit.FREE_HELP) {
                PMInline(gap = PMSpaceStep.S2, wrap = true) {
                    free.forEach { slot ->
                        PMButton(
                            label = Words.MoveVisit.freePick(format.day(slot.day, now.day), format.time(slot.start)),
                            appearance = PMButtonAppearance.OutlineNeutral,
                            size = PMControlSize.Sm,
                            pressed = slot.day == day && slot.start == start && slot.staffId == staffId,
                            onClick = {
                                day = slot.day
                                start = slot.start
                                staffId = slot.staffId
                            },
                        )
                    }
                }
            }
        }
    }
}
