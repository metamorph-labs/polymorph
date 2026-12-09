// Emitted from a screen spec (`polymorph-screen/1`): `NewIncidentView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `NewIncidentView` shows. `loadStatus` says which of the four load states it is in.
struct NewIncidentModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: NewIncidentWords
  var hasErrors: Bool
  var errors: [PMErrorSummaryError]
  var title: String
  var titleError: String?
  var severity: String
  var severities: [PMRadioOption]
  var env: String?
  var envs: [PMSelectOptionEntry]
  var services: [String]
  var serviceOptions: [PMMultiSelectOption]
  var servicesError: String?
  var summary: String
  var summaryError: String?
}

/// The code the app supplies to `NewIncidentView`, one closure per action.
struct NewIncidentActions {
  let onTitleChange: @MainActor (String) -> Void
  let onSeverityChange: @MainActor (String) -> Void
  let onEnvChange: @MainActor (String?) -> Void
  let onServicesChange: @MainActor ([String]) -> Void
  let onSummaryChange: @MainActor (String) -> Void
  let onCancel: @MainActor () -> Void
  /// Declares the incident, or shows what is missing.
  let onSubmit: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The form that declares an incident. It asks for little, because it is used in a hurry.
@MainActor
struct NewIncidentView: View {
  let model: NewIncidentModel
  let actions: NewIncidentActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        actions: AnyView(
          PMButton(props: .init(label: model.words.submit, icon: .warning, type: .submit))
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
                      label: model.words.name,
                      description: model.words.nameHelp,
                      error: model.titleError,
                      required: true,
                      id: "incident-title",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.title,
                            onChange: actions.onTitleChange,
                            placeholder: model.words.namePlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.severity,
                      children: AnyView(
                        PMRadioGroup(
                          props: .init(
                            options: model.severities,
                            value: model.severity,
                            onChange: actions.onSeverityChange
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
                      label: model.words.services,
                      error: model.servicesError,
                      required: true,
                      id: "incident-services",
                      children: AnyView(
                        PMMultiSelect(
                          props: .init(
                            options: model.serviceOptions,
                            value: model.services,
                            onChange: actions.onServicesChange,
                            placeholder: model.words.servicesPlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.summary,
                      description: model.words.summaryHelp,
                      error: model.summaryError,
                      required: true,
                      id: "incident-summary",
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 4,
                            value: model.summary,
                            onChange: actions.onSummaryChange,
                            placeholder: model.words.summaryPlaceholder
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

extension NewIncidentActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onTitleChange: { _ in },
    onSeverityChange: { _ in },
    onEnvChange: { _ in },
    onServicesChange: { _ in },
    onSummaryChange: { _ in },
    onCancel: {},
    onSubmit: {},
    onRetry: {}
  )
}
