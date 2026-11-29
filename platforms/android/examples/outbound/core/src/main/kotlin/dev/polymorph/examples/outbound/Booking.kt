// The booking form: three steps over one draft, the checks that refuse a step
// or the submit, and the trip a confirmed booking adds.

package dev.polymorph.examples.outbound

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class BookingField(val step: Int) { Dates(0), Room(1), Name(2), Email(2) }

data class BookingError(val field: BookingField, val message: String)

data class BookingDraft(
    val stayId: String,
    val step: Int = 0,
    val checkIn: LocalDate? = null,
    val checkOut: LocalDate? = null,
    val guests: Int = 2,
    val roomId: String? = null,
    val extras: Set<String> = emptySet(),
    val name: String = "",
    val email: String = "",
    val phone: String = "",
    /** The arrival time as `HH:mm`, or null when none is given. */
    val arrival: String? = null,
    val notes: String = "",
    /** What the last refused step or submit found. Empty until one is refused. */
    val errors: List<BookingError> = emptyList(),
    /** True while the confirm dialog is open. */
    val confirming: Boolean = false,
) {
    val nights: Int
        get() = if (checkIn != null && checkOut != null) ChronoUnit.DAYS.between(checkIn, checkOut).toInt() else 0

    fun error(field: BookingField): String? = errors.firstOrNull { it.field == field }?.message
}

class BookingStore(private val data: OutboundData, private val trips: TripsStore) {
    private val mutable = MutableStateFlow<BookingDraft?>(null)
    val draft: StateFlow<BookingDraft?> = mutable.asStateFlow()

    /** Opens the form for a stay, with the search's dates and guests and the person's details. */
    fun start(stay: Stay, session: SessionState, checkIn: LocalDate?, checkOut: LocalDate?, guests: Int) {
        mutable.value = BookingDraft(
            stayId = stay.id,
            checkIn = checkIn,
            checkOut = checkOut,
            guests = guests.coerceIn(1, stay.sleeps),
            // A stay with one room has nothing to choose.
            roomId = stay.rooms.singleOrNull()?.id,
            name = session.name,
            email = data.person.email,
            phone = data.person.phone,
        )
    }

    /** Changes the draft. An error stays until the next step or submit checks again. */
    fun edit(change: BookingDraft.() -> BookingDraft) = mutable.update { it?.change() }

    /** Moves to the next step, or stays with the step's errors. */
    fun next() = mutable.update { draft ->
        draft ?: return@update null
        val errors = validate(draft, data.words.book.errors).filter { it.field.step == draft.step }
        if (errors.isEmpty()) draft.copy(step = (draft.step + 1).coerceAtMost(LAST_STEP), errors = emptyList())
        else draft.copy(errors = errors)
    }

    fun back() = mutable.update { it?.copy(step = (it.step - 1).coerceAtLeast(0), errors = emptyList()) }

    /** Opens the confirm dialog, or refuses with every error and shows the first step that holds one. */
    fun submit() = mutable.update { draft ->
        draft ?: return@update null
        val errors = validate(draft, data.words.book.errors)
        if (errors.isEmpty()) draft.copy(errors = emptyList(), confirming = true)
        else draft.copy(errors = errors, step = errors.minOf { it.field.step })
    }

    fun dismissConfirm() = mutable.update { it?.copy(confirming = false) }

    /** Adds the trip to the person's trips and closes the form. Returns the trip, or null with no draft. */
    fun confirm(): Trip? {
        val draft = mutable.value ?: return null
        if (validate(draft, data.words.book.errors).isNotEmpty()) return null
        val trip = tripOf(draft, data, existing = trips.state.value.trips)
        trips.add(trip)
        mutable.value = null
        return trip
    }

    fun close() {
        mutable.value = null
    }

    companion object {
        const val LAST_STEP = 2
        private val email = Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")

        fun validate(draft: BookingDraft, words: BookErrorWords): List<BookingError> = buildList {
            val checkIn = draft.checkIn
            val checkOut = draft.checkOut
            if (checkIn == null || checkOut == null || !checkOut.isAfter(checkIn)) {
                add(BookingError(BookingField.Dates, words.datesRequired))
            }
            if (draft.roomId == null) add(BookingError(BookingField.Room, words.roomRequired))
            if (draft.name.isBlank()) add(BookingError(BookingField.Name, words.nameRequired))
            if (!email.matches(draft.email.trim())) add(BookingError(BookingField.Email, words.emailInvalid))
        }

        /** What the stay costs for the draft's nights, room and extras, in pounds. */
        fun totalGBP(draft: BookingDraft, data: OutboundData): Double {
            val stay = data.stay(draft.stayId)
            val room = stay.rooms.firstOrNull { it.id == draft.roomId }
            val perNight = stay.pricePerNightGBP + (room?.extraPerNightGBP ?: 0.0)
            val extras = data.extras.filter { it.id in draft.extras }.sumOf { it.costGBP(draft.nights) }
            return perNight * draft.nights + extras
        }

        /**
         * The trip a confirmed draft makes: confirmed, named after the stay, with the check-in on
         * its itinerary, the stay as one expense and each extra as another, paid on the day it
         * was booked. Its budget is twice the cost, because the form asks for none.
         */
        fun tripOf(draft: BookingDraft, data: OutboundData, existing: List<Trip>): Trip {
            val stay = data.stay(draft.stayId)
            val room = stay.rooms.first { it.id == draft.roomId }
            val start = checkNotNull(draft.checkIn)
            val total = totalGBP(draft, data)
            val number = existing.count { it.id.startsWith("trip-booked-") } + 1
            val extras = data.extras.filter { it.id in draft.extras }
            // The day of booking, counted from the trip's start.
            val booked = ChronoUnit.DAYS.between(start, data.today).toInt()
            val nights = if (draft.nights == 1) "1 night" else "${draft.nights} nights"
            return Trip(
                id = "trip-booked-$number",
                title = "${stay.name}, ${stay.city}",
                stayId = stay.id,
                status = TripStatus.Confirmed,
                start = start,
                nights = draft.nights,
                guests = draft.guests,
                budgetGBP = total * 2,
                items = listOf(
                    TripItem(
                        id = "booked-$number-stay",
                        day = 0,
                        time = stay.checkIn,
                        kind = "stay",
                        title = "Check in at ${stay.name}",
                        detail = "${room.name}, $nights",
                    ),
                ),
                spending = listOf(
                    Spend(day = booked, what = "${stay.name}, $nights", category = "Stay", amountGBP = total - extras.sumOf { it.costGBP(draft.nights) }),
                ) + extras.map { Spend(day = booked, what = it.name, category = "Other", amountGBP = it.costGBP(draft.nights)) },
            )
        }
    }
}
