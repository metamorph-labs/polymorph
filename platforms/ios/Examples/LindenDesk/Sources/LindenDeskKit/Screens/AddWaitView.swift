// Emitted from a screen spec (`polymorph-screen/1`): `AddWaitView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AddWaitView` shows. `loadStatus` says which of the four load states it is in.
struct AddWaitModel {
  var loadStatus: PMLoadStatus
  /// The form's words.
  var words: AddWaitWords
  /// What the last press refused; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  /// Every patient, with their phone.
  var patientOptions: [PMComboboxOption]
  var patientId: String?
  var patientError: String?
  var clinicOptions: [PMSelectOptionEntry]
  var clinicId: String?
  /// The services under their kind of visit.
  var serviceOptions: [PMSelectOptionEntry]
  var serviceId: String?
  var serviceError: String?
  /// Whether anyone offers the service at the clinic, so there is a practitioner to ask for.
  var hasPeople: Bool
  /// The practitioners who offer the service at the clinic.
  var staffOptions: [PMSelectOptionEntry]
  /// The practitioner asked for; `null` is anyone.
  var staffId: String?
  /// Mornings, afternoons and evenings.
  var partOptions: [PMCheckboxGroupOption]
  var parts: [String]
  var note: String
}

/// The code the app supplies to `AddWaitView`, one closure per action.
struct AddWaitActions {
  /// Loads the form again after a failure.
  let onRetry: @MainActor () -> Void
  /// Adds them to the list, or lists what is refused.
  let onSubmit: @MainActor () -> Void
  /// Closes the sheet and adds nobody.
  let onCancel: @MainActor () -> Void
  let onPatientChange: @MainActor (String?) -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let onServiceChange: @MainActor (String?) -> Void
  let onStaffChange: @MainActor (String?) -> Void
  let onPartsChange: @MainActor ([String]) -> Void
  let onNoteChange: @MainActor (String) -> Void
}

/// Adding someone to the waiting list: who, at which clinic, for which service and with whom, the
/// parts of the day they can come, and a note. A second entry for the same service at the same
/// clinic is refused.
@MainActor
struct AddWaitView: View {
  let model: AddWaitModel
  let actions: AddWaitActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        actions: AnyView(
          PMButton(props: .init(label: model.words.confirm, icon: .add, type: .submit))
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
          Group {
            PMErrorSummary(props: .init(title: model.words.errors, errors: model.errors))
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
                              label: model.words.patient,
                              error: model.patientError,
                              required: true,
                              id: "wait-patient",
                              children: AnyView(
                                PMCombobox(
                                  props: .init(
                                    options: model.patientOptions,
                                    value: model.patientId,
                                    onChange: actions.onPatientChange,
                                    emptyMessage: model.words.patientNone,
                                    clearable: true,
                                    placeholder: model.words.patientPlaceholder
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.clinic,
                              id: "wait-clinic",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.clinicOptions,
                                    value: model.clinicId,
                                    onChange: actions.onClinicChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.service,
                              error: model.serviceError,
                              required: true,
                              id: "wait-service",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.serviceOptions,
                                    placeholder: model.words.servicePlaceholder,
                                    value: model.serviceId,
                                    onChange: actions.onServiceChange
                                  )
                                )
                              )
                            )
                          )
                          if model.hasPeople {
                            PMFormField(
                              props: .init(
                                label: model.words.staff,
                                id: "wait-staff",
                                children: AnyView(
                                  PMSelect(
                                    props: .init(
                                      options: model.staffOptions,
                                      emptyOption: model.words.anyone,
                                      value: model.staffId,
                                      onChange: actions.onStaffChange
                                    )
                                  )
                                )
                              )
                            )
                          }
                          PMFormField(
                            props: .init(
                              label: model.words.parts,
                              description: model.words.partsHelp,
                              id: "wait-parts",
                              children: AnyView(
                                PMCheckboxGroup(
                                  props: .init(
                                    options: model.partOptions,
                                    value: model.parts,
                                    onChange: actions.onPartsChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.note,
                              id: "wait-note",
                              children: AnyView(
                                PMTextarea(
                                  props: .init(
                                    rows: 2,
                                    value: model.note,
                                    onChange: actions.onNoteChange,
                                    placeholder: model.words.notePlaceholder,
                                    autosize: true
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
        )
      )
    )
  }
}

extension AddWaitActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onSubmit: {},
    onCancel: {},
    onPatientChange: { _ in },
    onClinicChange: { _ in },
    onServiceChange: { _ in },
    onStaffChange: { _ in },
    onPartsChange: { _ in },
    onNoteChange: { _ in }
  )
}
