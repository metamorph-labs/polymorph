// Emitted from a screen spec (`polymorph-screen/1`): `AnnotationFormView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AnnotationFormView` shows. `loadStatus` says which of the four load states it is in.
struct AnnotationFormModel {
  var loadStatus: PMLoadStatus
  /// The sheet's words.
  var words: AnnotationFormWords
  /// Annotate a date, or change the annotation.
  var title: String
  /// Add a new annotation, or save a changed one.
  var submitLabel: String
  /// The day it marks; empty once the date is cleared.
  var day: PMCalendarDate?
  /// Shown after the first refused save.
  var dateError: String?
  /// The first day of data.
  var firstDay: PMCalendarDate
  /// The day the demo data was made, the day after the last day of data.
  var lastDay: PMCalendarDate
  /// The day Settings says a week starts on.
  var firstDayOfWeek: PMFirstDayOfWeek
  /// The number format Settings names.
  var locale: String
  var label: String
  /// Shown after the first refused save.
  var labelError: String?
  var kind: String
  var kindOptions: [PMRadioOption]
}

/// The code the app supplies to `AnnotationFormView`, one closure per action.
struct AnnotationFormActions {
  let onDayChange: @MainActor (PMCalendarDate?) -> Void
  let onLabelChange: @MainActor (String) -> Void
  let onKindChange: @MainActor (String) -> Void
  /// Closes the sheet and keeps nothing.
  let onCancel: @MainActor () -> Void
  /// Saves it, or marks what is missing.
  let onSubmit: @MainActor () -> Void
}

/// An annotation, new or changed, in a sheet: the day it marks, a few words drawn on every trend
/// that covers it, and its kind, over Cancel and Save.
@MainActor
struct AnnotationFormView: View {
  let model: AnnotationFormModel
  let actions: AnnotationFormActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          Group {
            PMButton(
              props: .init(
                label: model.words.cancel,
                appearance: .ghostNeutral,
                onClick: actions.onCancel
              )
            )
            PMButton(props: .init(label: model.submitLabel, type: .submit))
          }
        ),
        description: model.words.description,
        onSubmit: actions.onSubmit,
        children: AnyView(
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
                            label: model.words.date,
                            error: model.dateError,
                            required: true,
                            id: "annotation-date",
                            children: AnyView(
                              PMDatePicker(
                                props: .init(
                                  value: model.day,
                                  onChange: actions.onDayChange,
                                  minValue: model.firstDay,
                                  maxValue: model.lastDay,
                                  locale: model.locale,
                                  firstDayOfWeek: model.firstDayOfWeek
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.label,
                            description: model.words.labelHelp,
                            error: model.labelError,
                            required: true,
                            id: "annotation-label",
                            children: AnyView(
                              PMInput(
                                props: .init(
                                  value: model.label,
                                  onChange: actions.onLabelChange,
                                  placeholder: model.words.labelPlaceholder,
                                  maxLength: 28
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.kind,
                            children: AnyView(
                              PMRadioGroup(
                                props: .init(
                                  options: model.kindOptions,
                                  value: model.kind,
                                  onChange: actions.onKindChange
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
        )
      )
    )
  }
}

extension AnnotationFormActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onDayChange: { _ in },
    onLabelChange: { _ in },
    onKindChange: { _ in },
    onCancel: {},
    onSubmit: {}
  )
}
