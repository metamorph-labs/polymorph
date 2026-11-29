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
  #if os(iOS)
    @Environment(\.horizontalSizeClass) private var sizeClass
  #endif
  let trip: Trip

  /// Whether the stats are the app's row. Dashboard gives a phone one Stat a
  /// line, which fills the first screen before a chart shows, so on a phone
  /// that has its figures the app lays them out: the spending across the
  /// width, then what is left and the daily figure side by side.
  private func tight(_ status: PMLoadStatus) -> Bool {
    #if os(iOS)
      sizeClass == .compact && status == .ready
    #else
      false
    #endif
  }

  private var words: Words.Budget { app.words.budget }

  var body: some View {
    let figures = BudgetFigures(trip)
    let money = app.money
    let format = PMValueFormat(
      style: .currency, currency: money.currency.code, maximumFractionDigits: 0)
    let status = app.shown(.ready)
    let stats = [
      PMStatProps(
        description: "of \(money.text(figures.budget))", icon: .ledger, label: words.spent,
        numeric: true, value: money.text(figures.spent)),
      PMStatProps(
        description: figures.left, label: words.remaining, numeric: true,
        value: money.text(figures.remaining)),
      PMStatProps(
        description: "Over \(trip.nights) \(trip.nights == 1 ? "night" : "nights")",
        label: words.perDay, numeric: true, value: money.text(figures.perDay)),
    ]
    PMDashboard(
      props: .init(
        loadStatus: status, onRetry: { app.retry() },
        description: trip.title,
        primary: AnyView(
          Group {
            if tight(status) {
              UI.stack(gap: .s4) {
                UI.card { PMStat(props: stats[0]) }
                UI.inline(gap: .s4, align: .stretch, wrap: false) {
                  UI.card { PMStat(props: stats[1]) }
                  UI.card { PMStat(props: stats[2]) }
                }
              }
            }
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
        stats: tight(status) ? nil : stats,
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
