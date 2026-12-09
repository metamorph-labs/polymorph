// Emitted from a screen spec (`polymorph-screen/1`): `ProjectFormView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ProjectFormView` shows. `loadStatus` says which of the four load states it is in.
struct ProjectFormModel {
  var loadStatus: PMLoadStatus
  var words: ProjectFormWords
  var title: String
  var description: String
  var submitLabel: String
  var name: String
  var nameError: String?
  var summary: String
}

/// The code the app supplies to `ProjectFormView`, one closure per action.
struct ProjectFormActions {
  /// Closes the sheet and keeps nothing.
  let onCancel: @MainActor () -> Void
  /// Creates or saves the project when its name is lawful.
  let onSubmit: @MainActor () -> Void
  let onNameChange: @MainActor (String) -> Void
  let onSummaryChange: @MainActor (String) -> Void
}

/// A new project, or an existing one's name and summary: the name is required and kept apart from
/// the others.
@MainActor
struct ProjectFormView: View {
  let model: ProjectFormModel
  let actions: ProjectFormActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          Group {
            PMButton(
              props: .init(
                label: model.words.cancel,
                appearance: .ghostNeutral,
                onClick: actions.onCancel
              )
            )
            PMButton(
              props: .init(label: model.submitLabel, appearance: .solidAccent, type: .submit)
            )
          }
        ),
        description: model.description,
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            PMFormField(
              props: .init(
                label: model.words.name,
                error: model.nameError,
                required: true,
                children: AnyView(
                  PMInput(
                    props: .init(
                      value: model.name,
                      onChange: actions.onNameChange,
                      placeholder: model.words.namePlaceholder
                    )
                  )
                )
              )
            )
            PMFormField(
              props: .init(
                label: model.words.summary,
                description: model.words.summaryHelp,
                children: AnyView(
                  PMTextarea(
                    props: .init(
                      rows: 3,
                      value: model.summary,
                      onChange: actions.onSummaryChange,
                      autosize: true
                    )
                  )
                )
              )
            )
          }
        )
      )
    )
  }
}

extension ProjectFormActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onCancel: {},
    onSubmit: {},
    onNameChange: { _ in },
    onSummaryChange: { _ in }
  )
}
