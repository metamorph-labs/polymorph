// Emitted from a screen spec (`polymorph-screen/1`): `ServicesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ServicesView` shows. `loadStatus` says which of the four load states it is in.
struct ServicesModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: ServicesWords
  var description: String
  var query: String
  var team: String?
  var teams: [PMSelectOptionEntry]
  var health: String?
  var healths: [PMSelectOptionEntry]
  var rows: [ServiceRow]
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `ServicesView`, one closure per action.
struct ServicesActions {
  let onQueryChange: @MainActor (String) -> Void
  let onTeamChange: @MainActor (String?) -> Void
  let onHealthChange: @MainActor (String?) -> Void
  let onOpen: @MainActor (String) -> Void
  let onDeploy: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Every service in the environment shown, found by a name, a team or a language and narrowed by
/// team and health.
@MainActor
struct ServicesView: View {
  let model: ServicesModel
  let actions: ServicesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.deploy,
              appearance: .solidAccent,
              icon: .delivery,
              onClick: actions.onDeploy
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMStack(
            props: .init(
              gap: .s3,
              children: AnyView(
                Group {
                  PMSearchInput(
                    props: .init(
                      value: model.query,
                      onChange: actions.onQueryChange,
                      placeholder: model.words.searchPlaceholder,
                      ariaLabel: model.words.search
                    )
                  )
                  PMInline(
                    props: .init(
                      gap: .s3,
                      align: .center,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMSelect(
                            props: .init(
                              options: model.teams,
                              placeholder: model.words.anyTeam,
                              emptyOption: model.words.anyTeam,
                              value: model.team,
                              onChange: actions.onTeamChange,
                              ariaLabel: model.words.team
                            )
                          )
                          PMSelect(
                            props: .init(
                              options: model.healths,
                              placeholder: model.words.anyHealth,
                              emptyOption: model.words.anyHealth,
                              value: model.health,
                              onChange: actions.onHealthChange,
                              ariaLabel: model.words.health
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
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.rows, id: \.id) { row in
                  PMList.Item(
                    props: .init(
                      title: row.name,
                      description: row.line,
                      meta: row.meta,
                      onSelect: { actions.onOpen(row.id) },
                      leading: AnyView(
                        Group {
                          if row.down {
                            PMBadge(props: .init(tone: .danger, children: row.health))
                          }
                          if row.degraded {
                            PMBadge(props: .init(tone: .warning, children: row.health))
                          }
                          if row.healthy {
                            PMBadge(props: .init(tone: .success, children: row.health))
                          }
                        }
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

extension ServicesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onTeamChange: { _ in },
    onHealthChange: { _ in },
    onOpen: { _ in },
    onDeploy: {},
    onRefresh: {},
    onRetry: {}
  )
}
