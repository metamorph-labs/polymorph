// The words `data.json` gives each screen, by screen. Both apps read the same
// words, so a screen writes none of these itself.

package dev.polymorph.examples.outbound

data class SignInWords(
    val title: String,
    val phoneLabel: String,
    val sendCode: String,
    val codeLabel: String,
    val codeHint: String,
    val verify: String,
    val providers: List<String>,
)

data class ExploreWords(
    val searchLabel: String,
    val searchPlaceholder: String,
    val datesLabel: String,
    val guestsLabel: String,
    val filterPrice: String,
    val filterRating: String,
    val filterAmenities: String,
    val emptyTitle: String,
    val emptyBody: String,
    val clearFilters: String,
    val perNight: String,
)

data class StayWords(
    val tabs: List<String>,
    val checkIn: String,
    val checkOut: String,
    val sleeps: String,
    val host: String,
    val cancellation: String,
    val book: String,
    val mapLabel: String,
)

data class BookErrorWords(
    val datesRequired: String,
    val nameRequired: String,
    val emailInvalid: String,
    val roomRequired: String,
)

data class BookWords(
    val steps: List<String>,
    val roomLabel: String,
    val extrasLabel: String,
    val nameLabel: String,
    val emailLabel: String,
    val phoneLabel: String,
    val arrivalLabel: String,
    val notesLabel: String,
    val next: String,
    val back: String,
    val submit: String,
    val confirmTitle: String,
    val confirmBody: String,
    val confirmAction: String,
    val cancelAction: String,
    val booked: String,
    val errors: BookErrorWords,
)

data class TripsWords(
    val filters: List<String>,
    val statuses: Map<String, String>,
    val emptyUpcomingTitle: String,
    val emptyUpcomingBody: String,
    val emptyPastTitle: String,
    val emptyPastBody: String,
    val findStay: String,
) {
    fun status(status: TripStatus): String = statuses.getValue(status.key)
}

data class ItineraryWords(
    val countdownLabel: String,
    val ticket: String,
    val showTicket: String,
    val cancelBooking: String,
    val cancelTitle: String,
    val cancelBody: String,
    val cancelAction: String,
    val keepAction: String,
    val cancelled: String,
    val budget: String,
)

data class BudgetWords(
    val spent: String,
    val remaining: String,
    val perDay: String,
    val byCategory: String,
    val byDay: String,
    val rows: String,
    val columnDay: String,
    val columnWhat: String,
    val columnCategory: String,
    val columnAmount: String,
)

data class AssistantWords(
    val title: String,
    val composerLabel: String,
    val composerPlaceholder: String,
    val emptyTitle: String,
    val emptyBody: String,
    val stop: String,
    val approve: String,
    val decline: String,
)

data class SettingsWords(
    val profile: String,
    val nameLabel: String,
    val appearance: String,
    val pairingLabel: String,
    val modeLabel: String,
    val modes: List<String>,
    val notifications: String,
    val notifyDelays: String,
    val notifyReminders: String,
    val notifyOffers: String,
    val currencyLabel: String,
    val signOut: String,
    val signOutTitle: String,
    val signOutAction: String,
    val stayAction: String,
)

data class Words(
    val tabs: List<String>,
    val signIn: SignInWords,
    val explore: ExploreWords,
    val stay: StayWords,
    val book: BookWords,
    val trips: TripsWords,
    val itinerary: ItineraryWords,
    val budget: BudgetWords,
    val assistant: AssistantWords,
    val settings: SettingsWords,
)
