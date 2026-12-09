// Emitted from a screen spec (`polymorph-screen/1`): `NewEpisodeView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewEpisodeView` shows. `loadStatus` says which of the four load states it is in.
struct NewEpisodeModel {
  var loadStatus: PMLoadStatus
  var title: String
  var number: Double?
  var summary: String
  /// The host, one of the team, by id.
  var host: String?
  var hostOptions: [PMComboboxOption]
  /// Guests by name; anyone may be named.
  var guests: [String]
  /// A picture of the library, by id.
  var cover: String?
  var coverOptions: [PMComboboxOption]
  /// Each field's fault after a refused start.
  var errors: NewEpisodeErrors
  var summaryErrors: [PMErrorSummaryError]
  /// Whether the last start was refused.
  var refused: Bool
}

/// The code the app supplies to `NewEpisodeView`, one closure per action.
struct NewEpisodeActions {
  let onTitleChange: @MainActor (String) -> Void
  let onNumberChange: @MainActor (Double?) -> Void
  let onSummaryChange: @MainActor (String) -> Void
  let onHostChange: @MainActor (String?) -> Void
  let onGuestsChange: @MainActor ([String]) -> Void
  let onCoverChange: @MainActor (String?) -> Void
  /// Starts the episode as a draft.
  let onSubmit: @MainActor () -> Void
  let onCancel: @MainActor () -> Void
}

/// Starts an episode of Tideline Postcards: its title and number, a summary, who is on it and its
/// cover. Everything else waits until there is something to hear.
@MainActor
struct NewEpisodeView: View {
  let model: NewEpisodeModel
  let actions: NewEpisodeActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: "New episode",
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s3,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(props: .init(label: "Start the episode", icon: .add, type: .submit))
                  PMButton(
                    props: .init(
                      label: "Cancel",
                      appearance: .ghostNeutral,
                      onClick: actions.onCancel
                    )
                  )
                }
              )
            )
          )
        ),
        description: "Start with a title. Everything else can wait until there is something to hear.",
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.refused {
                    PMErrorSummary(
                      props: .init(
                        title: "The episode cannot be started yet",
                        errors: model.summaryErrors
                      )
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: "Title",
                      error: model.errors.title,
                      required: true,
                      id: "title",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.title,
                            onChange: actions.onTitleChange,
                            placeholder: "Where is this postcard from?"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Episode number",
                      error: model.errors.number,
                      id: "number",
                      children: AnyView(
                        PMNumberInput(
                          props: .init(
                            value: model.number,
                            onChange: actions.onNumberChange,
                            min: 1,
                            step: 1
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Summary",
                      description: "One sentence a listener reads before pressing play.",
                      id: "summary",
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 3,
                            value: model.summary,
                            onChange: actions.onSummaryChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Host",
                      error: model.errors.host,
                      required: true,
                      id: "host",
                      children: AnyView(
                        PMCombobox(
                          props: .init(
                            options: model.hostOptions,
                            value: model.host,
                            onChange: actions.onHostChange,
                            emptyMessage: "Nobody on the team has that name.",
                            placeholder: "Pick a host"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Guests",
                      description: "Press Return after each name.",
                      id: "guests",
                      children: AnyView(
                        PMTagInput(
                          props: .init(
                            value: model.guests,
                            onChange: actions.onGuestsChange,
                            placeholder: "Add a guest"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: "Cover picture",
                      description: "Any picture from the library. You can change it later.",
                      id: "cover",
                      children: AnyView(
                        PMCombobox(
                          props: .init(
                            options: model.coverOptions,
                            value: model.cover,
                            onChange: actions.onCoverChange,
                            emptyMessage: "No picture has that name.",
                            clearable: true,
                            placeholder: "No cover yet"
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

extension NewEpisodeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onTitleChange: { _ in },
    onNumberChange: { _ in },
    onSummaryChange: { _ in },
    onHostChange: { _ in },
    onGuestsChange: { _ in },
    onCoverChange: { _ in },
    onSubmit: {},
    onCancel: {}
  )
}
