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
        title: "Book",
        actions: AnyView(
          Group {
            PMButton(
              props: .init(label: "Back", appearance: .ghostNeutral, onClick: actions.onBack)
            )
            PMConfirmDialog(
              props: .init(
                title: "Confirm this booking?",
                confirmLabel: "Confirm",
                onConfirm: actions.onConfirm,
                description: model.confirmBody,
                cancelLabel: "Not yet",
                trigger: AnyView(
                  PMButton(props: .init(label: "Confirm booking", icon: .confirm, type: .submit))
                ),
                open: model.confirming,
                onOpenChange: actions.onConfirmingChange
              )
            )
          }
        ),
        description: model.stay,
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            PMStepper(
              props: .init(
                steps: [
                  PMStep(label: "Dates and guests"),
                  PMStep(label: "Room and extras"),
                  PMStep(label: "Your details"),
                ],
                activeIndex: 2
              )
            )
            PMErrorSummary(props: .init(title: "Check this step", errors: model.errors))
            PMCard(
              props: .init(
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: "Full name",
                              error: model.nameError,
                              required: true,
                              id: "name",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.name,
                                    onChange: actions.onNameChange,
                                    autoComplete: "name"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Email",
                              error: model.emailError,
                              required: true,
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
                              label: "Phone number",
                              id: "phone",
                              children: AnyView(
                                PMPhoneInput(
                                  props: .init(
                                    value: model.phone,
                                    onChange: actions.onPhoneChange,
                                    defaultCountry: "GB"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Arrival time",
                              id: "arrival",
                              children: AnyView(
                                PMTimeInput(
                                  props: .init(
                                    value: .some(model.arrival),
                                    onChange: actions.onArrivalChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: "Notes for the host",
                              id: "notes",
                              children: AnyView(
                                PMTextarea(
                                  props: .init(
                                    rows: 3,
                                    value: model.notes,
                                    onChange: actions.onNotesChange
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
            PMCard(
              props: .init(
                title: "Your booking",
                children: AnyView(PMDescriptionList(props: .init(items: model.summary)))
              )
            )
          }
        )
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
