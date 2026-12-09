// What Fennel works out: what an invoice comes to and whether it is late, the
// next number, the dashboard's sums and income by month, what each client was
// invoiced, the plans' prices and receipts, how strong a password is, the checks
// a form makes and the first tasks. The rules are the web app's
// (`apps/landing/src/logic/`).

package dev.polymorph.examples.fennel

import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong

object Invoices {
    fun totalOf(lines: List<Line>): Double = (lines.sumOf { it.quantity * it.rate } * 100).roundToLong() / 100.0

    fun totalOf(invoice: Invoice): Double = totalOf(invoice.lines)

    /** A sent invoice past its due day is overdue. */
    fun stateOf(invoice: Invoice, today: LocalDate): InvoiceState = when (invoice.status) {
        InvoiceStatus.Draft -> InvoiceState.Draft
        InvoiceStatus.Paid -> InvoiceState.Paid
        InvoiceStatus.Sent -> if (today.isAfter(invoice.due)) InvoiceState.Overdue else InvoiceState.Sent
    }

    /** Days from the due day to today: positive when late. */
    fun daysLate(invoice: Invoice, today: LocalDate): Int = ChronoUnit.DAYS.between(invoice.due, today).toInt()

    fun number(year: Int, run: Int): String = "$year-${run.toString().padStart(3, '0')}"

    /** The next number in the year's run: `2026-015` after `2026-014`. */
    fun nextNumber(invoices: List<Invoice>, today: LocalDate): String {
        val year = today.year
        val taken = invoices.filter { it.number.startsWith("$year-") }.mapNotNull { it.number.substring(5).toIntOrNull() }
        return number(year, (taken.maxOrNull() ?: 0) + 1)
    }

    data class Summary(
        /** Sent and not paid, overdue included. */
        val outstanding: Double,
        val outstandingCount: Int,
        val overdue: Double,
        val overdueCount: Int,
        val paidThisMonth: Double,
        val paidLastMonth: Double,
        /** Mean days from sent to paid over the last 90 days, or null with none paid. */
        val daysToPay: Int?,
        /** Issued in this month, drafts included. */
        val issuedThisMonth: Int,
    )

    fun summarise(invoices: List<Invoice>, now: Instant, zone: ZoneId): Summary {
        val today = LocalDate.ofInstant(now, zone)
        val month = YearMonth.from(today)
        val last = month.minusMonths(1)
        var outstanding = 0.0
        var outstandingCount = 0
        var overdue = 0.0
        var overdueCount = 0
        var paidThisMonth = 0.0
        var paidLastMonth = 0.0
        var issuedThisMonth = 0
        val waits = mutableListOf<Long>()
        for (invoice in invoices) {
            val total = totalOf(invoice)
            if (YearMonth.from(invoice.issued) == month) issuedThisMonth += 1
            if (invoice.status == InvoiceStatus.Sent) {
                outstanding += total
                outstandingCount += 1
                if (stateOf(invoice, today) == InvoiceState.Overdue) {
                    overdue += total
                    overdueCount += 1
                }
            }
            val paidAt = invoice.paidAt
            if (invoice.status == InvoiceStatus.Paid && paidAt != null) {
                val paidDay = LocalDate.ofInstant(paidAt, zone)
                if (YearMonth.from(paidDay) == month) paidThisMonth += total
                if (YearMonth.from(paidDay) == last) paidLastMonth += total
                val sentAt = invoice.sentAt
                if (sentAt != null && ChronoUnit.DAYS.between(paidDay, today) <= 90) {
                    waits += max(0L, ChronoUnit.DAYS.between(LocalDate.ofInstant(sentAt, zone), paidDay))
                }
            }
        }
        return Summary(
            outstanding = outstanding,
            outstandingCount = outstandingCount,
            overdue = overdue,
            overdueCount = overdueCount,
            paidThisMonth = paidThisMonth,
            paidLastMonth = paidLastMonth,
            daysToPay = if (waits.isEmpty()) null else (waits.sum().toDouble() / waits.size).roundToInt(),
            issuedThisMonth = issuedThisMonth,
        )
    }

    data class MonthIncome(val month: YearMonth, val paid: Double, val waiting: Double)

    /** Income for each of the last `count` months, the oldest first. */
    fun incomeByMonth(invoices: List<Invoice>, now: Instant, zone: ZoneId, count: Int): List<MonthIncome> {
        val end = YearMonth.from(LocalDate.ofInstant(now, zone))
        return (0 until count).map { end.minusMonths((count - 1 - it).toLong()) }.map { month ->
            var paid = 0.0
            var waiting = 0.0
            for (invoice in invoices) {
                val paidAt = invoice.paidAt
                if (invoice.status == InvoiceStatus.Paid && paidAt != null && YearMonth.from(LocalDate.ofInstant(paidAt, zone)) == month) paid += totalOf(invoice)
                if (invoice.status == InvoiceStatus.Sent && YearMonth.from(invoice.issued) == month) waiting += totalOf(invoice)
            }
            MonthIncome(month, paid.roundToLong().toDouble(), waiting.roundToLong().toDouble())
        }
    }

    data class Allowance(val used: Int, val limit: Int)

    /** How many invoices the plan allows this month and how many are used, or null with no limit. */
    fun allowance(account: Account, plan: Plan, now: Instant, zone: ZoneId): Allowance? {
        val limit = plan.invoiceLimit ?: return null
        return Allowance(summarise(account.invoices, now, zone).issuedThisMonth, limit)
    }

    data class ClientTotals(val client: Client, val invoiced: Double, val outstanding: Double, val count: Int, val lastIssued: LocalDate?)

    fun clientTotals(account: Account): List<ClientTotals> = account.clients.map { client ->
        val theirs = account.invoices.filter { it.clientId == client.id }
        ClientTotals(
            client = client,
            count = theirs.size,
            invoiced = theirs.filter { it.status != InvoiceStatus.Draft }.sumOf(::totalOf),
            outstanding = theirs.filter { it.status == InvoiceStatus.Sent }.sumOf(::totalOf),
            lastIssued = theirs.maxOfOrNull { it.issued },
        )
    }

    /** What a client was invoiced in each of the last six months, the oldest first. */
    fun clientTrend(account: Account, clientId: String, today: LocalDate): List<Double> {
        val end = YearMonth.from(today)
        return (5 downTo 0).map { back ->
            val month = end.minusMonths(back.toLong())
            account.invoices
                .filter { it.clientId == clientId && it.status != InvoiceStatus.Draft && YearMonth.from(it.issued) == month }
                .sumOf(::totalOf)
        }
    }

    /** Whether the invoice is named by the words: its number, its client, or one of its lines. */
    fun matches(invoice: Invoice, client: Client?, words: String): Boolean {
        val wanted = words.trim().lowercase()
        if (wanted.isEmpty()) return true
        val hay = (listOf(invoice.number, client?.name.orEmpty(), client?.contact.orEmpty()) + invoice.lines.map { it.description })
            .joinToString(" ")
            .lowercase()
        return wanted.split(Regex("\\s+")).all { it in hay }
    }

    /** Every invoice as CSV, the oldest first, for an accountant. */
    fun csv(account: Account, today: LocalDate): String {
        val quote = { text: String -> if (text.any { it == ',' || it == '"' || it == '\n' }) "\"${text.replace("\"", "\"\"")}\"" else text }
        val rows = account.invoices.sortedBy { it.issued }.map { invoice ->
            listOf(
                invoice.number,
                account.client(invoice.clientId)?.name.orEmpty(),
                invoice.issued.toString(),
                invoice.due.toString(),
                stateOf(invoice, today).id,
                "%.2f".format(Locale.ROOT, totalOf(invoice)),
                account.business.currency.code,
            ).joinToString(",") { quote(it) }
        }
        return (listOf("number,client,issued,due,status,total,currency") + rows).joinToString("\n")
    }
}

object Billing {
    /** What one month costs on a period. */
    fun monthlyPrice(plan: Plan, period: Period): Double = if (period == Period.Yearly) plan.yearly else plan.monthly

    /** What is charged at once: a month, or twelve of the yearly month. */
    fun chargeFor(plan: Plan, period: Period): Double = if (period == Period.Yearly) plan.yearly * 12 else plan.monthly

    /** What a year on the yearly period saves against twelve monthly charges. */
    fun yearlySaving(plan: Plan): Double = (plan.monthly - plan.yearly) * 12

    fun isUpgrade(from: PlanId, to: PlanId): Boolean = to.ordinal > from.ordinal

    /** Whether the account has never paid for a plan, so its first one starts with 30 free days. */
    fun hasTrial(account: Account): Boolean = account.receipts.isEmpty()

    /** The receipt starting a plan makes, or null for the free plan. A trial's receipt is for nothing. */
    fun receiptFor(plan: Plan, period: Period, at: Instant, id: String, trial: Boolean): Receipt? {
        if (plan.id == PlanId.Free) return null
        return Receipt(id = id, at = at, plan = plan.id, period = period, amount = if (trial) 0.0 else chargeFor(plan, period))
    }

    /** The day the plan next renews, or null on the free plan. */
    fun renewsOn(account: Account, zone: ZoneId): LocalDate? {
        if (account.plan == PlanId.Free) return null
        val last = account.receipts.lastOrNull() ?: return null
        return LocalDate.ofInstant(last.at, zone).plusDays(if (last.period == Period.Yearly) 365 else 30)
    }
}

object Passwords {
    const val MIN_LENGTH = 10

    private val COMMON = listOf("password", "12345678", "qwerty", "letmein", "fennel", "invoice")

    data class Strength(val score: Int, val length: Boolean, val mixed: Boolean, val digit: Boolean, val symbol: Boolean)

    /** How strong a password is, from 0 to 4. It counts length and variety, so it is a hint. */
    fun strengthOf(password: String): Strength {
        val length = password.length >= MIN_LENGTH
        val mixed = password.any { it in 'a'..'z' } && password.any { it in 'A'..'Z' }
        val digit = password.any { it.isDigit() }
        val symbol = password.any { !it.isLetterOrDigit() }
        val met = { score: Int -> Strength(score, length, mixed, digit, symbol) }
        if (password.isEmpty()) return met(0)
        val lower = password.lowercase()
        if (!length || COMMON.any { it in lower }) return met(1)
        val variety = listOf(mixed, digit, symbol).count { it }
        val long = if (password.length >= 14) 1 else 0
        return met(min(4, max(2, 1 + variety + long)))
    }

    /** The web's digest of a password, so the stored state does not hold the text. It is not a cryptographic hash. */
    fun digest(password: String): String {
        var a = 0x811c9dc5.toInt()
        var b = 0x01000193
        for (char in password) {
            val code = char.code
            a = (a xor code) * 0x01000193
            b = (b + code) * 0x85ebca6b.toInt()
        }
        return "%08x%08x".format(a.toLong() and 0xffffffffL, b.toLong() and 0xffffffffL)
    }
}

object Checks {
    private val EMAIL = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")

    fun isEmail(text: String): Boolean = EMAIL.matches(text.trim())

    fun normalEmail(text: String): String = text.trim().lowercase()

    /** A six-digit code from a number between 0 and 1. */
    fun codeFrom(random: Double): String = ((random * 900_000).toInt() + 100_000).toString()

    /** A code as it is read: `482 913`. */
    fun spaced(code: String): String = if (code.length == 6) "${code.take(3)} ${code.drop(3)}" else code
}

enum class TaskId { Setup, Send, Paid, Invite, Tour }

data class Task(val id: TaskId, val done: Boolean)

object Tasks {
    /** The first tasks of an account, each done when the account shows it. Nothing is ticked by hand. */
    fun of(account: Account): List<Task> = listOf(
        Task(TaskId.Setup, account.setup.finished),
        Task(TaskId.Send, account.invoices.any { it.status != InvoiceStatus.Draft }),
        Task(TaskId.Paid, account.invoices.any { it.status == InvoiceStatus.Paid }),
        Task(TaskId.Invite, account.invites.isNotEmpty()),
        Task(TaskId.Tour, account.tour == TourState.Finished),
    )
}

object Money {
    private fun format(currency: Currency, whole: Boolean): NumberFormat = NumberFormat.getCurrencyInstance(Locale.UK).apply {
        this.currency = java.util.Currency.getInstance(currency.code)
        minimumFractionDigits = if (whole) 0 else 2
        maximumFractionDigits = if (whole) 0 else 2
    }

    /** An amount as the web writes it: `€1,240.00`, or `€1,240` when `whole`. */
    fun of(amount: Double, currency: Currency, whole: Boolean = false): String = format(currency, whole).format(amount)

    /** A whole price such as a plan's: `€12`, and `€12.50` when it has cents. */
    fun price(amount: Double, currency: Currency = Currency.EUR): String = of(amount, currency, whole = amount == Math.floor(amount))
}
