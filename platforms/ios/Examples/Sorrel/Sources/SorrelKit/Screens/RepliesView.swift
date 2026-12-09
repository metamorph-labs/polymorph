// Emitted from a screen spec (`polymorph-screen/1`): `RepliesView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `RepliesView` shows. `loadStatus` says which of the four load states it is in.
struct RepliesModel {
  var loadStatus: PMLoadStatus
  var words: RepliesWords
  /// The work signature's first words, or that there is none.
  var workSignature: String
  var personalSignature: String
  var away: Bool
  var awayLine: String
  var dates: PMDateRange?
  /// The reply's subject.
  var replyLine: String
}

/// The code the app supplies to `RepliesView`, one closure per action.
struct RepliesActions {
  let onEditWork: @MainActor () -> Void
  let onEditPersonal: @MainActor () -> Void
  let onAwayChange: @MainActor (Bool) -> Void
  let onDatesChange: @MainActor (PMDateRange?) -> Void
  let onEditReply: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// What Sorrel adds to mail the person sends: a signature for each address, and the out-of-office
/// reply with its dates and its words.
@MainActor
struct RepliesView: View {
  let model: RepliesModel
  let actions: RepliesActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        description: model.words.description,
        children: AnyView(
          Group {
            PMSettingsRow.Group(
              props: .init(
                title: model.words.signatures,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.workSignature,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.editWork,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .edit,
                              onClick: actions.onEditWork
                            )
                          )
                        ),
                        description: model.workSignature
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.personalSignature,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.editPersonal,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .edit,
                              onClick: actions.onEditPersonal
                            )
                          )
                        ),
                        description: model.personalSignature
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: model.words.away,
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: model.words.awaySwitch,
                        control: AnyView(
                          PMSwitch(
                            props: .init(checked: model.away, onCheckedChange: actions.onAwayChange)
                          )
                        ),
                        description: model.awayLine
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.dates,
                        control: AnyView(
                          PMDateRangePicker(
                            props: .init(
                              value: model.dates,
                              onChange: actions.onDatesChange,
                              locale: "en-GB",
                              ariaLabel: model.words.dates
                            )
                          )
                        ),
                        description: model.words.datesHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: model.words.reply,
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.replyEdit,
                              appearance: .outlineNeutral,
                              size: .sm,
                              icon: .edit,
                              onClick: actions.onEditReply
                            )
                          )
                        ),
                        description: model.replyLine
                      )
                    )
                  }
                )
              )
            )
          }
        )
      )
    )
  }
}

extension RepliesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onEditWork: {},
    onEditPersonal: {},
    onAwayChange: { _ in },
    onDatesChange: { _ in },
    onEditReply: {},
    onRetry: {}
  )
}
