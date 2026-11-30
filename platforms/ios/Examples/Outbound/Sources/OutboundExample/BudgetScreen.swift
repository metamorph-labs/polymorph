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
  @Environment(\.dynamicTypeSize) private var typeSize
  let trip: Trip

  /// Whether the stats are the app's. Dashboard gives a phone one Stat a
  /// line, which fills the first screen before a chart shows, and a Stat in
  /// half the width breaks its value inside the number. So on a phone that
  /// has its figures the spending is the one Stat, across the width, and
  /// what is left and the daily figure are rows under it.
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
        label: words.spent, value: money.text(figures.spent), numeric: true, icon: .ledger,
        description: "of \(money.text(figures.budget))"),
      PMStatProps(
        label: words.remaining, value: money.text(figures.remaining), numeric: true,
        description: figures.left),
      PMStatProps(
        label: words.perDay, value: money.text(figures.perDay), numeric: true,
        description: "Over \(trip.nights) \(trip.nights == 1 ? "night" : "nights")"),
    ]
    PMDashboard(
      props: .init(
        loadStatus: status,
        onRetry: { app.retry() },
        title: app.words.itinerary.budget,
        primary: AnyView(
          Group {
            if tight(status) {
              PMStack(gap: .s4) {
                // At the accessibility sizes a Stat's value is wider than a
                // phone and breaks inside the number, so the spending is a
                // row too.
                if !typeSize.isAccessibilitySize {
                  PMCard { PMStat(props: stats[0]) }
                }
                PMCard {
                  PMStack(gap: .s4) {
                    if typeSize.isAccessibilitySize {
                      figure(stats[0])
                      PMSeparator(props: .init())
                    }
                    figure(stats[1])
                    PMSeparator(props: .init())
                    figure(stats[2])
                  }
                }
              }
            }
            PMCard(title: words.byCategory) {
              PMDonutChart(
                props: .init(
                  segments: figures.categories.map {
                    PMDonutSegment(key: $0.name, label: $0.name, value: money.convert($0.pounds))
                  },
                  label: words.byCategory, // The centre's value is drawn at a size that breaks a long
                  // figure at the accessibility sizes, where the row above says it.
                  center: typeSize.isAccessibilitySize
                    ? nil : PMDonutCenter(value: money.text(figures.spent), label: words.spent),
                  format: format))
            }
            PMCard(title: words.byDay) {
              PMBarChart(
                props: .init(
                  data: figures.days.map {
                    [
                      "day": .text(app.clock.shortDayLabel(app.clock.day(trip.startInDays + $0.day))),
                      "amount": .number(money.convert($0.pounds)),
                    ]
                  },
                  series: [PMChartSeries(key: "amount", label: words.columns.amount)],
                  x: PMChartXAxis(key: "day", scale: .band, label: words.columns.day),
                  label: words.byDay,
                  y: PMChartYAxis(label: words.columns.amount, format: format)))
            }
          }),
        description: trip.title,
        stats: tight(status) ? nil : stats,
        secondary: AnyView(
          PMCard(title: words.rows) {
            PMDataTable(
              props: .init(
                columns: columns, data: expenses, getRowId: { String($0.id) },
                emptyState: PMEmptyStateProps(title: words.rows, icon: .ledger), label: words.rows,
                getRowName: { $0.what }))
          }
          // Dashboard's second column is narrow at every width, and DataTable picks its
          // table from the window's width class, so the column says it is compact.
          .environment(\.horizontalSizeClass, .compact))))
  }

  /// A figure as a row: its label and second line, and its value at the
  /// row's end. The row wraps, so a value that does not fit beside its label
  /// goes under it whole: a number is one word and is never broken.
  private func figure(_ stat: PMStatProps) -> some View {
    PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
      PMStack(gap: .s1) {
        PMText(stat.label)
        if let description = stat.description {
          PMText(description, size: .sm, tone: .secondary)
        }
      }
      PMHeading(stat.value, level: .level3)
    }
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
