// Emitted from a screen spec (`polymorph-screen/1`): `BudgetView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BudgetView` shows. `loadStatus` says which of the four load states it is in.
struct BudgetModel {
  var loadStatus: PMLoadStatus
  /// The trip's title.
  var trip: String
  /// Spent, remaining and per day.
  var stats: [PMStatProps]
  /// The spending in each category.
  var categories: [PMDonutSegment]
  /// The total, in the donut's hole.
  var spent: PMDonutCenter
  /// The spending on each day: `day`, its short date, and `amount`.
  var days: [[String: PMChartValue?]]
  /// How a price is written.
  var format: PMValueFormat
  var columns: [PMDataTableColumn<Expense>]
  /// Every expense, in the order it was spent.
  var expenses: [Expense]
}

/// The code the app supplies to `BudgetView`, one closure per action.
struct BudgetActions {
  let getRowId: @MainActor (Expense) -> String
  let getRowName: @MainActor (Expense) -> String
  let onRetry: @MainActor () -> Void
}

/// One trip's budget: what is spent, left and spent a day, the spending by category and by day, and
/// every expense.
@MainActor
struct BudgetView: View {
  let model: BudgetModel
  let actions: BudgetActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Budget",
        primary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: "Spending by category",
                children: AnyView(
                  PMDonutChart(
                    props: .init(
                      segments: model.categories,
                      label: "Spending by category",
                      center: model.spent,
                      format: model.format,
                      locale: "en-GB"
                    )
                  )
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: "Spending by day",
                children: AnyView(
                  PMBarChart(
                    props: .init(
                      data: model.days,
                      series: [PMChartSeries(key: "amount", label: "Amount")],
                      x: PMChartXAxis(key: "day", scale: .band, label: "Day"),
                      label: "Spending by day",
                      y: PMChartYAxis(label: "Amount", format: model.format),
                      locale: "en-GB"
                    )
                  )
                )
              )
            )
          }
        ),
        description: model.trip,
        stats: model.stats,
        secondary: AnyView(
          PMDashboard.Panel(
            props: .init(
              title: "Every expense",
              children: AnyView(
                PMDataTable(
                  props: .init(
                    columns: model.columns,
                    data: model.expenses,
                    getRowId: actions.getRowId,
                    emptyState: PMEmptyStateProps(title: "Every expense", icon: .ledger),
                    label: "Every expense",
                    getRowName: actions.getRowName
                  )
                )
              )
            )
          )
        )
      )
    )
  }
}

extension BudgetActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onRetry: {}
  )
}
