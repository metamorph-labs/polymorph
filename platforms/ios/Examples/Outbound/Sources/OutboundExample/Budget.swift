// One trip's budget: the model and actions the emitted `BudgetView`
// (`Screens/budget.json`) is handed, from the trip's figures in the chosen
// currency.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// One expense as the table shows it.
struct Expense: Hashable, Sendable {
  var id: Int
  var day: String
  var what: String
  var category: String
  var amount: String
}

struct BudgetRoute: View {
  @Environment(AppModel.self) private var app
  let trip: Trip

  private var words: Words.Budget { app.words.budget }

  var body: some View {
    BudgetView(
      model: model,
      actions: BudgetActions(
        getRowId: { String($0.id) }, getRowName: { $0.what }, onRetry: { app.retry() }))
  }

  private var model: BudgetModel {
    let figures = BudgetFigures(trip)
    let money = app.money
    return BudgetModel(
      loadStatus: app.shown(.ready),
      trip: trip.title,
      stats: [
        PMStatProps(
          label: words.spent, value: money.text(figures.spent), numeric: true, icon: .ledger,
          description: "of \(money.text(figures.budget))"),
        PMStatProps(
          label: words.remaining, value: money.text(figures.remaining), numeric: true,
          description: figures.left),
        PMStatProps(
          label: words.perDay, value: money.text(figures.perDay), numeric: true,
          description: "Over \(trip.nights) \(trip.nights == 1 ? "night" : "nights")"),
      ],
      categories: figures.categories.map {
        PMDonutSegment(key: $0.name, label: $0.name, value: money.convert($0.pounds))
      },
      spent: PMDonutCenter(value: money.text(figures.spent), label: words.spent),
      days: figures.days.map {
        [
          "day": .text(app.clock.shortDayLabel(app.clock.day(trip.startInDays + $0.day))),
          "amount": .number(money.convert($0.pounds)),
        ]
      },
      format: money.format,
      columns: columns,
      expenses: trip.spending.enumerated().map { index, row in
        Expense(
          id: index, day: app.clock.dayLabel(app.clock.day(trip.startInDays + row.day)),
          what: row.what, category: row.category, amount: money.text(row.amountGBP))
      })
  }

  private var columns: [PMDataTableColumn<Expense>] {
    let columns = words.columns
    return [
      PMDataTableColumn(key: "what", header: columns.what, value: { $0.what }),
      PMDataTableColumn(key: "day", header: columns.day, value: { $0.day }),
      PMDataTableColumn(key: "category", header: columns.category, value: { $0.category }),
      PMDataTableColumn(key: "amount", header: columns.amount, value: { $0.amount }, numeric: true),
    ]
  }
}
