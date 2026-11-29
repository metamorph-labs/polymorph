// The product's data as the app holds it: `data.json` read into values, with
// every day offset resolved against the day the app launched.

package dev.polymorph.examples.outbound

import java.time.LocalDate

data class Product(val name: String, val tagline: String)

data class Person(val name: String, val email: String, val phone: String, val currency: String)

/** A currency and how many of it one pound buys. */
data class Currency(val code: String, val name: String, val perGBP: Double)

/** What a stay's picture is drawn from: a subject and three colours, as `#RRGGBB`. */
data class Scene(val subject: String, val colours: List<String>)

data class Room(val id: String, val name: String, val description: String, val extraPerNightGBP: Double)

data class Review(val author: String, val rating: Double, val date: LocalDate, val text: String)

data class Location(val latitude: Double, val longitude: Double)

data class Stay(
    val id: String,
    val name: String,
    val city: String,
    val country: String,
    val kind: String,
    val pricePerNightGBP: Double,
    val rating: Double,
    val reviewCount: Int,
    val sleeps: Int,
    val host: String,
    val checkIn: String,
    val checkOut: String,
    val cancellation: String,
    val amenities: List<String>,
    val about: String,
    val location: Location,
    val scenes: List<Scene>,
    val rooms: List<Room>,
    val reviews: List<Review>,
)

/** An extra a booking can add: a price for the stay, or a price for each night. */
data class Extra(val id: String, val name: String, val priceGBP: Double?, val pricePerNightGBP: Double?) {
    fun costGBP(nights: Int): Double = (priceGBP ?: 0.0) + (pricePerNightGBP ?: 0.0) * nights
}

enum class TripStatus(val key: String) {
    Confirmed("confirmed"),
    Pending("pending"),
    Delayed("delayed"),
    Completed("completed"),
    Cancelled("cancelled"),
}

data class Delay(val minutes: Int, val message: String)

/** One booking on a trip's itinerary. `day` counts from the trip's first day. */
data class TripItem(
    val id: String,
    val day: Int,
    val time: String,
    val kind: String,
    val title: String,
    val detail: String,
    val ticket: String? = null,
    val delay: Delay? = null,
)

/** One expense. `day` counts from the trip's first day, and is negative before it. */
data class Spend(val day: Int, val what: String, val category: String, val amountGBP: Double)

data class Trip(
    val id: String,
    val title: String,
    val stayId: String,
    val status: TripStatus,
    val start: LocalDate,
    val nights: Int,
    val guests: Int,
    val budgetGBP: Double,
    val items: List<TripItem>,
    val spending: List<Spend>,
) {
    /** The day the trip ends: the morning after its last night. */
    val end: LocalDate get() = start.plusDays(nights.toLong())

    fun dateOf(day: Int): LocalDate = start.plusDays(day.toLong())
}

data class PlanStep(val title: String, val status: String)

data class ScriptPlan(val title: String, val steps: List<PlanStep>)

data class ScriptToolCall(val name: String, val input: String, val result: String)

data class ScriptApproval(
    val title: String,
    val summary: String,
    val adds: TripItem,
    val spends: Spend,
    val approved: String,
    val declined: String,
)

data class ScriptSource(val title: String, val site: String)

/** One scripted turn of the assistant: whatever of these the script gives it. */
data class ScriptTurn(
    val tripId: String?,
    val reasoning: String?,
    val plan: ScriptPlan?,
    val toolCalls: List<ScriptToolCall>,
    val text: String,
    val approval: ScriptApproval?,
    val sources: List<ScriptSource>,
)

data class Suggestion(val id: String, val prompt: String)

data class AssistantScript(val suggestions: List<Suggestion>, val turns: Map<String, ScriptTurn>) {
    val fallback: ScriptTurn get() = turns.getValue("fallback")
}

data class OutboundData(
    val today: LocalDate,
    val product: Product,
    val words: Words,
    val person: Person,
    val currencies: List<Currency>,
    val amenities: List<String>,
    val stays: List<Stay>,
    val extras: List<Extra>,
    val trips: List<Trip>,
    val assistant: AssistantScript,
) {
    fun stay(id: String): Stay = stays.first { it.id == id }

    fun currency(code: String): Currency = currencies.first { it.code == code }
}
