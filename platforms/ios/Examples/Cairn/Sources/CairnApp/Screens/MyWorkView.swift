// Emitted from a screen spec (`polymorph-screen/1`): `MyWorkView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `MyWorkView` shows. `loadStatus` says which of the four load states it is in.
struct MyWorkModel {
  var loadStatus: PMLoadStatus
  /// The greeting, with the person's first name.
  var title: String
  /// How long the cycle has left.
  var description: String
  /// Assigned, due this week, in review, done.
  var stats: [PMStatProps]
  /// The other ways to start an issue: a bug report, a feature request.
  var newIssueEntries: [PMMenuEntry]
  /// The first of their open issues.
  var mine: [IssueRow]
  var columns: [PMDataTableColumn<IssueRow>]
  /// What the list says when nothing is assigned to them.
  var mineEmpty: PMEmptyStateProps
  /// The way to the rest, with their count.
  var seeAllLabel: String
  /// The current cycle's name.
  var cycleTitle: String
  /// The share of its issues done.
  var cycleProgress: Double
  var cycleSummary: String
  /// The latest changes on their issues.
  var activity: [PMTimelineEvent]
  var refreshing: Bool
}

/// The code the app supplies to `MyWorkView`, one closure per action.
struct MyWorkActions {
  /// Opens the new-issue form.
  let onNewIssue: @MainActor () -> Void
  let getRowId: @MainActor (IssueRow) -> String
  let getRowName: @MainActor (IssueRow) -> String
  let onOpenIssue: @MainActor (IssueRow) -> Void
  /// Opens Issues filtered to theirs.
  let onSeeAll: @MainActor () -> Void
  let onOpenCycle: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Cairn's home: the signed-in person's numbers, their open issues most pressing first, the cycle,
/// and what changed on their issues.
@MainActor
struct MyWorkView: View {
  let model: MyWorkModel
  let actions: MyWorkActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        primary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: "Your open issues",
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s4,
                      children: AnyView(
                        Group {
                          PMDataTable(
                            props: .init(
                              columns: model.columns,
                              data: model.mine,
                              getRowId: actions.getRowId,
                              emptyState: model.mineEmpty,
                              label: "Your open issues, most pressing first",
                              getRowName: actions.getRowName,
                              onRowClick: actions.onOpenIssue
                            )
                          )
                          PMButton(
                            props: .init(
                              label: model.seeAllLabel,
                              appearance: .outlineNeutral,
                              trailingIcon: .next,
                              onClick: actions.onSeeAll
                            )
                          )
                        }
                      )
                    )
                  )
                )
              )
            )
            PMDashboard.Panel(
              props: .init(
                title: "This cycle",
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s3,
                      children: AnyView(
                        Group {
                          PMHeading(props: .init(level: .level3, children: model.cycleTitle))
                          PMProgress(
                            props: .init(value: model.cycleProgress, label: model.cycleSummary)
                          )
                          PMButton(
                            props: .init(
                              label: "Open the cycle",
                              appearance: .outlineNeutral,
                              trailingIcon: .next,
                              onClick: actions.onOpenCycle
                            )
                          )
                        }
                      )
                    )
                  )
                )
              )
            )
          }
        ),
        description: model.description,
        actions: AnyView(
          PMSplitButton(
            props: .init(
              label: "New issue",
              entries: model.newIssueEntries,
              menuLabel: "More ways to start an issue",
              onClick: actions.onNewIssue,
              icon: .add
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        stats: model.stats,
        secondary: AnyView(
          PMDashboard.Panel(
            props: .init(
              title: "Recent activity on your issues",
              children: AnyView(
                PMTimeline(
                  props: .init(events: model.activity, label: "Recent activity on your issues")
                )
              )
            )
          )
        )
      )
    )
  }
}

extension MyWorkActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNewIssue: {},
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onOpenIssue: { _ in },
    onSeeAll: {},
    onOpenCycle: {},
    onRetry: {},
    onRefresh: {}
  )
}
