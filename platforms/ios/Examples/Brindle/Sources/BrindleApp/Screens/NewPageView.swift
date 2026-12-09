// Emitted from a screen spec (`polymorph-screen/1`): `NewPageView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewPageView` shows. `loadStatus` says which of the four load states it is in.
struct NewPageModel {
  var loadStatus: PMLoadStatus
  /// The template chosen, or `blank`.
  var template: String
  var templateOptions: [PMChoiceCardOption]
  var space: String?
  var spaceOptions: [PMSelectOptionEntry]
  /// The page it sits under, or the top of the space.
  var parent: String?
  /// The space's pages, as a tree.
  var parentItems: [PMTreeItem]
  var pageTitle: String
  var titleError: String?
}

/// The code the app supplies to `NewPageView`, one closure per action.
struct NewPageActions {
  let onTemplateChange: @MainActor (String) -> Void
  let onSpaceChange: @MainActor (String?) -> Void
  let onParentChange: @MainActor (String?) -> Void
  let onPageTitleChange: @MainActor (String) -> Void
  /// Opens the editor on the new page.
  let onSubmit: @MainActor () -> Void
  let onCancel: @MainActor () -> Void
}

/// The start of a new page: the template it starts from, the space and the page it sits under, and
/// its title, before the person writes it.
@MainActor
struct NewPageView: View {
  let model: NewPageModel
  let actions: NewPageActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "New page",
        actions: AnyView(
          Group {
            PMButton(
              props: .init(label: "Cancel", appearance: .ghostNeutral, onClick: actions.onCancel)
            )
            PMButton(props: .init(label: "Start writing", icon: .edit, type: .submit))
          }
        ),
        description: "Pick where it lives and how it starts. You write it next.",
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                Group {
                  PMFormField(
                    props: .init(
                      label: "Title",
                      error: model.titleError,
                      required: true,
                      id: "title",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.pageTitle,
                            onChange: actions.onPageTitleChange,
                            placeholder: "What is this page about?",
                            maxLength: 120
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Space",
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.spaceOptions,
                            value: model.space,
                            onChange: actions.onSpaceChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Under",
                      description: "The page it sits under, or the top of the space.",
                      children: AnyView(
                        PMTreeSelect(
                          props: .init(
                            label: "Under",
                            items: model.parentItems,
                            value: model.parent,
                            onChange: actions.onParentChange,
                            emptyOption: "The top of the space"
                          )
                        )
                      )
                    )
                  )
                  PMChoiceCard(
                    props: .init(
                      options: model.templateOptions,
                      label: "Start from",
                      value: model.template,
                      onChange: actions.onTemplateChange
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

extension NewPageActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onTemplateChange: { _ in },
    onSpaceChange: { _ in },
    onParentChange: { _ in },
    onPageTitleChange: { _ in },
    onSubmit: {},
    onCancel: {}
  )
}
