package dev.polymorph.examples.lindendesk

import java.time.Instant
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

/** The diary's rules, the reducer, the state file and the store, on the world of a fixed morning. */
class CoreTest {
    private val day = "2026-12-09"
    private val minute = 640
    private val world = Seed.build(day, minute)
    private val now = Now(day, minute)
    private val state = AppState.initial(world, "priya")

    private fun shiftOf(staffId: String, on: String = day) =
        world.shifts.first { it.staffId == staffId && it.day == on && it.state == ShiftState.Published }

    @Test
    fun aTimeIsRefusedForEachReasonInTurn() {
        val diary = state.diary
        val tomas = shiftOf("tomas")
        assertEquals(Problem.Past, Schedule.checkSlot(diary, SlotAsk("harbour", "tomas", day, 480, 15), now))
        // Sunday 13 December: Harbour Street is closed.
        assertEquals(Problem.Closed, Schedule.checkSlot(diary, SlotAsk("harbour", "tomas", "2026-12-13", 600, 15), now))
        assertIs<Problem.BeforeOpen>(Schedule.checkSlot(diary, SlotAsk("harbour", "tomas", "2026-12-10", 400, 15), now))
        assertIs<Problem.AfterClose>(Schedule.checkSlot(diary, SlotAsk("harbour", "tomas", "2026-12-10", 1100, 30), now))
        // Lucia is on leave five days on.
        assertEquals(Problem.Leave, Schedule.checkSlot(diary, SlotAsk("harbour", "lucia", Time.addDays(day, 5), 600, 30), now))
        // Wednesdays Tomas works at Mill Lane.
        assertEquals(Problem.Elsewhere("mill"), Schedule.checkSlot(diary, SlotAsk("harbour", "tomas", day, 700, 15), now))
        assertEquals("mill", tomas.clinicId)
        val booked = world.appointments.first { it.day == "2026-12-10" && it.staffId == "ingrid" && it.status == AppointmentStatus.Booked }
        assertIs<Problem.Clash>(Schedule.checkSlot(diary, SlotAsk("harbour", "ingrid", booked.day, booked.start, 15), now))
        assertEquals(
            "Dr Ingrid Solberg is with ${state.patientName(booked.patientId)} from ${state.format.span(booked.start, booked.minutes)}. Choose a time that does not overlap.",
            state.refusalText(
                Schedule.checkSlot(diary, SlotAsk("harbour", "ingrid", booked.day, booked.start, 15), now)!!,
                SlotAsk("harbour", "ingrid", booked.day, booked.start, 15),
            ),
        )
    }

    @Test
    fun freeTimesAreFreeAndSpreadOverTheDay() {
        val physio = world.services.first { it.id == "physio" }
        val slots = Schedule.freeSlots(state.diary, SlotSearch("harbour", physio, null, day), now)
        assertEquals(6, slots.size)
        slots.forEach { slot ->
            assertNull(Schedule.checkSlot(state.diary, SlotAsk(slot.clinicId, slot.staffId, slot.day, slot.start, slot.minutes), now))
        }
        assertTrue(slots.zipWithNext().all { (a, b) -> a.day < b.day || (a.day == b.day && a.start <= b.start) })
    }

    @Test
    fun aBookingIsMadeAndUndone() {
        val desk = Desk(MemoryStorage(), kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Unconfined))
        val physio = world.services.first { it.id == "physio" }
        val draft = BookingDraft(step = 4, patientId = "p-0001", clinicId = "harbour", serviceId = physio.id, staffId = BookingDraft.ANY)
        val first = Schedule.freeSlots(state.diary, SlotSearch("harbour", physio, null, day, "p-0001"), now).first()
        val view = Booking.view(state, draft.copy(slot = first.key), now, "harbour")
        assertEquals(first, view.picked)
        assertTrue(Booking.errors(view, 3).isEmpty())
        val visit = assertNotNull(Booking.appointment(state, view, now, "a-new", desk.event(EventKind.Booked)))
        val booked = Reducer.reduce(state, Action.Book(visit, null, "Booked"))
        assertEquals(state.appointments.size + 1, booked.appointments.size)
        // The same time is now refused for another patient with the same practitioner.
        assertIs<Problem.Clash>(Schedule.checkSlot(booked.diary, SlotAsk("harbour", first.staffId, first.day, first.start, 30), now))
        val undone = Reducer.reduce(booked, Action.Undo)
        assertEquals(state.appointments, undone.appointments)
        assertNull(undone.undo)
    }

    @Test
    fun aTimeTypedByHandSaysWhyItIsRefused() {
        val draft = BookingDraft(
            step = 3, patientId = "p-0001", clinicId = "harbour", serviceId = "physio", staffId = "lucia",
            own = true, day = "2026-12-13", ownStart = 600,
        )
        val view = Booking.view(state, draft, now, "harbour")
        assertEquals(
            listOf(BookError(BookField.OwnStart, "Harbour Street is closed on Sundays.")),
            Booking.errors(view, 3),
        )
        assertNull(view.picked)
    }

    @Test
    fun aRotaChangeIsADraftUntilItIsPublished() {
        val published = shiftOf("maeve", "2026-12-10")
        val changed = Reducer.reduce(state, Action.SaveShift(published.copy(end = published.end - 60)))
        val month = Time.monthOf(published.day)
        assertEquals(MonthState.Changed, Rota.monthStatus(changed.shifts, month, "harbour").state)
        assertEquals(2, Rota.monthStatus(changed.shifts, month, "harbour").changes)
        // Booking still reads the published shift.
        assertEquals(published.end, changed.diary.publishedFor("maeve", published.day).single().end)
        val out = Reducer.reduce(changed, Action.PublishMonth(month, "Published"))
        assertEquals(published.end - 60, out.diary.publishedFor("maeve", published.day).single().end)
        assertEquals(MonthState.Published, Rota.monthStatus(out.shifts, month, "harbour").state)
        val discarded = Reducer.reduce(changed, Action.DiscardMonth(month, "Discarded"))
        assertEquals(state.shifts.filter { Time.monthOf(it.day) == month }, discarded.shifts.filter { Time.monthOf(it.day) == month })
    }

    @Test
    fun theLastMonthIsADraftAndAnEmptyMonthCopiesThePattern() {
        val last = Time.addMonths(Time.monthOf(day), 2)
        assertEquals(MonthState.Draft, Rota.monthStatus(state.shifts, last, null).state)
        val empty = Time.addMonths(last, 1)
        val copied = Rota.copyMonth(state.shifts, Time.addMonths(empty, -1), empty, "harbour")
        assertTrue(copied.isNotEmpty() || Rota.monthStatus(state.shifts, last, "harbour").state == MonthState.Draft)
        val fromPublished = Rota.copyMonth(state.shifts, Time.monthOf(day), Time.addMonths(Time.monthOf(day), 3), "harbour")
        assertTrue(fromPublished.all { it.state == ShiftState.Draft && it.clinicId == "harbour" })
        assertTrue(fromPublished.isNotEmpty())
    }

    @Test
    fun theIntakeFormListsEveryErrorInOrder() {
        val errors = Intake.errors(PatientDraft(), state.patients, day)
        assertEquals(IntakeField.First, errors.first().field)
        assertEquals(15, errors.size)
        val p = state.patients.first()
        val duplicate = Intake.draftOf(p).copy(id = null)
        assertEquals(listOf(IntakeError(IntakeField.First, IntakeProblem.Duplicate)), Intake.errors(duplicate, state.patients, day))
        assertTrue(Intake.errors(Intake.draftOf(p), state.patients, day).isEmpty())
        assertEquals(IntakeSection.entries, Intake.sectionsDone(emptyList()))
        assertEquals("p-0321", Intake.nextPatientId(state.patients))
    }

    @Test
    fun theStateFileKeepsEveryChange() {
        val visit = world.appointments.first { it.day == day && it.status == AppointmentStatus.Booked }
        var changed = Reducer.reduce(state, Action.Status(visit.id, AppointmentStatus.Arrived, AppointmentEvent("2026-12-09T10:41:00.000Z", "priya", EventKind.Arrived), "In"))
        changed = Reducer.reduce(changed, Action.DeletePatient("p-0002", "Deleted"))
        changed = Reducer.reduce(changed, Action.SetPrefs { it.copy(region = Region.US, pairing = "plain/neutral") })
        changed = Reducer.reduce(changed, Action.SetBookingDraft(BookingDraft(step = 2, patientId = "p-0001")))
        val text = StateFile.write(changed, world.appointments)
        assertEquals(day to minute, StateFile.base(text))
        val read = assertNotNull(StateFile.read(text, world))
        assertEquals(changed.copy(undo = null), read)
    }

    @Test
    fun theDeskKeepsItsStateAcrossALaunch() = runTest {
        val storage = MemoryStorage()
        val clock = { Instant.parse("2026-12-09T10:40:00Z") }
        val first = Desk(storage, this, clock, loadMillis = 0, saveMillis = 0, work = kotlinx.coroutines.Dispatchers.Unconfined)
        first.start(Start(accountId = "helen"))
        val state = assertNotNull(first.state.value)
        assertEquals("helen", state.accountId)
        first.run(Action.Pin("helen", "1357"))
        first.flush()
        val second = Desk(storage, this, clock, loadMillis = 0, saveMillis = 0, work = kotlinx.coroutines.Dispatchers.Unconfined)
        second.start()
        assertEquals("1357", second.state.value?.pins?.get("helen"))
        assertEquals("helen", second.state.value?.accountId)
        assertEquals(state.appointments, second.state.value?.appointments)
        second.flush()
        val reset = Desk(storage, this, clock, loadMillis = 0, saveMillis = 0, work = kotlinx.coroutines.Dispatchers.Unconfined)
        reset.start(Start(reset = true))
        assertNull(reset.state.value?.accountId)
    }

    @Test
    fun aFreedTimeFitsTheWaitingListEntriesThatAskedForIt() {
        val entry = world.waitlist.first { it.serviceId == "physio" }
        val freed = world.appointments.first {
            it.clinicId == entry.clinicId && it.serviceId == "physio" && it.staffId == "lucia" && it.status == AppointmentStatus.Booked &&
                Schedule.partOf(it.start) == DayPart.Morning
        }
        assertTrue(entry in Schedule.waitersFor(state.diary, state.waitlist, freed))
    }

    @Test
    fun insightsCountThePeriodBeforeToday() {
        val range = Insights.rangeBefore(day, 28)
        val summary = Insights.summarise(state.diary, range, null)
        assertTrue(summary.visits > 1000)
        assertTrue(summary.utilisation in 0.3..1.0)
        assertTrue(Insights.utilisationGrid(state.diary, range, "harbour").any { it.percent != null })
        assertTrue(Insights.mostMissed(state.diary, state.patients, range, null, 5).first().missed >= 2)
        assertEquals(5, Insights.byWeek(state.diary, range, null, 1).size)
    }

    @Test
    fun theClocksChangeInMarchAndOctober() {
        val forward = assertNotNull(Time.clockChangeOn("2027-03-28"))
        assertEquals(ClockKind.Forward, forward.kind)
        assertEquals(60, forward.at)
        val back = assertNotNull(Time.clockChangeOn("2026-10-25"))
        assertEquals(ClockKind.Back, back.kind)
        assertEquals(120, back.at)
        assertNull(Time.clockChangeOn(day))
    }

    @Test
    fun theFormatFollowsTheRegionAndTheClock() {
        val gb = Format(Region.GB, ClockChoice.Region, WeekStartChoice.Region)
        assertEquals("09:30", gb.time(570))
        assertEquals("Wed 9 Dec", gb.day(day))
        assertEquals(1, gb.firstDay)
        val us = Format(Region.US, ClockChoice.Region, WeekStartChoice.Region)
        assertEquals("9:30 AM", us.time(570))
        assertEquals("Wed, Dec 9", us.day(day))
        assertEquals(0, us.firstDay)
        assertEquals("£45.00", gb.money(4500))
        assertEquals("1 h 30 min", Format.duration(90))
        assertFalse(Format.phone("+447700900123").contains("+447"))
    }
}
