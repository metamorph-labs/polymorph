// Emitted from a screen spec (`polymorph-screen/1`): `BookView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BookView` shows. `loadStatus` says which of the four load states it is in.
struct BookModel {
  enum Step: String {
    case dates, room, details
  }

  var loadStatus: PMLoadStatus
  /// The step shown.
  var step: Step
  /// The step shown, counted from 0, for the Stepper.
  var stepIndex: Double
  /// The stay's name and city.
  var stay: String
  /// The stay, the dates, the nights, the room, the extras and the total, as far as they are
  /// chosen.
  var summary: [PMDescriptionListItem]
  /// What the last press refused; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  var dates: PMDateRange?
  var datesError: String?
  /// A stay cannot start in the past.
  var today: PMCalendarDate
  var guests: Double?
  /// The most guests the stay takes.
  var sleeps: Double
  var room: String
  var roomOptions: [PMChoiceCardOption]
  var roomError: String?
  var extras: [String]
  var extraOptions: [PMCheckboxGroupOption]
  /// The total, then that nothing is charged.
  var confirmBody: String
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

/// The code the app supplies to `BookView`, one closure per action.
struct BookActions {
  /// Return in a field and the submit Button call it.
  let onSubmit: @MainActor () -> Void
  let onDatesChange: @MainActor (PMDateRange?) -> Void
  let onGuestsChange: @MainActor (Double?) -> Void
  let onRoomChange: @MainActor (String) -> Void
  let onExtrasChange: @MainActor ([String]) -> Void
  let onBack: @MainActor () -> Void
  let onNameChange: @MainActor (String) -> Void
  let onEmailChange: @MainActor (String) -> Void
  let onPhoneChange: @MainActor (String) -> Void
  let onArrivalChange: @MainActor (PMTime?) -> Void
  let onNotesChange: @MainActor (String) -> Void
  let onConfirmingChange: @MainActor (Bool) -> Void
  let onConfirm: @MainActor () -> Void
}

/// Outbound's booking, in three steps: the dates and guests, the room and extras, then the person's
/// details and the confirmation. Every step ends with the booking so far.
@MainActor
struct BookView: View {
  let model: BookModel
  let actions: BookActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "Book",
        actions: AnyView(
          Group {
            switch model.step {
            case .dates:
              PMButton(props: .init(label: "Continue", trailingIcon: .forward, type: .submit))
            case .room:
              PMButton(
                props: .init(label: "Back", appearance: .ghostNeutral, onClick: actions.onBack)
              )
              PMButton(props: .init(label: "Continue", trailingIcon: .forward, type: .submit))
            case .details:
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
                activeIndex: model.stepIndex
              )
            )
            PMErrorSummary(props: .init(title: "Check this step", errors: model.errors))
            switch model.step {
            case .dates:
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
                                label: "Dates",
                                error: model.datesError,
                                required: true,
                                id: "dates",
                                children: AnyView(
                                  PMDateRangePicker(
                                    props: .init(
                                      value: model.dates,
                                      onChange: actions.onDatesChange,
                                      minValue: model.today
                                    )
                                  )
                                )
                              )
                            )
                            PMFormField(
                              props: .init(
                                label: "Guests",
                                id: "guests",
                                children: AnyView(
                                  PMNumberInput(
                                    props: .init(
                                      value: model.guests,
                                      onChange: actions.onGuestsChange,
                                      min: 1,
                                      max: model.sleeps,
                                      step: 1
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
            case .room:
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
                                label: "Room",
                                error: model.roomError,
                                required: true,
                                id: "room",
                                children: AnyView(
                                  PMChoiceCard(
                                    props: .init(
                                      options: model.roomOptions,
                                      label: "Room",
                                      value: model.room,
                                      onChange: actions.onRoomChange,
                                      columns: .columns1
                                    )
                                  )
                                )
                              )
                            )
                            PMFormField(
                              props: .init(
                                label: "Extras",
                                id: "extras",
                                children: AnyView(
                                  PMCheckboxGroup(
                                    props: .init(
                                      options: model.extraOptions,
                                      value: model.extras,
                                      onChange: actions.onExtrasChange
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
            case .details:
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
                                      value: model.arrival,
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
            }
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

extension BookActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onDatesChange: { _ in },
    onGuestsChange: { _ in },
    onRoomChange: { _ in },
    onExtrasChange: { _ in },
    onBack: {},
    onNameChange: { _ in },
    onEmailChange: { _ in },
    onPhoneChange: { _ in },
    onArrivalChange: { _ in },
    onNotesChange: { _ in },
    onConfirmingChange: { _ in },
    onConfirm: {}
  )
}
