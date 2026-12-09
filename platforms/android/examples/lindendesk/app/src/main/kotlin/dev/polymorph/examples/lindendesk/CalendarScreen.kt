// The calendar: a clinic's visits by month, week or day, narrowed to one practitioner, with any
// visit opening in the visit sheet. Written by hand: the events are built for the period shown
// only, which the calendar's own navigation moves.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMEventCalendar
import dev.polymorph.ui.PMEventCalendarEvent
import dev.polymorph.ui.PMEventCalendarMessages
import dev.polymorph.ui.PMEventCalendarTone
import dev.polymorph.ui.PMEventCalendarView
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

private const val EVERYONE = "everyone"

private val calendarMessages = PMEventCalendarMessages(
    today = Words.Calendar.NAV_TODAY,
    previousMonth = Words.Calendar.PREVIOUS_MONTH,
    nextMonth = Words.Calendar.NEXT_MONTH,
    previousWeek = Words.Calendar.PREVIOUS_WEEK,
    nextWeek = Words.Calendar.NEXT_WEEK,
    previousDay = Words.Calendar.PREVIOUS_DAY,
    nextDay = Words.Calendar.NEXT_DAY,
    view = Words.Calendar.VIEW,
    month = Words.Calendar.MONTH,
    week = Words.Calendar.WEEK,
    day = Words.Calendar.DAY,
    allDay = Words.Calendar.ALL_DAY,
    events = { count -> Words.Calendar.results(count.toInt()) },
    more = { count -> Words.Calendar.more(count.toInt()) },
    loading = Words.Calendar.LOADING,
)

private fun tone(status: AppointmentStatus) = when (status) {
    AppointmentStatus.Booked -> PMEventCalendarTone.Accent
    AppointmentStatus.Arrived -> PMEventCalendarTone.Info
    AppointmentStatus.Completed -> PMEventCalendarTone.Success
    AppointmentStatus.NoShow -> PMEventCalendarTone.Danger
    AppointmentStatus.Cancelled -> PMEventCalendarTone.Neutral
}

/** The days a view shows around a day: its month with the weeks it touches, its week, or the day. */
private fun period(view: PMEventCalendarView, day: String, firstDay: Int): List<String> = when (view) {
    PMEventCalendarView.Month -> Time.monthWeeks(Time.monthOf(day), firstDay).flatten()
    PMEventCalendarView.Week -> Time.weekDays(day, firstDay)
    PMEventCalendarView.Day -> listOf(day)
}

@Composable
fun CalendarRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val me = state.me
    val own = me.role == Role.Practitioner
    var clinic by rememberSaveable { mutableStateOf<String?>(null) }
    var staff by rememberSaveable { mutableStateOf(if (own) me.id else EVERYONE) }
    var view by rememberSaveable { mutableStateOf(PMEventCalendarView.Week.value) }
    var day by rememberSaveable { mutableStateOf(now.day) }
    val clinicId = clinic ?: state.clinicShown(now.day)
    val calendarView = PMEventCalendarView.entries.first { it.value == view }
    val days = period(calendarView, day, format.firstDay)
    val people = remember(state.staff, state.shifts, clinicId) {
        val working = state.shifts.filter { it.clinicId == clinicId && it.kind == ShiftKind.Shift }.map { it.staffId }.toSet()
        state.staff.filter { it.role == Role.Practitioner && it.id in working }
    }
    val visits = remember(state.appointments, clinicId, staff, days.first(), days.last(), own) {
        days.flatMap { d -> state.diary.visitsOn(d) }
            .filter { (own || it.clinicId == clinicId) && (staff == EVERYONE || it.staffId == staff) && it.status != AppointmentStatus.Cancelled }
            .sortedWith(Schedule.byTime)
    }
    val events = visits.map { visit ->
        PMEventCalendarEvent(
            id = visit.id,
            title = Words.Calendar.eventTitle(format.time(visit.start), state.patientName(visit.patientId), state.serviceName(visit.serviceId)),
            start = calendarDate(visit.day, visit.start),
            end = calendarDate(visit.day, visit.end),
            tone = tone(visit.status),
        )
    }
    val change = Time.clockChangeIn(days)
    val filtered = staff != (if (own) me.id else EVERYONE) || clinic != null
    val clinicName = state.clinic(clinicId)?.name ?: Words.Common.CLINIC
    val todayCount = Schedule.visitsOn(state.diary.visitsOn(now.day), now.day, clinicId).count(Schedule::holdsTime)
    PMListPage(
        loadStatus = loadStatus(desk, "calendar"),
        onRetry = { desk.loads.retry("calendar") },
        title = Words.Calendar.TITLE,
        description = if (own) Words.Today.yourDescription(format.longDay(now.day)) else Words.Calendar.description(clinicName, todayCount),
        emptyState = PMEmptyStateProps(title = Words.Calendar.EMPTY_TITLE, icon = PMIconRole.Calendar, description = Words.Calendar.EMPTY_BODY),
        actions = if (state.can.desk) {
            {
                PMButton(
                    label = Words.Calendar.BOOK,
                    icon = PMIconRole.Add,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = {
                        desk.dispatch(
                            Action.SetBookingDraft(
                                BookingDraft(clinicId = clinicId, staffId = if (staff == EVERYONE) BookingDraft.ANY else staff, day = maxOf(day, now.day)),
                            ),
                        )
                        desk.router.open(Destination.Book)
                    },
                )
            }
        } else {
            null
        },
        filters = {
            PMFilterBar(
                isFiltered = filtered,
                onClear = {
                    clinic = null
                    staff = if (own) me.id else EVERYONE
                },
                resultCount = PMFilterResultCount(shown = events.size.toDouble()),
            ) {
                if (!own) {
                    PMSelect(
                        options = options(state.clinics.map { it.id to it.name }),
                        value = clinicId,
                        onChange = {
                            clinic = it
                            staff = EVERYONE
                        },
                        ariaLabel = Words.Calendar.CLINIC,
                        size = PMControlSize.Sm,
                    )
                }
                PMSelect(
                    options = options(listOf(EVERYONE to Words.Calendar.EVERYONE) + people.map { it.id to it.name }),
                    value = staff,
                    onChange = { staff = it ?: EVERYONE },
                    ariaLabel = Words.Calendar.STAFF,
                    size = PMControlSize.Sm,
                )
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            change?.let {
                PMAlert(
                    text = Words.Calendar.clockBody(it.kind, format.time(it.at), Format.duration(Time.dayLength(it.day))),
                    tone = PMAlertTone.Info,
                    title = Words.Calendar.clockTitle(it.kind, format.day(it.day, now.day)),
                )
            }
            PMEventCalendar(
                events = events,
                label = Words.Calendar.LABEL,
                view = calendarView,
                onViewChange = { view = it.value },
                date = calendarDate(day),
                onDateChange = { day = it.dayString() },
                onSelect = { app.sheets.open(it) },
                locale = format.locale.toLanguageTag(),
                firstDayOfWeek = format.firstDayOfWeek(),
                messages = calendarMessages,
            )
        }
    }
}
