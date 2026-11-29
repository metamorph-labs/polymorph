package dev.polymorph.examples.outbound

import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest

private val today: LocalDate = LocalDate.of(2026, 3, 10)
private val data = OutboundDataReader.bundled(today)

private fun session() = SessionStore(data, "plain/neutral")

class DataTest {
    @Test
    fun theBundledDataReadsWhole() {
        assertEquals("Outbound", data.product.name)
        assertEquals(listOf("Explore", "Trips", "Assistant", "Settings"), data.words.tabs)
        assertEquals(6, data.stays.size)
        assertEquals(4, data.trips.size)
        assertEquals(3, data.assistant.suggestions.size)
        assertEquals("Confirmed", data.words.trips.status(TripStatus.Confirmed))
    }

    @Test
    fun dayOffsetsResolveAgainstToday() {
        val lisbon = data.trips.first { it.id == "trip-lisbon" }
        assertEquals(today.plusDays(6), lisbon.start)
        assertEquals(today.plusDays(10), lisbon.end)
        assertEquals(today.minusDays(9), data.stay("lisbon-tile-house").reviews.first().date)
    }

    @Test
    fun aDelayAndATicketAreRead() {
        val flight = data.trips.first().items.first()
        assertEquals(55, flight.delay?.minutes)
        assertEquals("OB214-MIRA-14C", flight.ticket)
    }
}

class MoneyTest {
    @Test
    fun anAmountIsConvertedAtTheFixedRateAndRounded() {
        assertEquals("£118", Money.format(118.0, data.currency("GBP")))
        assertEquals("€138", Money.format(118.0, data.currency("EUR")))
        assertEquals("$150", Money.format(118.0, data.currency("USD")))
        assertEquals("¥22,420", Money.format(118.0, data.currency("JPY")))
        assertEquals("−£12", Money.format(-12.0, data.currency("GBP")))
    }
}

class SessionTest {
    @Test
    fun anySixDigitsSignIn() {
        val store = session()
        store.sendCode()
        assertEquals(SignInStep.Phone, store.state.value.step, "no number, no code")
        assertEquals(SignInFault.Phone, store.state.value.fault)
        store.setPhone("+44207")
        assertNull(store.state.value.fault, "an edit clears the fault")
        store.sendCode()
        assertEquals(SignInStep.Phone, store.state.value.step, "fewer than seven digits")
        store.setPhone("+442079460958")
        store.sendCode()
        assertEquals(SignInStep.Code, store.state.value.step)
        store.setCode("12345")
        store.verify()
        assertFalse(store.state.value.signedIn)
        assertEquals(SignInFault.Code, store.state.value.fault)
        store.setCode("123456")
        store.verify()
        assertTrue(store.state.value.signedIn)
    }

    @Test
    fun signingOutKeepsTheSettings() {
        val store = session()
        store.signInWithProvider()
        store.setCurrency("JPY")
        store.setPairing("terminal/petrol")
        store.signOut()
        assertFalse(store.state.value.signedIn)
        assertEquals("JPY", store.state.value.currencyCode)
        assertEquals("terminal/petrol", store.state.value.pairing)
        store.setCurrency("XXX")
        assertEquals("JPY", store.state.value.currencyCode)
    }
}

class ExploreTest {
    @Test
    fun theQueryMatchesNameCityCountryAndKind() {
        val store = ExploreStore(data)
        store.setGuests(1)
        store.setQuery("kyoto")
        assertEquals(listOf("kyoto-machiya"), store.results().map { it.id })
        store.setQuery("apartment")
        assertEquals(listOf("oaxaca-patio", "reykjavik-harbour"), store.results().map { it.id })
        store.setQuery("nowhere")
        assertTrue(store.results().isEmpty())
    }

    @Test
    fun theFiltersNarrowAndClear() {
        val store = ExploreStore(data)
        store.setGuests(4)
        assertEquals(3, store.results().size)
        store.setMaxPrice(170.0)
        store.setMinRating(4.5)
        store.setAmenities(setOf("Kitchen"))
        assertEquals(listOf("kyoto-machiya"), store.results().map { it.id })
        assertTrue(store.state.value.isFiltered)
        store.clearFilters()
        assertFalse(store.state.value.isFiltered)
        assertEquals(4, store.state.value.guests)
    }
}

class TripsTest {
    @Test
    fun upcomingAndPastSplitByDateAndStatus() {
        val trips = data.trips
        assertEquals(
            listOf("trip-lisbon", "trip-kyoto"),
            TripsStore.visible(trips, TripFilter.Upcoming, today).map { it.id },
        )
        assertEquals(
            listOf("trip-reykjavik", "trip-oaxaca"),
            TripsStore.visible(trips, TripFilter.Past, today).map { it.id },
        )
    }

    @Test
    fun theFirstLoadWaitsAndARefreshEnds() = runTest {
        val store = TripsStore(data, loadMillis = 100)
        assertTrue(store.state.value.loading)
        store.load()
        assertFalse(store.state.value.loading)
        store.refresh()
        assertFalse(store.state.value.refreshing)
    }

    @Test
    fun cancellingABookingTakesItOffTheItinerary() {
        val store = TripsStore(data)
        store.cancelItem("trip-lisbon", "li-3")
        val trip = assertNotNull(store.trip("trip-lisbon"))
        assertEquals(5, trip.items.size)
        assertEquals(listOf(0, 1, 2, 4), TripsStore.days(trip).map { it.first })
    }
}

class BudgetTest {
    @Test
    fun theNumbersComeFromTheRows() {
        val budget = Budget.of(data.trips.first { it.id == "trip-reykjavik" })
        assertEquals(1504.0, budget.spentGBP)
        assertEquals(296.0, budget.remainingGBP)
        assertEquals(1504.0 / 3, budget.perDayGBP)
        assertEquals("Stay" to 630.0, budget.byCategory.first())
        assertEquals(4, budget.byDay.size)
        assertEquals(992.0, budget.byDay.first().second)
        assertEquals(8, budget.rows.size)
    }
}

class BookingTest {
    private fun stores(): Pair<BookingStore, TripsStore> {
        val trips = TripsStore(data)
        return BookingStore(data, trips) to trips
    }

    @Test
    fun aStepIsRefusedWithItsOwnErrors() {
        val (booking) = stores()
        booking.start(data.stay("lisbon-tile-house"), session().state.value, null, null, 2)
        booking.next()
        val refused = assertNotNull(booking.draft.value)
        assertEquals(0, refused.step)
        assertEquals(listOf(BookingField.Dates), refused.errors.map { it.field })
        assertEquals("Choose your dates", refused.error(BookingField.Dates))
        booking.edit { copy(checkIn = today.plusDays(20), checkOut = today.plusDays(23)) }
        booking.next()
        assertEquals(1, booking.draft.value?.step)
        booking.next()
        assertEquals("Choose a room", booking.draft.value?.error(BookingField.Room))
    }

    @Test
    fun aRefusedSubmitShowsEveryErrorAtTheFirstStepThatHoldsOne() {
        val (booking) = stores()
        booking.start(data.stay("lisbon-tile-house"), session().state.value, today.plusDays(2), today.plusDays(4), 2)
        booking.edit { copy(step = 2, name = " ", email = "mira") }
        booking.submit()
        val refused = assertNotNull(booking.draft.value)
        assertFalse(refused.confirming)
        assertEquals(listOf(BookingField.Room, BookingField.Name, BookingField.Email), refused.errors.map { it.field })
        assertEquals(1, refused.step)
    }

    @Test
    fun aConfirmedBookingAddsATrip() {
        val (booking, trips) = stores()
        val stay = data.stay("lisbon-tile-house")
        booking.start(stay, session().state.value, today.plusDays(20), today.plusDays(23), 5)
        assertEquals(2, booking.draft.value?.guests, "no more guests than the stay sleeps")
        booking.edit { copy(roomId = "terrace", extras = setOf("airport-pickup", "breakfast"), step = 2) }
        booking.submit()
        assertTrue(assertNotNull(booking.draft.value).confirming)
        val trip = assertNotNull(booking.confirm())
        assertNull(booking.draft.value)
        // Three nights at 118 + 32, the pickup at 35 and breakfast at 9 a night.
        assertEquals(listOf(450.0, 35.0, 27.0), trip.spending.map { it.amountGBP })
        assertEquals(listOf("Stay", "Other", "Other"), trip.spending.map { it.category })
        assertEquals(1024.0, trip.budgetGBP)
        assertEquals(listOf(-20, -20, -20), trip.spending.map { it.day })
        assertEquals(TripStatus.Confirmed, trip.status)
        assertEquals("Terrace room, 3 nights", trip.items.single().detail)
        assertEquals(trip, trips.state.value.trips.last())
        assertTrue(trip in TripsStore.visible(trips.state.value.trips, TripFilter.Upcoming, today))
    }

    @Test
    fun aStayWithOneRoomHasItChosen() {
        val (booking) = stores()
        booking.start(data.stay("kyoto-machiya"), session().state.value, null, null, 2)
        assertEquals("whole", booking.draft.value?.roomId)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AssistantTest {
    @Test
    fun aSuggestedPromptStreamsItsTurnToTheEnd() = runTest {
        val trips = TripsStore(data)
        val assistant = AssistantStore(data, trips, backgroundScope, tickMillis = 10)
        assistant.send("Plan a day trip to Sintra")
        assertTrue(assistant.state.value.streaming)
        advanceTimeBy(15)
        val early = assistant.state.value.messages.last()
        assertTrue(early.reasoningStreaming)
        assertEquals("The ", early.reasoning)
        advanceTimeBy(600_000)
        val done = assistant.state.value.messages.last()
        val turn = data.assistant.turns.getValue("sintra")
        assertFalse(assistant.state.value.streaming)
        assertEquals(turn.text, done.text)
        assertEquals(turn.reasoning, done.reasoning)
        assertEquals(2, done.toolCalls.count { it.done })
        assertEquals(turn.plan, done.plan)
        assertEquals(2, done.sources.size)
        assertNotNull(done.approval)
    }

    @Test
    fun stoppingKeepsWhatArrivedAndEndsTheStream() = runTest {
        val assistant = AssistantStore(data, TripsStore(data), backgroundScope, tickMillis = 10)
        assistant.send("My flight is delayed. What changes?")
        advanceTimeBy(300)
        assistant.stop()
        val stopped = assistant.state.value.messages.last()
        advanceTimeBy(600_000)
        assertFalse(assistant.state.value.streaming)
        assertTrue(stopped.stopped)
        assertEquals(stopped, assistant.state.value.messages.last(), "nothing arrives after a stop")
        assertTrue(stopped.text.length < data.assistant.turns.getValue("delay").text.length)
        assistant.send("Find dinner near the stay in Kyoto")
        advanceTimeBy(600_000)
        assertEquals(4, assistant.state.value.messages.size)
    }

    @Test
    fun typedTextGetsTheFallbackTurn() = runTest {
        val assistant = AssistantStore(data, TripsStore(data), backgroundScope, tickMillis = 10)
        assistant.send("What is the weather?")
        advanceTimeBy(600_000)
        assertEquals(data.assistant.fallback.text, assistant.state.value.messages.last().text)
    }

    @Test
    fun approvingAddsTheBookingOnceAndDecliningAddsNothing() = runTest {
        val trips = TripsStore(data)
        val assistant = AssistantStore(data, trips, backgroundScope, tickMillis = 1)
        launch { assistant.send("Plan a day trip to Sintra") }
        advanceTimeBy(600_000)
        val id = assistant.state.value.messages.last().id
        assistant.approve(id)
        assistant.approve(id)
        assistant.decline(id)
        val lisbon = assertNotNull(trips.trip("trip-lisbon"))
        assertEquals(7, lisbon.items.size)
        assertEquals("Pena Palace", lisbon.items.first { it.id == "li-7" }.title)
        assertEquals(7, lisbon.spending.size)
        assertEquals(ApprovalDecision.Approved, assistant.state.value.messages.last().decision)
    }

    @Test
    fun aTextStreamsWordByWordAndKeepsItsWhiteSpace() {
        val text = "Three places:\n\n1. **Kawa**, an izakaya."
        assertEquals(text, AssistantStore.pieces(text).joinToString(""))
        assertEquals("Three ", AssistantStore.pieces(text).first())
    }
}

class RouterTest {
    @Test
    fun backClosesWhatIsOpenThenReturnsToTheFirstTab() {
        val router = Router()
        assertFalse(router.back(), "at the first tab Back is the system's")
        router.select(Tab.Trips)
        router.open(Destination.Itinerary("trip-lisbon"))
        router.open(Destination.TripBudget("trip-lisbon"))
        assertTrue(router.back())
        assertEquals(Destination.Itinerary("trip-lisbon"), router.place.value.top)
        assertTrue(router.back())
        assertEquals(Place(Tab.Trips), router.place.value)
        assertTrue(router.back())
        assertEquals(Place(Tab.Explore), router.place.value)
    }

    @Test
    fun aBookedTripOpensUnderTheTripsTab() {
        val router = Router()
        router.open(Destination.StayDetail("kyoto-machiya"))
        router.open(Destination.Book("kyoto-machiya"))
        router.showTrip("trip-booked-1")
        assertEquals(Tab.Trips, router.place.value.tab)
        assertEquals(listOf(Destination.Itinerary("trip-booked-1")), router.place.value.stack)
    }

    @Test
    fun aScreenLoadsOnceAndAHoldKeepsItsState() = runTest {
        val loads = LoadsStore(loadMillis = 100)
        assertEquals(Load.Loading, LoadsStore.status(loads.state.value, "explore"))
        loads.load("explore")
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "explore"))

        loads.hold(Hold.Loading)
        assertEquals(Load.Loading, LoadsStore.status(loads.state.value, "explore"))

        loads.hold(LoadsStore.holdOf("failed"))
        loads.load("trips")
        assertEquals(Load.Failed, LoadsStore.status(loads.state.value, "trips"))
        loads.retry("trips")
        loads.load("trips")
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "trips"))
        assertNull(LoadsStore.holdOf("nothing"))
    }

    @Test
    fun theTimeLeftReadsInDaysAndHoursUntilTheLastDay() {
        assertEquals("5 days 16 hours", AppWords.daysAndHours(5 * 86_400L + 16 * 3_600 + 59))
        assertEquals("1 day 1 hour", AppWords.daysAndHours(86_400L + 3_600))
        assertNull(AppWords.daysAndHours(86_399))
    }

    @Test
    fun everyPictureHasItsWords() {
        val data = OutboundDataReader.bundled(LocalDate.of(2026, 11, 29))
        data.stays.forEach { stay -> stay.scenes.forEach { assertTrue(it.alt.length > it.subject.length) } }
    }
}
