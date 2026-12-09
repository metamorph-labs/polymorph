// Emitted from a screen spec (`polymorph-screen/1`): `NewTokenView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewTokenView` shows. `loadStatus` says which of the four load states it is in.
struct NewTokenModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AccessWords
  var hasErrors: Bool
  var errors: [PMErrorSummaryError]
  var name: String
  var nameError: String?
  var scopes: [String]
  var scopeOptions: [PMCheckboxGroupOption]
  var scopesError: String?
  var expiry: String
  var expiries: [PMRadioOption]
  var cancel: String
}

/// The code the app supplies to `NewTokenView`, one closure per action.
struct NewTokenActions {
  let onNameChange: @MainActor (String) -> Void
  let onScopesChange: @MainActor ([String]) -> Void
  let onExpiryChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  /// Creates the token, or shows what is missing.
  let onSubmit: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The form that makes an API token: a name, its scopes and when it expires.
@MainActor
struct NewTokenView: View {
  let model: NewTokenModel
  let actions: NewTokenActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.formTitle,
        actions: AnyView(
          PMButton(props: .init(label: model.words.submit, icon: .key, type: .submit))
        ),
        description: model.words.formDescription,
        leadingAction: AnyView(
          PMButton(
            props: .init(label: model.cancel, appearance: .ghostNeutral, onClick: actions.onCancel)
          )
        ),
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.hasErrors {
                    PMErrorSummary(
                      props: .init(title: model.words.errorsTitle, errors: model.errors)
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.formName,
                      description: model.words.formNameHelp,
                      error: model.nameError,
                      required: true,
                      id: "token-name",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.name,
                            onChange: actions.onNameChange,
                            placeholder: model.words.formNamePlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.formScopes,
                      error: model.scopesError,
                      required: true,
                      id: "token-scopes",
                      children: AnyView(
                        PMCheckboxGroup(
                          props: .init(
                            options: model.scopeOptions,
                            value: model.scopes,
                            onChange: actions.onScopesChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.formExpiry,
                      children: AnyView(
                        PMRadioGroup(
                          props: .init(
                            options: model.expiries,
                            value: model.expiry,
                            onChange: actions.onExpiryChange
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

extension NewTokenActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNameChange: { _ in },
    onScopesChange: { _ in },
    onExpiryChange: { _ in },
    onCancel: {},
    onSubmit: {},
    onRetry: {}
  )
}
