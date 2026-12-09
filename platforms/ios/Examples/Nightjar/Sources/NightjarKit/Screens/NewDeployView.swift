// Emitted from a screen spec (`polymorph-screen/1`): `NewDeployView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewDeployView` shows. `loadStatus` says which of the four load states it is in.
struct NewDeployModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: NewDeployWords
  var hasErrors: Bool
  var errors: [PMErrorSummaryError]
  var service: String?
  var services: [PMSelectOptionEntry]
  var serviceError: String?
  var env: String?
  var envs: [PMSelectOptionEntry]
  var version: String?
  var versions: [PMSelectOptionEntry]
  var versionError: String?
  var versionHelp: String?
  var noService: Bool
  var strategy: String
  var strategies: [PMRadioOption]
  /// Whether the canary's watch is asked for.
  var canary: Bool
  /// How long to watch the canary, in seconds.
  var bake: Double?
  var bakeError: String?
  var note: String
  var hasSummary: Bool
  var summary: String
}

/// The code the app supplies to `NewDeployView`, one closure per action.
struct NewDeployActions {
  let onServiceChange: @MainActor (String?) -> Void
  let onEnvChange: @MainActor (String?) -> Void
  let onVersionChange: @MainActor (String?) -> Void
  let onStrategyChange: @MainActor (String) -> Void
  let onBakeChange: @MainActor (Double?) -> Void
  let onNoteChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  /// Starts the deploy, or shows what is missing.
  let onSubmit: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The form that starts a deploy: what, where, how, and a note for the trail.
@MainActor
struct NewDeployView: View {
  let model: NewDeployModel
  let actions: NewDeployActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        actions: AnyView(
          PMButton(props: .init(label: model.words.submit, icon: .delivery, type: .submit))
        ),
        description: model.words.description,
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
                      label: model.words.service,
                      error: model.serviceError,
                      required: true,
                      id: "deploy-service",
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.services,
                            placeholder: model.words.servicePlaceholder,
                            value: model.service,
                            onChange: actions.onServiceChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.environment,
                      required: true,
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.envs,
                            value: model.env,
                            onChange: actions.onEnvChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.version,
                      description: model.versionHelp,
                      error: model.versionError,
                      required: true,
                      id: "deploy-version",
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.versions,
                            placeholder: model.words.versionPlaceholder,
                            disabled: model.noService,
                            value: model.version,
                            onChange: actions.onVersionChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.strategy,
                      children: AnyView(
                        PMRadioGroup(
                          props: .init(
                            options: model.strategies,
                            value: model.strategy,
                            onChange: actions.onStrategyChange
                          )
                        )
                      )
                    )
                  )
                  if model.canary {
                    PMFormField(
                      props: .init(
                        label: model.words.bake,
                        description: model.words.bakeHelp,
                        error: model.bakeError,
                        id: "deploy-bake",
                        children: AnyView(
                          PMDurationInput(
                            props: .init(
                              value: model.bake,
                              onChange: actions.onBakeChange,
                              units: [.minutes, .seconds]
                            )
                          )
                        )
                      )
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.note,
                      description: model.words.noteHelp,
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 3,
                            value: model.note,
                            onChange: actions.onNoteChange,
                            placeholder: model.words.notePlaceholder
                          )
                        )
                      )
                    )
                  )
                  if model.hasSummary {
                    PMText(
                      props: .init(
                        tone: .secondary,
                        children: AnyView(Text(verbatim: model.summary))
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

extension NewDeployActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onServiceChange: { _ in },
    onEnvChange: { _ in },
    onVersionChange: { _ in },
    onStrategyChange: { _ in },
    onBakeChange: { _ in },
    onNoteChange: { _ in },
    onCancel: {},
    onSubmit: {},
    onRetry: {}
  )
}
