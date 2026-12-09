// Emitted from a screen spec (`polymorph-screen/1`): `ContactFormView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ContactFormView` shows. `loadStatus` says which of the four load states it is in.
struct ContactFormModel {
  var loadStatus: PMLoadStatus
  var words: ContactsWords
  var title: String
  var description: String
  var submitLabel: String
  var name: String
  var nameError: String?
  var email: String
  var emailError: String?
  var company: String
  var role: String
  var phone: String
  var kind: String
  var kinds: [PMSegmentedControlOption]
  var hasErrors: Bool
  var errors: [PMErrorSummaryError]
}

/// The code the app supplies to `ContactFormView`, one closure per action.
struct ContactFormActions {
  let onNameChange: @MainActor (String) -> Void
  let onEmailChange: @MainActor (String) -> Void
  let onCompanyChange: @MainActor (String) -> Void
  let onRoleChange: @MainActor (String) -> Void
  let onPhoneChange: @MainActor (String) -> Void
  let onKindChange: @MainActor (String) -> Void
  let onSubmit: @MainActor () -> Void
  let onCancel: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// A new contact, or changes to one, as a sheet: their name, address, company, role, phone and
/// whether they are work or personal.
@MainActor
struct ContactFormView: View {
  let model: ContactFormModel
  let actions: ContactFormActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        actions: AnyView(
          PMButton(props: .init(label: model.submitLabel, icon: .confirm, type: .submit))
        ),
        description: model.description,
        leadingAction: AnyView(
          PMButton(
            props: .init(
              label: model.words.cancel,
              appearance: .ghostNeutral,
              onClick: actions.onCancel
            )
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
                      label: model.words.fieldName,
                      error: model.nameError,
                      required: true,
                      id: "name",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.name,
                            onChange: actions.onNameChange,
                            placeholder: model.words.namePlaceholder,
                            autoComplete: "name"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.fieldEmail,
                      error: model.emailError,
                      required: true,
                      id: "email",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.email,
                            onChange: actions.onEmailChange,
                            placeholder: model.words.emailPlaceholder,
                            type: .email,
                            autoComplete: "email"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.fieldCompany,
                      id: "company",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.company,
                            onChange: actions.onCompanyChange,
                            placeholder: model.words.companyPlaceholder,
                            autoComplete: "organization"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.fieldRole,
                      id: "role",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.role,
                            onChange: actions.onRoleChange,
                            placeholder: model.words.rolePlaceholder,
                            autoComplete: "organization-title"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.fieldPhone,
                      id: "phone",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.phone,
                            onChange: actions.onPhoneChange,
                            placeholder: model.words.phonePlaceholder,
                            type: .tel,
                            autoComplete: "tel"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.kind,
                      id: "kind",
                      children: AnyView(
                        PMSegmentedControl(
                          props: .init(
                            options: model.kinds,
                            label: model.words.kind,
                            value: model.kind,
                            onChange: actions.onKindChange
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

extension ContactFormActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNameChange: { _ in },
    onEmailChange: { _ in },
    onCompanyChange: { _ in },
    onRoleChange: { _ in },
    onPhoneChange: { _ in },
    onKindChange: { _ in },
    onSubmit: {},
    onCancel: {},
    onRetry: {}
  )
}
