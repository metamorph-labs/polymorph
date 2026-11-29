// A trip's budget as numbers: what is spent and left, the spending by category
// and by day, and every row. Amounts stay in pounds; the screen converts them.

import Foundation

struct BudgetFigures: Hashable, Sendable {
  struct Group: Hashable, Sendable {
    var name: String
    var pounds: Double
  }

  struct Day: Hashable, Sendable {
    /// Days from the trip's first day.
    var day: Int
    var pounds: Double
  }

  var budget: Double
  var spent: Double
  var remaining: Double
  /// The spending for each night of the trip.
  var perDay: Double
  /// In the order each category first appears.
  var categories: [Group]
  /// Earliest first.
  var days: [Day]

  /// The share of the budget that is left, or how far over it the spending is:
  /// "40% of the budget left", "5% over the budget".
  var left: String {
    guard budget > 0 else { return "" }
    let share = Int((abs(remaining) / budget * 100).rounded(.toNearestOrAwayFromZero))
    return remaining >= 0 ? "\(share)% of the budget left" : "\(share)% over the budget"
  }

  init(_ trip: Trip) {
    budget = trip.budgetGBP
    spent = trip.spending.reduce(0) { $0 + $1.amountGBP }
    remaining = budget - spent
    perDay = spent / Double(max(trip.nights, 1))
    var categories: [Group] = []
    var days: [Int: Double] = [:]
    for row in trip.spending {
      if let index = categories.firstIndex(where: { $0.name == row.category }) {
        categories[index].pounds += row.amountGBP
      } else {
        categories.append(Group(name: row.category, pounds: row.amountGBP))
      }
      days[row.day, default: 0] += row.amountGBP
    }
    self.categories = categories
    self.days = days.keys.sorted().map { Day(day: $0, pounds: days[$0] ?? 0) }
  }
}
