// Emitted from a screen spec (`polymorph-screen/1`): `BookDetailsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BookDetailsView` shows. `loadStatus` says which of the four load states it is in.
struct BookDetailsModel {
  var loadStatus: PMLoadStatus
  /// The stay's name and city.
  var stay: String
  /// The stay, the dates, the nights, the room, the extras and the total, as far as they are
  /// chosen.
  var summary: [PMDescriptionListItem]
  /// The total, then that nothing is charged.
  var confirmBody: String
  /// What the last press refused; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  var name: String
  var nameError: String?
  var email: String
  var emailError: String?
  var phone: String
  var arrival: PMTime?
  var notes: String
  /// Whether the confirmation is open.
  var confirming: Bool
}

/// The code the app supplies to `BookDetailsView`, one closure per action.
struct BookDetailsActions {
  /// Return in a field and the submit Button call it.
  let onSubmit: @MainActor () -> Void
  let onNameChange: @MainActor (String) -> Void
  let onEmailChange: @MainActor (String) -> Void
  let onPhoneChange: @MainActor (String) -> Void
  let onArrivalChange: @MainActor (PMTime?) -> Void
  let onNotesChange: @MainActor (String) -> Void
  let onConfirmingChange: @MainActor (Bool) -> Void
  let onConfirm: @MainActor () -> Void
  let onBack: @MainActor () -> Void
}

/// Booking a stay, step three: the traveller's details, then a confirmation.
@MainActor
struct BookDetailsView: View {
  let model: BookDetailsModel
  let actions: BookDetailsActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        actions: AnyView(
          Group {
            PMButton(
              props: .init(label: "Back", onClick: actions.onBack, appearance: .ghostNeutral)
            )
            PMConfirmDialog(
              props: .init(
                cancelLabel: "Not yet",
                confirmLabel: "Confirm",
                description: model.confirmBody,
                onConfirm: actions.onConfirm,
                onOpenChange: actions.onConfirmingChange,
                open: model.confirming,
                title: "Confirm this booking?",
                trigger: AnyView(
                  PMButton(props: .init(icon: .confirm, label: "Confirm booking", type: .submit))
                )
              )
            )
          }
        ),
        children: AnyView(
          Group {
            PMStepper(
              props: .init(
                activeIndex: 2,
                steps: [
                  PMStep(label: "Dates and guests"),
                  PMStep(label: "Room and extras"),
                  PMStep(label: "Your details"),
                ]
              )
            )
            PMErrorSummary(props: .init(errors: model.errors, title: "Check this step"))
            PMCard(
              props: .init(
                children: AnyView(
                  PMStack(
                    props: .init(
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    autoComplete: "name",
                                    onChange: actions.onNameChange,
                                    value: model.name
                                  )
                                )
                              ),
                              error: model.nameError,
                              id: "name",
                              label: "Full name",
                              required: true
                            )
                          )
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    autoComplete: "email",
                                    onChange: actions.onEmailChange,
                                    type: .email,
                                    value: model.email
                                  )
                                )
                              ),
                              error: model.emailError,
                              id: "email",
                              label: "Email",
                              required: true
                            )
                          )
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMPhoneInput(
                                  props: .init(
                                    defaultCountry: "GB",
                                    onChange: actions.onPhoneChange,
                                    value: model.phone
                                  )
                                )
                              ),
                              id: "phone",
                              label: "Phone number"
                            )
                          )
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMTimeInput(
                                  props: .init(
                                    onChange: actions.onArrivalChange,
                                    value: .some(model.arrival)
                                  )
                                )
                              ),
                              id: "arrival",
                              label: "Arrival time"
                            )
                          )
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMTextarea(
                                  props: .init(
                                    onChange: actions.onNotesChange,
                                    rows: 3,
                                    value: model.notes
                                  )
                                )
                              ),
                              id: "notes",
                              label: "Notes for the host"
                            )
                          )
                        }
                      ),
                      gap: .s5
                    )
                  )
                )
              )
            )
            PMCard(
              props: .init(
                children: AnyView(PMDescriptionList(props: .init(items: model.summary))),
                title: "Your booking"
              )
            )
          }
        ),
        description: model.stay,
        onSubmit: actions.onSubmit,
        title: "Book"
      )
    )
  }
}

extension BookDetailsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onNameChange: { _ in },
    onEmailChange: { _ in },
    onPhoneChange: { _ in },
    onArrivalChange: { _ in },
    onNotesChange: { _ in },
    onConfirmingChange: { _ in },
    onConfirm: {},
    onBack: {}
  )
}
