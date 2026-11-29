// One trip's budget, as a Dashboard: three Stats, the spending by category and
// by day, and every expense. Written by hand: a spec cannot hand BarChart its
// rows, whose type the screen contract has no name for, and `Dashboard.Panel`
// is not a part on iOS, so each panel is a titled Card.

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

struct BudgetScreen: View {
  @Environment(AppModel.self) private var app
  let trip: Trip

  private var words: Words.Budget { app.words.budget }

  var body: some View {
    let figures = BudgetFigures(trip)
    let money = app.money
    let format = PMValueFormat(
      style: .currency, currency: money.currency.code, maximumFractionDigits: 0)
    PMDashboard(
      props: .init(
        loadStatus: app.shown(.ready), onRetry: { app.retry() },
        description: trip.title,
        primary: AnyView(
          Group {
            UI.card(title: words.byCategory) {
              PMDonutChart(
                props: .init(
                  center: PMDonutCenter(value: money.text(figures.spent), label: words.spent),
                  format: format, label: words.byCategory,
                  segments: figures.categories.map {
                    PMDonutSegment(key: $0.name, label: $0.name, value: money.convert($0.pounds))
                  }))
            }
            UI.card(title: words.byDay) {
              PMBarChart(
                props: .init(
                  data: figures.days.map {
                    [
                      "day": .text(app.clock.shortDayLabel(app.clock.day(trip.startInDays + $0.day))),
                      "amount": .number(money.convert($0.pounds)),
                    ]
                  },
                  label: words.byDay,
                  series: [PMChartSeries(key: "amount", label: words.columns.amount)],
                  x: PMChartXAxis(key: "day", scale: .band, label: words.columns.day),
                  y: PMChartYAxis(label: words.columns.amount, format: format)))
            }
          }),
        secondary: AnyView(
          UI.card(title: words.rows) {
            PMDataTable(
              props: .init(
                columns: columns, data: expenses,
                emptyState: PMEmptyStateProps(icon: .ledger, title: words.rows),
                getRowId: { String($0.id) }, getRowName: { $0.what }, label: words.rows))
          }
          // Dashboard's second column is narrow at every width, and DataTable picks its
          // table from the window's width class, so the column says it is compact.
          .environment(\.horizontalSizeClass, .compact)),
        stats: [
          PMStatProps(icon: .ledger, label: words.spent, numeric: true, value: money.text(figures.spent)),
          PMStatProps(label: words.remaining, numeric: true, value: money.text(figures.remaining)),
          PMStatProps(label: words.perDay, numeric: true, value: money.text(figures.perDay)),
        ],
        title: app.words.itinerary.budget))
  }

  private func dayLabel(_ day: Int) -> String {
    app.clock.dayLabel(app.clock.day(trip.startInDays + day))
  }

  private var expenses: [Expense] {
    trip.spending.enumerated().map { index, row in
      Expense(
        id: index, day: dayLabel(row.day), what: row.what, category: row.category,
        amount: app.money.text(row.amountGBP))
    }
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
