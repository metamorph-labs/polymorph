// Today: the clinic's day at a glance. The desk sees each practitioner's or each room's day with
// the free time between visits, who is due next and who is waiting for a time; a practitioner
// sees their own visits across the clinics. Written by hand: each visit's row carries its own
// status and late time, and each gap its own Book button, which a spec's cases cannot compute.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** What Today counts, for the desk's clinic or the practitioner's own visits. */
private data class DayCounts(val booked: Int, val left: Int, val waiting: Int, val missed: Int, val late: Int, val free: Int)

private fun counts(visits: List<Appointment>, columns: List<DayColumn>, now: Now): DayCounts {
    val held = visits.filter(Schedule::holdsTime)
    val free = columns.flatMap { it.items }.filterIsInstance<DayItem.Gap>().sumOf { gap ->
        maxOf(0, gap.end - maxOf(gap.start, now.minute))
    }
    return DayCounts(
        booked = held.size,
        left = held.count { it.status == AppointmentStatus.Booked && it.start >= now.minute },
        waiting = held.count { it.status == AppointmentStatus.Arrived },
        missed = held.count { it.status == AppointmentStatus.NoShow },
        late = held.count { Schedule.lateBy(it, now) >= 5 },
        free = free,
    )
}

private fun stats(counts: DayCounts) = listOf(
    PMStatProps(label = Words.Today.BOOKED, value = counts.booked.toString(), numeric = true, icon = PMIconRole.Calendar, description = Words.Today.bookedHelp(counts.left)),
    PMStatProps(label = Words.Today.WAITING, value = counts.waiting.toString(), numeric = true, icon = PMIconRole.Time, description = Words.Today.WAITING_HELP),
    PMStatProps(label = Words.Today.MISSED, value = counts.missed.toString(), numeric = true, icon = PMIconRole.Warning, description = Words.Today.missedHelp(counts.late)),
    PMStatProps(label = Words.Today.FREE, value = Format.duration(counts.free), icon = PMIconRole.Add, description = Words.Today.FREE_HELP),
)

@Composable
fun TodayRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val scope = rememberCoroutineScope()
    var refreshing by rememberSaveable { mutableStateOf(false) }
    val refresh = {
        scope.launch {
            refreshing = true
            delay(600)
            desk.tick()
            refreshing = false
        }
        Unit
    }
    if (state.me.role == Role.Practitioner) {
        OwnDay(app, state, now, refreshing, refresh)
    } else {
        ClinicDay(app, state, now, refreshing, refresh)
    }
}

@Composable
private fun ClinicDay(app: LindenDeskModel, state: AppState, now: Now, refreshing: Boolean, refresh: () -> Unit) {
    val desk = app.desk
    val format = state.format
    val day = now.day
    var chosen by rememberSaveable { mutableStateOf<String?>(null) }
    var byRoom by rememberSaveable { mutableStateOf(false) }
    val clinicId = chosen?.takeIf { id -> state.clinics.any { it.id == id } } ?: state.clinicShown(day)
    val clinic = state.clinic(clinicId) ?: state.clinics.first()
    val hours = Schedule.hoursOn(clinic, day)
    val byStaff = Schedule.dayByStaff(state.diary, clinicId, day)
    val columns = if (byRoom) Schedule.dayByRoom(state.diary, clinicId, day) else byStaff
    val visits = Schedule.visitsOn(state.diary.visitsOn(day), day, clinicId)
    val counts = counts(visits, byStaff, now)
    val status = loadStatus(desk, "today")
    PMDashboard(
        loadStatus = status,
        onRetry = { desk.loads.retry("today") },
        title = Words.Today.greeting(Schedule.partOf(now.minute), Format.firstName(state.me.name)),
        description = Words.Today.description(format.longDay(day), clinic.name),
        actions = {
            PMSelect(
                options = options(state.clinics.map { it.id to it.name }),
                value = clinicId,
                onChange = { value -> value?.let { chosen = it } },
                ariaLabel = Words.Today.CLINIC,
                size = PMControlSize.Sm,
            )
        },
        onRefresh = refresh,
        refreshing = refreshing,
        stats = if (hours == null) null else stats(counts),
        primary = {
            PMStack(gap = PMSpaceStep.S5) {
                Time.clockChangeOn(day)?.let { change ->
                    PMAlert(
                        text = Words.Today.clockBody(change.kind, format.time(change.at), Format.duration(change.by)),
                        tone = PMAlertTone.Info,
                        title = Words.Today.clockTitle(change.kind),
                    )
                }
                when {
                    hours == null -> PMEmptyState(
                        title = Words.Today.closedTitle(clinic.name),
                        icon = PMIconRole.Calendar,
                        description = Words.Today.CLOSED_BODY,
                        action = {
                            PMButton(
                                label = Words.Today.CLOSED_ACTION,
                                appearance = PMButtonAppearance.OutlineNeutral,
                                onClick = { desk.router.select(Tab.Calendar) },
                            )
                        },
                    )
                    byStaff.isEmpty() -> PMEmptyState(
                        title = Words.Today.NO_STAFF_TITLE,
                        icon = PMIconRole.Team,
                        description = Words.Today.NO_STAFF_BODY,
                    )
                    else -> {
                        PMSegmentedControl(
                            options = listOf(
                                PMSegmentedControlOption(value = "staff", label = Words.Today.BY_STAFF),
                                PMSegmentedControlOption(value = "room", label = Words.Today.BY_ROOM),
                            ),
                            label = Words.Today.GROUP_BY,
                            value = if (byRoom) "room" else "staff",
                            onChange = { byRoom = it == "room" },
                        )
                        columns.forEach { column -> DayCard(app, state, now, clinic, column, byRoom) }
                    }
                }
            }
        },
        secondary = if (hours == null) null else {
            {
                PMStack(gap = PMSpaceStep.S5) {
                    Arrivals(app, state, now, visits)
                    WaitingCard(app, state, now, clinicId)
                }
            }
        },
    )
}

/** One practitioner's day, or one room's: the visits in time order and the free time between them. */
@Composable
private fun DayCard(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, column: DayColumn, byRoom: Boolean) {
    val format = state.format
    val title = if (byRoom) state.roomName(clinic.id, column.roomId) else column.staff?.name ?: Words.Common.UNKNOWN_PERSON
    val description = when {
        byRoom && column.held == 0 -> Words.Today.ROOM_EMPTY
        byRoom -> column.staff?.name
        else -> column.shift?.let { Words.Today.shift(format.span(it.start, it.end - it.start)) }
    }
    PMCard(
        title = title,
        headingLevel = PMCardHeadingLevel.HeadingLevel3,
        description = description,
        trailing = if (column.held > 0) {
            { PMText(text = Words.Today.column(column.done, column.held), tone = PMTextTone.Secondary) }
        } else {
            null
        },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            if (column.held > 0) {
                PMProgress(value = column.done * 100.0 / column.held, label = Words.Today.columnProgress(title), size = PMControlSize.Sm)
            }
            PMList(label = if (byRoom) Words.Today.roomList(title) else Words.Today.visitList(title)) {
                column.items.forEach { item ->
                    when (item) {
                        is DayItem.Visit -> VisitRow(app, state, now, item.appointment, showStaff = byRoom)
                        is DayItem.Gap -> if (item.end > now.minute && !byRoom) GapRow(app, state, now, clinic, column, item)
                    }
                }
            }
        }
    }
}

@Composable
fun VisitRow(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment, showStaff: Boolean = false, showDay: Boolean = false) {
    val format = state.format
    val service = state.serviceName(visit.serviceId)
    val time = if (showDay) "${format.day(visit.day, now.day)}, ${format.time(visit.start)}" else format.time(visit.start)
    PMListItem(
        title = Words.Today.visit(time, state.patientName(visit.patientId)),
        description = if (showStaff) "${Words.Today.visitDetail(service, Format.duration(visit.minutes))} · ${state.personName(visit.staffId)}" else Words.Today.visitDetail(service, Format.duration(visit.minutes)),
        trailing = { StatusBadge(visit.status, Schedule.lateBy(visit, now)) },
        onSelect = { app.sheets.open(visit.id) },
    )
}

@Composable
private fun GapRow(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, column: DayColumn, gap: DayItem.Gap) {
    val format = state.format
    val start = maxOf(gap.start, roundUp(now.minute))
    if (start >= gap.end) return
    val staff = column.staff ?: return
    val who = staff.name
    PMListItem(
        title = Words.Today.FREE_GAP,
        description = Words.Today.freeDetail(format.span(start, gap.end - start), Format.duration(gap.end - start)),
        trailing = if (state.can.desk) {
            {
                PMButton(
                    label = Words.Today.BOOK_GAP,
                    ariaLabel = Words.Today.bookGapLabel(who, format.time(start)),
                    icon = PMIconRole.Add,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = {
                        app.desk.dispatch(
                            Action.SetBookingDraft(
                                BookingDraft(clinicId = clinic.id, staffId = staff.id, day = now.day, own = true, ownStart = start),
                            ),
                        )
                        app.desk.router.open(Destination.Book)
                    },
                )
            }
        } else {
            null
        },
    )
}

/** The next quarter hour, so a gap that has begun offers a time that can still be booked. */
private fun roundUp(minute: Int) = (minute + 14) / 15 * 15

/** The visits due next across the clinic, with Check in on each. */
@Composable
private fun Arrivals(app: LindenDeskModel, state: AppState, now: Now, visits: List<Appointment>) {
    val format = state.format
    val due = visits
        .filter { it.status == AppointmentStatus.Booked && it.end > now.minute }
        .sortedBy { it.start }
        .take(5)
    PMDashboardPanel(title = Words.Today.ARRIVALS) {
        if (due.isEmpty()) {
            PMText(text = Words.Today.ARRIVALS_EMPTY, tone = PMTextTone.Secondary)
        } else {
            PMList(label = Words.Today.ARRIVALS_LIST) {
                due.forEach { visit ->
                    val patient = state.patientName(visit.patientId)
                    val late = Schedule.lateBy(visit, now)
                    PMListItem(
                        title = patient,
                        description = Words.Today.arrivalDetail(format.time(visit.start), "${state.serviceName(visit.serviceId)} · ${state.roomName(visit.clinicId, visit.roomId)}"),
                        meta = if (late >= 5) Words.late(late) else null,
                        onSelect = { app.sheets.open(visit.id) },
                        trailing = if (state.can.desk) {
                            {
                                PMButton(
                                    label = Words.Today.CHECK_IN,
                                    ariaLabel = Words.Today.checkInLabel(patient),
                                    appearance = PMButtonAppearance.OutlineNeutral,
                                    size = PMControlSize.Sm,
                                    onClick = { setStatus(app.desk, state, visit, AppointmentStatus.Arrived) },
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
}

/** A visit's status changes, with a line in its history and Undo in the toast. */
fun setStatus(desk: Desk, state: AppState, visit: Appointment, status: AppointmentStatus) {
    val kind = when (status) {
        AppointmentStatus.Arrived -> EventKind.Arrived
        AppointmentStatus.Completed -> EventKind.Completed
        AppointmentStatus.NoShow -> EventKind.NoShow
        AppointmentStatus.Cancelled -> EventKind.Cancelled
        AppointmentStatus.Booked -> EventKind.Restored
    }
    desk.run(Action.Status(visit.id, status, desk.event(kind), Words.Visit.said(status, state.patientName(visit.patientId))))
}

@Composable
private fun WaitingCard(app: LindenDeskModel, state: AppState, now: Now, clinicId: String) {
    val entries = state.waitlist.filter { it.clinicId == clinicId }.sortedBy { it.added }.take(3)
    PMDashboardPanel(title = Words.Today.WAITLIST) {
        PMStack(gap = PMSpaceStep.S3) {
            if (entries.isEmpty()) {
                PMText(text = Words.Today.WAITLIST_EMPTY, tone = PMTextTone.Secondary)
            } else {
                PMList(label = Words.Today.WAITLIST_LIST) {
                    entries.forEach { entry ->
                        PMListItem(
                            title = state.patientName(entry.patientId),
                            description = Words.Today.waiting(state.serviceName(entry.serviceId), maxOf(0, Time.daysBetween(entry.added, now.day))),
                            onSelect = {
                                app.waitingId = entry.id
                                app.desk.router.select(Tab.Waiting)
                            },
                        )
                    }
                }
            }
            PMButton(
                label = Words.Today.WAITLIST_ALL,
                appearance = PMButtonAppearance.OutlineNeutral,
                size = PMControlSize.Sm,
                onClick = { app.desk.router.select(Tab.Waiting) },
            )
        }
    }
}

/** A practitioner's own day: who is next, and every visit with them today across the clinics. */
@Composable
private fun OwnDay(app: LindenDeskModel, state: AppState, now: Now, refreshing: Boolean, refresh: () -> Unit) {
    val desk = app.desk
    val format = state.format
    val me = state.me
    val day = now.day
    val visits = state.diary.visitsOn(day).filter { it.staffId == me.id }.sortedBy { it.start }
    val held = visits.filter(Schedule::holdsTime)
    val columns = state.clinics.flatMap { Schedule.dayByStaff(state.diary, it.id, day) }.filter { it.staff?.id == me.id }
    val next = held.firstOrNull { (it.status == AppointmentStatus.Booked || it.status == AppointmentStatus.Arrived) && it.end > now.minute }
    PMDashboard(
        loadStatus = loadStatus(desk, "today"),
        onRetry = { desk.loads.retry("today") },
        title = Words.Today.greeting(Schedule.partOf(now.minute), Format.firstName(me.name)),
        description = Words.Today.yourDescription(format.longDay(day)),
        onRefresh = refresh,
        refreshing = refreshing,
        stats = if (held.isEmpty()) null else stats(counts(visits, columns, now)),
        primary = {
            PMStack(gap = PMSpaceStep.S5) {
                Time.clockChangeOn(day)?.let { change ->
                    PMAlert(
                        text = Words.Today.clockBody(change.kind, format.time(change.at), Format.duration(change.by)),
                        tone = PMAlertTone.Info,
                        title = Words.Today.clockTitle(change.kind),
                    )
                }
                if (held.isEmpty()) {
                    PMEmptyState(
                        title = Words.Today.NO_VISITS_TITLE,
                        icon = PMIconRole.Calendar,
                        description = Words.Today.NO_VISITS_BODY,
                        action = {
                            PMButton(
                                label = Words.Today.NO_VISITS_ACTION,
                                appearance = PMButtonAppearance.OutlineNeutral,
                                onClick = { openRota(desk, Rights.tabs(me.role)) },
                            )
                        },
                    )
                } else {
                    PMCard(title = Words.Today.NEXT, headingLevel = PMCardHeadingLevel.HeadingLevel3) {
                        if (next == null) {
                            PMText(text = Words.Today.NEXT_EMPTY, tone = PMTextTone.Secondary)
                        } else {
                            PMList(label = Words.Today.NEXT) {
                                VisitRow(app, state, now, next)
                            }
                        }
                    }
                    held.groupBy { it.clinicId }.forEach { (clinicId, own) ->
                        val clinic = state.clinic(clinicId)?.name ?: Words.Common.CLINIC
                        PMCard(title = clinic, headingLevel = PMCardHeadingLevel.HeadingLevel3, trailing = {
                            PMText(text = Words.Today.column(own.count { it.status == AppointmentStatus.Completed || it.status == AppointmentStatus.NoShow }, own.size), tone = PMTextTone.Secondary)
                        }) {
                            PMList(label = Words.Today.visitList(clinic)) {
                                own.forEach { VisitRow(app, state, now, it) }
                            }
                        }
                    }
                }
            }
        },
    )
}
