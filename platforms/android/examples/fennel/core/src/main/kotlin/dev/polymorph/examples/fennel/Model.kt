// What Fennel holds: the accounts with their clients and invoices, who is signed
// in, the code on its way to an address, and the look this phone wears. The
// types are the web app's (`apps/landing/src/data/types.ts`), with instants as
// `Instant` and days as `LocalDate`.

package dev.polymorph.examples.fennel

import java.time.Instant
import java.time.LocalDate

enum class PlanId(val id: String) {
    Free("free"),
    Solo("solo"),
    Studio("studio"),
    ;

    companion object {
        fun of(id: String?): PlanId? = entries.firstOrNull { it.id == id }
    }
}

enum class Period(val id: String) {
    Monthly("monthly"),
    Yearly("yearly"),
    ;

    companion object {
        fun of(id: String?): Period? = entries.firstOrNull { it.id == id }
    }
}

enum class Currency(val code: String, val symbol: String) {
    EUR("EUR", "€"),
    GBP("GBP", "£"),
    USD("USD", "$"),
    ;

    companion object {
        fun of(code: String?): Currency? = entries.firstOrNull { it.code == code }
    }
}

enum class BusinessKind(val id: String) {
    Freelancer("freelancer"),
    Studio("studio"),
    Agency("agency"),
    ;

    companion object {
        fun of(id: String?): BusinessKind? = entries.firstOrNull { it.id == id }
    }
}

enum class InvoiceStatus(val id: String) {
    Draft("draft"),
    Sent("sent"),
    Paid("paid"),
    ;

    companion object {
        fun of(id: String?): InvoiceStatus? = entries.firstOrNull { it.id == id }
    }
}

/** What a list shows: a sent invoice past its due day is overdue. */
enum class InvoiceState(val id: String) {
    Draft("draft"),
    Sent("sent"),
    Overdue("overdue"),
    Paid("paid"),
}

enum class EventKind(val id: String) {
    Created("created"),
    Edited("edited"),
    Sent("sent"),
    Reminded("reminded"),
    Paid("paid"),
    Reopened("reopened"),
    ;

    companion object {
        fun of(id: String?): EventKind? = entries.firstOrNull { it.id == id }
    }
}

data class Line(val description: String, val quantity: Double, val rate: Double)

data class InvoiceEvent(val at: Instant, val kind: EventKind)

data class Invoice(
    val id: String,
    /** The number on the document, such as `2026-014`. */
    val number: String,
    val clientId: String,
    val issued: LocalDate,
    val due: LocalDate,
    val lines: List<Line>,
    val note: String,
    val status: InvoiceStatus,
    val sentAt: Instant?,
    val paidAt: Instant?,
    val events: List<InvoiceEvent>,
)

data class Client(val id: String, val name: String, val contact: String, val email: String, val city: String)

data class Business(
    val name: String,
    val kind: BusinessKind,
    /** An ISO 3166 code. */
    val country: String,
    val currency: Currency,
    /** Days a client has to pay. */
    val terms: Int,
)

data class Receipt(val id: String, val at: Instant, val plan: PlanId, val period: Period, val amount: Double)

data class Setup(
    /** The step the person reached, counted from 0. */
    val step: Int,
    val finished: Boolean,
    /** The plan picked before signing up and not yet started. */
    val pendingPlan: PlanId?,
)

enum class TourState(val id: String) {
    New("new"),
    Skipped("skipped"),
    Finished("finished"),
    ;

    companion object {
        fun of(id: String?): TourState? = entries.firstOrNull { it.id == id }
    }
}

data class Account(
    val id: String,
    val name: String,
    val email: String,
    val role: String,
    /** A digest of the password. A provider account has none. */
    val secret: String?,
    /** `google` for the stand-in provider's account, or null. */
    val provider: String?,
    val verified: Boolean,
    val createdAt: Instant,
    val business: Business,
    val setup: Setup,
    val plan: PlanId,
    val period: Period,
    val receipts: List<Receipt>,
    val invites: List<String>,
    val tour: TourState,
    val reminders: Boolean,
    val weeklySummary: Boolean,
    /** The dashboard's first tasks were closed after all five were done. */
    val tasksHidden: Boolean,
    val clients: List<Client>,
    val invoices: List<Invoice>,
) {
    fun client(id: String?): Client? = clients.firstOrNull { it.id == id }

    fun invoice(id: String?): Invoice? = invoices.firstOrNull { it.id == id }
}

enum class Purpose { Verify, Reset }

/** A code on its way to an address, for a new account or a new password. */
data class Pending(val purpose: Purpose, val accountId: String, val code: String, val sentAt: Instant)

enum class ModeChoice { System, Light, Dark }

enum class Density { System, Compact, Standard, Comfortable }

/** How this phone draws Fennel. Press with carmine is the web app's default pairing. */
data class Look(
    val pairing: String = DEFAULT_PAIRING,
    val mode: ModeChoice = ModeChoice.System,
    val density: Density = Density.System,
) {
    companion object {
        const val DEFAULT_PAIRING = "press/carmine"
    }
}

data class Stored(
    val accounts: List<Account>,
    val session: String?,
    val pending: Pending?,
    val look: Look = Look(),
    /** The billing period the welcome's prices were last shown in. */
    val period: Period = Period.Yearly,
) {
    val me: Account? get() = accounts.firstOrNull { it.id == session }

    fun byEmail(email: String): Account? = accounts.firstOrNull { it.email == email }
}

/* The content the welcome and the plans show ------------------------------------ */

data class Plan(
    val id: PlanId,
    val name: String,
    /** The price of one month when billed monthly. */
    val monthly: Double,
    /** The price of one month when billed for a year at once. */
    val yearly: Double,
    /** Invoices a month, or null for no limit. */
    val invoiceLimit: Int?,
    val seats: Int,
)

/** A cell of the plans' comparison: a tick or a cross, or words. */
data class Cell(val included: Boolean, val text: String? = null)

data class CompareRow(val feature: String, val about: String?, val cells: Map<PlanId, Cell>)

data class CompareGroup(val title: String, val rows: List<CompareRow>)

data class Country(val code: String, val name: String, val currency: Currency)

data class Feature(val id: String, val name: String, val title: String, val body: String, val points: List<String>, val picture: String)

data class Quote(val id: String, val text: String, val person: String, val role: String)

data class Faq(val id: String, val question: String, val answer: String)

data class Figure(val label: String, val value: String, val description: String)

/** What the bundled file holds besides the account: the plans and the site's words that are lists. */
data class Content(
    val plans: List<Plan>,
    val comparison: List<CompareGroup>,
    val countries: List<Country>,
    val features: List<Feature>,
    val quotes: List<Quote>,
    val faqs: List<Faq>,
    val figures: List<Figure>,
) {
    fun plan(id: PlanId): Plan = plans.first { it.id == id }

    fun country(code: String?): Country? = countries.firstOrNull { it.code == code }
}
