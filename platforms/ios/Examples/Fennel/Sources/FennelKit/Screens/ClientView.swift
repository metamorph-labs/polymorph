// Emitted from a screen spec (`polymorph-screen/1`): `ClientView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ClientView` shows. `loadStatus` says which of the four load states it is in.
struct ClientModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: ClientWords
  var title: String
  var name: String
  var nameError: String?
  var contact: String
  var email: String
  var emailError: String?
  var city: String
  /// A save was tried and something is wrong.
  var faulty: Bool
  var summary: String
  var errors: [PMErrorSummaryError]
  /// The client exists, so it has totals.
  var held: Bool
  var totals: [PMDescriptionListItem]
  var seeInvoices: String
  /// The client has invoices, which name them, so it cannot be deleted.
  var locked: Bool
  var deleteTitle: String
  var deleting: Bool
}

/// The code the app supplies to `ClientView`, one closure per action.
struct ClientActions {
  let onNameChange: @MainActor (String) -> Void
  let onContactChange: @MainActor (String) -> Void
  let onEmailChange: @MainActor (String) -> Void
  let onCityChange: @MainActor (String) -> Void
  let onSeeInvoices: @MainActor () -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  let onDelete: @MainActor () -> Void
  let onCancel: @MainActor () -> Void
  let onSave: @MainActor () -> Void
}

/// A client's details, new or held: the name, the contact person, the address invoices go to and
/// the city. A held client opens their invoices, and one with none can be deleted.
@MainActor
struct ClientView: View {
  let model: ClientModel
  let actions: ClientActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              justify: .end,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: model.words.cancel,
                      appearance: .outlineNeutral,
                      onClick: actions.onCancel
                    )
                  )
                  PMButton(props: .init(label: model.words.save, type: .submit))
                }
              )
            )
          )
        ),
        description: model.words.description,
        onSubmit: actions.onSave,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.faulty {
                    PMErrorSummary(props: .init(title: model.summary, errors: model.errors))
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.name,
                      error: model.nameError,
                      required: true,
                      id: "name",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.name,
                            onChange: actions.onNameChange,
                            autoComplete: "organization"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.contact,
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.contact,
                            onChange: actions.onContactChange,
                            autoComplete: "name"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.email,
                      description: model.words.emailDescription,
                      error: model.emailError,
                      id: "email",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.email,
                            onChange: actions.onEmailChange,
                            type: .email,
                            autoComplete: "email"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.city,
                      children: AnyView(
                        PMInput(props: .init(value: model.city, onChange: actions.onCityChange))
                      )
                    )
                  )
                  if model.held {
                    PMCard(
                      props: .init(
                        title: model.words.totals,
                        children: AnyView(
                          PMStack(
                            props: .init(
                              gap: .s4,
                              children: AnyView(
                                Group {
                                  PMDescriptionList(props: .init(items: model.totals))
                                  PMButton(
                                    props: .init(
                                      label: model.seeInvoices,
                                      appearance: .outlineNeutral,
                                      icon: .document,
                                      onClick: actions.onSeeInvoices
                                    )
                                  )
                                  if model.locked {
                                    PMText(
                                      props: .init(
                                        size: .sm,
                                        tone: .secondary,
                                        children: AnyView(Text(verbatim: model.words.locked))
                                      )
                                    )
                                  } else {
                                    PMConfirmDialog(
                                      props: .init(
                                        title: model.deleteTitle,
                                        confirmLabel: model.words.delete,
                                        onConfirm: actions.onDelete,
                                        description: model.words.deleteBody,
                                        tone: .danger,
                                        cancelLabel: model.words.cancel,
                                        trigger: AnyView(
                                          PMButton(
                                            props: .init(
                                              label: model.words.delete,
                                              appearance: .outlineDanger,
                                              icon: .delete
                                            )
                                          )
                                        ),
                                        open: model.deleting,
                                        onOpenChange: actions.onDeletingChange
                                      )
                                    )
                                  }
                                }
                              )
                            )
                          )
                        )
                      )
                    )
                  }
                }
              )
            )
          )
        )
      )
    )
  }
}

extension ClientActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNameChange: { _ in },
    onContactChange: { _ in },
    onEmailChange: { _ in },
    onCityChange: { _ in },
    onSeeInvoices: {},
    onDeletingChange: { _ in },
    onDelete: {},
    onCancel: {},
    onSave: {}
  )
}
