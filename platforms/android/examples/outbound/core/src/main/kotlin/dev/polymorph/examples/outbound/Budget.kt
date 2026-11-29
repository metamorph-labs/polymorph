// A trip's budget, worked out from its spending rows.

package dev.polymorph.examples.outbound

import java.time.LocalDate

data class Budget(
    val budgetGBP: Double,
    val spentGBP: Double,
    val remainingGBP: Double,
    /** What was spent, over the trip's nights. */
    val perDayGBP: Double,
    /** Each category's total, the largest first. */
    val byCategory: List<Pair<String, Double>>,
    /** Each day's total, in date order. */
    val byDay: List<Pair<LocalDate, Double>>,
    /** Every row with its date, in date order. */
    val rows: List<Pair<LocalDate, Spend>>,
) {
    companion object {
        fun of(trip: Trip): Budget {
            val spent = trip.spending.sumOf { it.amountGBP }
            val rows = trip.spending.map { trip.dateOf(it.day) to it }.sortedBy { it.first }
            return Budget(
                budgetGBP = trip.budgetGBP,
                spentGBP = spent,
                remainingGBP = trip.budgetGBP - spent,
                perDayGBP = spent / trip.nights.coerceAtLeast(1),
                byCategory = trip.spending.groupBy { it.category }
                    .map { (category, spends) -> category to spends.sumOf { it.amountGBP } }
                    .sortedByDescending { it.second },
                byDay = rows.groupBy({ it.first }, { it.second.amountGBP })
                    .map { (date, amounts) -> date to amounts.sum() },
                rows = rows,
            )
        }
    }
}
