// Emitted from a screen spec (`polymorph-screen/1`): `ProjectsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ProjectsView` shows. `loadStatus` says which of the four load states it is in.
struct ProjectsModel {
  var loadStatus: PMLoadStatus
  var words: ProjectsWords
  var description: String
  var refreshing: Bool
  var emptyState: PMEmptyStateProps
  /// Each project with its summary, its counts and its last conversation.
  var projects: [ProjectRow]
  var deleteOpen: Bool
  var deleteTitle: String
}

/// The code the app supplies to `ProjectsView`, one closure per action.
struct ProjectsActions {
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
  let onOpen: @MainActor (String) -> Void
  let onCreate: @MainActor () -> Void
  let onDeleteOpenChange: @MainActor (Bool) -> Void
  let onDelete: @MainActor () -> Void
}

/// The projects, each with what it holds and when it was last talked about, opening its page; a new
/// project, and each project's acts on its menu.
@MainActor
struct ProjectsView: View {
  let model: ProjectsModel
  let actions: ProjectsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(props: .init(label: model.words.create, icon: .add, onClick: actions.onCreate))
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        children: AnyView(
          Group {
            PMList(
              props: .init(
                label: model.words.list,
                children: AnyView(
                  ForEach(model.projects, id: \.id) { project in
                    PMList.Item(
                      props: .init(
                        title: project.name,
                        description: project.detail,
                        meta: project.meta,
                        onSelect: { actions.onOpen(project.id) },
                        leading: AnyView(PMIcon(props: .init(name: project.icon))),
                        trailing: AnyView(
                          PMMenu(
                            props: .init(
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: project.menuLabel,
                                    appearance: .ghostNeutral,
                                    size: .sm,
                                    icon: .overflow,
                                    iconOnly: true
                                  )
                                )
                              ),
                              items: project.menu
                            )
                          )
                        )
                      )
                    )
                  }
                )
              )
            )
            PMConfirmDialog(
              props: .init(
                title: model.deleteTitle,
                confirmLabel: model.words.deleteConfirm,
                onConfirm: actions.onDelete,
                description: model.words.deleteBody,
                tone: .danger,
                cancelLabel: model.words.keep,
                open: model.deleteOpen,
                onOpenChange: actions.onDeleteOpenChange
              )
            )
          }
        )
      )
    )
  }
}

extension ProjectsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onRefresh: {},
    onOpen: { _ in },
    onCreate: {},
    onDeleteOpenChange: { _ in },
    onDelete: {}
  )
}
