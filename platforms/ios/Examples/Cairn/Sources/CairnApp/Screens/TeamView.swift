// Emitted from a screen spec (`polymorph-screen/1`): `TeamView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TeamView` shows. `loadStatus` says which of the four load states it is in.
struct TeamModel {
  var loadStatus: PMLoadStatus
  /// The team shown, or `all`.
  var team: String
  var teamOptions: [PMSegmentedControlOption]
  /// The people the team keeps, most loaded first.
  var people: [PersonRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `TeamView`, one closure per action.
struct TeamActions {
  let onTeamChange: @MainActor (String) -> Void
  /// Opens the person's profile.
  let onOpen: @MainActor (String, String) -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Everyone at Fernhill by team, each with their role and the open points they carry, opening their
/// profile.
@MainActor
struct TeamView: View {
  let model: TeamModel
  let actions: TeamActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Team",
        emptyState: model.emptyState,
        description: "Twelve people in four teams, and what each is carrying.",
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              options: model.teamOptions,
              label: "Team",
              value: model.team,
              onChange: actions.onTeamChange
            )
          )
        ),
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                ForEach(model.people, id: \.id) { person in
                  PMCard(
                    props: .init(
                      href: person.href,
                      label: person.profile,
                      onNavigate: { href in actions.onOpen(person.id, href) },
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
                                    children: AnyView(
                                      Group {
                                        PMAvatar(props: .init(name: person.name))
                                        PMStack(
                                          props: .init(
                                            gap: .s1,
                                            children: AnyView(
                                              Group {
                                                PMHeading(
                                                  props: .init(
                                                    level: .level3,
                                                    children: person.title
                                                  )
                                                )
                                                PMText(
                                                  props: .init(
                                                    size: .sm,
                                                    tone: .secondary,
                                                    children: AnyView(Text(verbatim: person.role))
                                                  )
                                                )
                                              }
                                            )
                                          )
                                        )
                                      }
                                    )
                                  )
                                )
                                PMMeter(
                                  props: .init(
                                    label: person.loadLabel,
                                    value: person.points,
                                    max: 40,
                                    warning: 24,
                                    danger: 32,
                                    valueText: person.loadText
                                  )
                                )
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: person.counts))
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

extension TeamActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onTeamChange: { _ in },
    onOpen: { _, _ in },
    onRetry: {},
    onRefresh: {}
  )
}
