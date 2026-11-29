// Emitted from a screen spec (`polymorph-screen/1`): `BookDatesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BookDatesView` shows. `loadStatus` says which of the four load states it is in.
struct BookDatesModel {
  var loadStatus: PMLoadStatus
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
}

/// The code the app supplies to `BookDatesView`, one closure per action.
struct BookDatesActions {
  /// Return in a field and the submit Button call it.
  let onSubmit: @MainActor () -> Void
  let onDatesChange: @MainActor (PMDateRange?) -> Void
  let onGuestsChange: @MainActor (Double?) -> Void
}

/// Booking a stay, step one: the dates and the number of guests.
@MainActor
struct BookDatesView: View {
  let model: BookDatesModel
  let actions: BookDatesActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        actions: AnyView(
          PMButton(props: .init(label: "Continue", trailingIcon: .forward, type: .submit))
        ),
        children: AnyView(
          Group {
            PMStepper(
              props: .init(
                activeIndex: 0,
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
                                PMDateRangePicker(
                                  props: .init(
                                    minValue: model.today,
                                    onChange: actions.onDatesChange,
                                    value: .some(model.dates)
                                  )
                                )
                              ),
                              error: model.datesError,
                              id: "dates",
                              label: "Dates",
                              required: true
                            )
                          )
                          PMFormField(
                            props: .init(
                              children: AnyView(
                                PMNumberInput(
                                  props: .init(
                                    max: model.sleeps,
                                    min: 1,
                                    onChange: actions.onGuestsChange,
                                    step: 1,
                                    value: .some(model.guests)
                                  )
                                )
                              ),
                              id: "guests",
                              label: "Guests"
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

extension BookDatesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onDatesChange: { _ in },
    onGuestsChange: { _ in }
  )
}
