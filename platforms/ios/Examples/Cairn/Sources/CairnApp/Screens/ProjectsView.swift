// Emitted from a screen spec (`polymorph-screen/1`): `ProjectsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ProjectsView` shows. `loadStatus` says which of the four load states it is in.
struct ProjectsModel {
  var loadStatus: PMLoadStatus
  /// Every project, with its lead and how far along it is.
  var projects: [ProjectRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `ProjectsView`, one closure per action.
struct ProjectsActions {
  /// Opens the project with this id.
  let onOpen: @MainActor (String, String) -> Void
  /// Opens the team.
  let onTeam: @MainActor () -> Void
  /// Opens the cycles.
  let onCycles: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Every project as a card: what it is, who leads it and how much of it is done, with the way to
/// the team and the cycles.
@MainActor
struct ProjectsView: View {
  let model: ProjectsModel
  let actions: ProjectsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Projects",
        emptyState: model.emptyState,
        description: "What Fernhill is building.",
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s3,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: "Cycles",
                      appearance: .outlineNeutral,
                      icon: .calendar,
                      onClick: actions.onCycles
                    )
                  )
                  PMButton(
                    props: .init(
                      label: "Team",
                      appearance: .outlineNeutral,
                      icon: .team,
                      onClick: actions.onTeam
                    )
                  )
                }
              )
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                ForEach(model.projects, id: \.id) { project in
                  PMCard(
                    props: .init(
                      href: project.href,
                      label: project.name,
                      onNavigate: { href in actions.onOpen(project.id, href) },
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
                                          props: .init(level: .level3, children: project.name)
                                        )
                                        PMBadge(
                                          props: .init(
                                            variant: .outline,
                                            tone: .neutral,
                                            children: project.key
                                          )
                                        )
                                      }
                                    )
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: project.summary))
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    children: AnyView(Text(verbatim: project.lead))
                                  )
                                )
                                PMProgress(
                                  props: .init(
                                    value: project.progress,
                                    label: project.progressLabel
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: project.counts))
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

extension ProjectsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _, _ in },
    onTeam: {},
    onCycles: {},
    onRetry: {},
    onRefresh: {}
  )
}
