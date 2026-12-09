// Emitted from a screen spec (`polymorph-screen/1`): `MoreView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `MoreView` shows. `loadStatus` says which of the four load states it is in.
struct MoreModel {
  var loadStatus: PMLoadStatus
  /// The signed-in person's name.
  var name: String
  var role: String
  /// How many pages wait in the archive.
  var archived: String
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `MoreView`, one closure per action.
struct MoreActions {
  let onProfile: @MainActor () -> Void
  let onPeople: @MainActor () -> Void
  let onTemplates: @MainActor () -> Void
  let onArchive: @MainActor () -> Void
  let onHelp: @MainActor () -> Void
  let onSettings: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
}

/// The rest of Brindle: the person's profile, people, templates, the archive, help, settings, and
/// signing out.
@MainActor
struct MoreView: View {
  let model: MoreModel
  let actions: MoreActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "More",
        emptyState: model.emptyState,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                Group {
                  PMList(
                    props: .init(
                      label: "You",
                      children: AnyView(
                        PMList.Item(
                          props: .init(
                            title: model.name,
                            description: model.role,
                            meta: "Your profile",
                            onSelect: actions.onProfile,
                            leading: AnyView(PMAvatar(props: .init(name: model.name)))
                          )
                        )
                      )
                    )
                  )
                  PMList(
                    props: .init(
                      label: "The wiki",
                      children: AnyView(
                        Group {
                          PMList.Item(
                            props: .init(
                              title: "People",
                              description: "Everyone at Marlow Transit",
                              onSelect: actions.onPeople,
                              leading: AnyView(PMIcon(props: .init(name: .team)))
                            )
                          )
                          PMList.Item(
                            props: .init(
                              title: "Templates",
                              description: "Start a page with the right headings",
                              onSelect: actions.onTemplates,
                              leading: AnyView(PMIcon(props: .init(name: .document)))
                            )
                          )
                          PMList.Item(
                            props: .init(
                              title: "Archive",
                              description: "Pages taken out of their spaces",
                              meta: model.archived,
                              onSelect: actions.onArchive,
                              leading: AnyView(PMIcon(props: .init(name: .archive)))
                            )
                          )
                          PMList.Item(
                            props: .init(
                              title: "Help",
                              description: "How Brindle works",
                              onSelect: actions.onHelp,
                              leading: AnyView(PMIcon(props: .init(name: .help)))
                            )
                          )
                          PMList.Item(
                            props: .init(
                              title: "Settings",
                              description: "Theme, reading, following and your data",
                              onSelect: actions.onSettings,
                              leading: AnyView(PMIcon(props: .init(name: .settings)))
                            )
                          )
                        }
                      )
                    )
                  )
                  PMInline(
                    props: .init(
                      children: AnyView(
                        PMButton(
                          props: .init(
                            label: "Sign out",
                            appearance: .outlineNeutral,
                            icon: .signout,
                            onClick: actions.onSignOut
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

extension MoreActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onProfile: {},
    onPeople: {},
    onTemplates: {},
    onArchive: {},
    onHelp: {},
    onSettings: {},
    onSignOut: {}
  )
}
