// Emitted from a screen spec (`polymorph-screen/1`): `BookRoomView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BookRoomView` shows. `loadStatus` says which of the four load states it is in.
struct BookRoomModel {
  var loadStatus: PMLoadStatus
  /// The stay's name and city.
  var stay: String
  /// The stay, the dates, the nights, the room, the extras and the total, as far as they are
  /// chosen.
  var summary: [PMDescriptionListItem]
  /// What the last press refused; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  var room: PMChoiceValue
  var roomOptions: [PMChoiceCardOption]
  var roomError: String?
  var extras: [String]
  var extraOptions: [PMCheckboxGroupOption]
}

/// The code the app supplies to `BookRoomView`, one closure per action.
struct BookRoomActions {
  /// Return in a field and the submit Button call it.
  let onSubmit: @MainActor () -> Void
  let onRoomChange: @MainActor (PMChoiceValue) -> Void
  let onExtrasChange: @MainActor ([String]) -> Void
  let onBack: @MainActor () -> Void
}

/// Booking a stay, step two: the room, as cards, and the extras.
@MainActor
struct BookRoomView: View {
  let model: BookRoomModel
  let actions: BookRoomActions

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
            PMButton(props: .init(label: "Continue", trailingIcon: .forward, type: .submit))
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
                activeIndex: 1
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
                              label: "Room",
                              error: model.roomError,
                              required: true,
                              id: "room",
                              children: AnyView(
                                PMChoiceCard(
                                  props: .init(
                                    mode: .single,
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

extension BookRoomActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onRoomChange: { _ in },
    onExtrasChange: { _ in },
    onBack: {}
  )
}
