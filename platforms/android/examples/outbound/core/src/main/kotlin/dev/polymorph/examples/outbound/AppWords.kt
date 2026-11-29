// The words the Android app needs and `data.json` does not give: a name a
// member requires for assistive technology, or a sentence a member cannot be
// built without. Every other word a person reads comes from the data.

package dev.polymorph.examples.outbound

object AppWords {
    const val SIGN_OUT_BODY = "Your trips and settings stay as they are for this session."
    const val ACCOUNT = "Account"
    const val ERROR_SUMMARY = "Check this step"
    const val TRIP_FILTER = "Which trips"
    const val NO_EXPENSES = "No expenses yet"
    const val PHOTOS = "Photos"
    const val PREVIOUS_PHOTO = "Previous photo"
    const val NEXT_PHOTO = "Next photo"
    const val VIEW_PHOTOS = "View photos"
    const val FILTERS = "Filters"
    const val ANY_RATING = "Any rating"
    const val OR_MORE = "or more"
    const val PHONE_REQUIRED = "Enter your phone number"
    const val CODE_REQUIRED = "Enter the six-digit code"
    const val RATING = "Rating"
    const val REVIEWS = "reviews"
    const val STAYS = "Stays"
    const val DAYS = "Days"
    const val CHOOSE_DAY = "Choose a day"
    const val CHOOSE_DAY_BODY = "Its bookings and tickets show here."
    const val NOTHING_BOOKED = "Nothing is booked on this trip"
    const val MAP_NOTE = "A drawn placeholder. This demo reaches no network, so it loads no map."
    const val REASONING = "Reasoning"
    const val SOURCES = "Sources"
    const val SUGGESTIONS = "Suggested prompts"
    const val YOU = "You"
    const val STOPPED = "Stopped"
    const val LOAD_FAILED = "This did not load."
    const val LINKS_CLOSED = "Links do not open in this demo"
    const val CLOSE = "Close"
    const val SHARE = "Share"
    const val VIEW_STAY = "View stay"

    const val SUMMARY = "Summary"
    const val SUMMARY_STAY = "Stay"
    const val SUMMARY_NIGHTS = "Nights"
    const val SUMMARY_TOTAL = "Total"
    const val NOT_CHOSEN = "Not chosen"
    const val NONE = "None"

    /** A day's number as a person counts it. The data counts from 0. */
    fun dayNumber(day: Int): String = "Day ${day + 1}"

    fun budgetLeft(percent: Long): String = "$percent% of the budget left"

    fun overNights(count: Int): String = "Over ${nights(count)}"

    fun totalIs(total: String, body: String): String = "$SUMMARY_TOTAL $total. $body"

    /**
     * The time left as days and hours, while more than a day is left: "5 days 16 hours". Null in
     * the last day, which a Countdown draws to the second.
     */
    fun daysAndHours(seconds: Long): String? {
        val days = seconds / 86_400
        val hours = seconds % 86_400 / 3_600
        if (days < 1) return null
        return (if (days == 1L) "1 day" else "$days days") + " " + (if (hours == 1L) "1 hour" else "$hours hours")
    }

    fun percent(share: Double): String = "${Math.round(share)}%"

    fun ofBudget(budget: String): String = "of $budget"

    fun booking(count: Int): String = if (count == 1) "1 booking" else "$count bookings"

    fun nights(count: Int): String = if (count == 1) "1 night" else "$count nights"

    fun guests(count: Int): String = if (count == 1) "1 guest" else "$count guests"
}
