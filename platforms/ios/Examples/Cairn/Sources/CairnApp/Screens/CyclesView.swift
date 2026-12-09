// Emitted from a screen spec (`polymorph-screen/1`): `CyclesView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `CyclesView` shows. `loadStatus` says which of the four load states it is in.
struct CyclesModel {
  var loadStatus: PMLoadStatus
  /// Every cycle, the next first.
  var cycles: [CycleRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `CyclesView`, one closure per action.
struct CyclesActions {
  /// Opens the cycle with this id.
  let onOpen: @MainActor (String, String) -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every cycle as a card: its dates, whether it is finished, current or next, and how much of it is
/// done.
@MainActor
struct CyclesView: View {
  let model: CyclesModel
  let actions: CyclesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Cycles",
        emptyState: model.emptyState,
        description: "Two weeks at a time, across every project.",
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                ForEach(model.cycles, id: \.id) { cycle in
                  PMCard(
                    props: .init(
                      href: cycle.href,
                      label: cycle.name,
                      onNavigate: { href in actions.onOpen(cycle.id, href) },
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s3,
                            children: AnyView(
                              Group {
                                PMInline(
                                  props: .init(
                                    gap: .s3,
                                    align: .center,
                                    justify: .between,
                                    wrap: true,
                                    children: AnyView(
                                      Group {
                                        PMHeading(
                                          props: .init(level: .level3, children: cycle.name)
                                        )
                                        PMBadge(
                                          props: .init(tone: cycle.tone, children: cycle.phase)
                                        )
                                      }
                                    )
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: cycle.dates))
                                  )
                                )
                                PMProgress(
                                  props: .init(value: cycle.progress, label: cycle.progressLabel)
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    children: AnyView(Text(verbatim: cycle.summary))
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
              )
            )
          )
        )
      )
    )
  }
}

extension CyclesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _, _ in },
    onRetry: {},
    onRefresh: {}
  )
}
