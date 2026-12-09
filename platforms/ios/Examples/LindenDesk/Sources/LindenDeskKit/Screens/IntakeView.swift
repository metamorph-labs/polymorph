// Emitted from a screen spec (`polymorph-screen/1`): `IntakeView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `IntakeView` shows. `loadStatus` says which of the four load states it is in.
struct IntakeModel {
  var loadStatus: PMLoadStatus
  /// The form's words.
  var words: IntakeWords
  /// Register a patient, or edit one by name.
  var title: String
  var description: String
  var submitLabel: String
  /// Whether the form opened on a draft kept from an earlier visit.
  var restored: Bool
  /// Whether anything typed is kept, which Discard throws away.
  var hasDraft: Bool
  /// How many sections are complete.
  var progressLabel: String
  /// The share of sections complete, out of 100.
  var progress: Double
  var summaryTitle: String
  /// Every error, once a save has been refused; empty before.
  var errors: [PMErrorSummaryError]
  /// Each field's message, once a save has been refused.
  var fieldErrors: IntakeFieldErrors
  /// What the form holds.
  var values: IntakeValues
  /// The person's age once a date of birth is chosen, how to choose one before.
  var dobDescription: String
  /// A date of birth cannot be later.
  var today: PMCalendarDate
  var sexOptions: [PMRadioOption]
  var relationOptions: [PMSelectOptionEntry]
  var conditionOptions: [PMCheckboxGroupOption]
  var allergyOptions: [PMRadioOption]
  /// Whether the person has allergies, so the form asks what they are.
  var asksAllergies: Bool
  var smokingOptions: [PMRadioOption]
  var clinicOptions: [PMSelectOptionEntry]
  var optionalConsentOptions: [PMCheckboxGroupOption]
}

/// The code the app supplies to `IntakeView`, one closure per action.
struct IntakeActions {
  /// Saves the form, or lists what stops it.
  let onSubmit: @MainActor () -> Void
  /// Closes the form and keeps what was typed for later.
  let onCancel: @MainActor () -> Void
  /// Throws the draft away and closes the form.
  let onDiscard: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onFirstChange: @MainActor (String) -> Void
  let onLastChange: @MainActor (String) -> Void
  let onPreferredChange: @MainActor (String) -> Void
  let onDobChange: @MainActor (PMCalendarDate?) -> Void
  let onSexChange: @MainActor (String) -> Void
  let onPhoneChange: @MainActor (String) -> Void
  let onEmailChange: @MainActor (String) -> Void
  let onAddressChange: @MainActor (String) -> Void
  let onPostcodeChange: @MainActor (String) -> Void
  let onEmergencyNameChange: @MainActor (String) -> Void
  let onEmergencyRelationChange: @MainActor (String?) -> Void
  let onEmergencyPhoneChange: @MainActor (String) -> Void
  let onConditionsChange: @MainActor ([String]) -> Void
  let onHasAllergiesChange: @MainActor (String) -> Void
  let onAllergiesChange: @MainActor (String) -> Void
  let onMedicationsChange: @MainActor ([String]) -> Void
  let onSmokingChange: @MainActor (String) -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let onPrivacyChange: @MainActor (PMCheckedState) -> Void
  let onTreatmentChange: @MainActor (PMCheckedState) -> Void
  let onOptionalConsentsChange: @MainActor ([String]) -> Void
}

/// Registering a patient, or changing their details, in five sections: who they are, how to reach
/// them, their emergency contact, their medical history, and their home clinic and consents. A
/// refused save lists every error at the top and marks each field.
@MainActor
struct IntakeView: View {
  let model: IntakeModel
  let actions: IntakeActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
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
            PMButton(props: .init(label: model.submitLabel, icon: .confirm, type: .submit))
          }
        ),
        description: model.description,
        leadingAction: model.hasDraft
          ? AnyView(
            PMConfirmDialog(
              props: .init(
                title: model.words.discardTitle,
                confirmLabel: model.words.discardConfirm,
                onConfirm: actions.onDiscard,
                description: model.words.discardBody,
                tone: .danger,
                cancelLabel: model.words.discardCancel,
                trigger: AnyView(
                  PMButton(props: .init(label: model.words.discard, appearance: .ghostNeutral))
                )
              )
            )
          )
          : nil,
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            if model.restored {
              PMAlert(
                props: .init(tone: .info, children: AnyView(Text(verbatim: model.words.restored)))
              )
            }
            PMStack(
              props: .init(
                gap: .s2,
                children: AnyView(
                  Group {
                    PMText(
                      props: .init(
                        size: .sm,
                        tone: .secondary,
                        children: AnyView(Text(verbatim: model.progressLabel))
                      )
                    )
                    PMProgress(props: .init(value: model.progress, label: model.progressLabel))
                  }
                )
              )
            )
            PMErrorSummary(props: .init(title: model.summaryTitle, errors: model.errors))
            PMCard(
              props: .init(
                title: model.words.who,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: model.words.first,
                              error: model.fieldErrors.first,
                              required: true,
                              id: "intake-first",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.first,
                                    onChange: actions.onFirstChange,
                                    autoComplete: "off"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.last,
                              error: model.fieldErrors.last,
                              required: true,
                              id: "intake-last",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.last,
                                    onChange: actions.onLastChange,
                                    autoComplete: "off"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.preferred,
                              description: model.words.preferredHelp,
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.preferred,
                                    onChange: actions.onPreferredChange,
                                    autoComplete: "off"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.dob,
                              description: model.dobDescription,
                              error: model.fieldErrors.dob,
                              required: true,
                              id: "intake-dob",
                              children: AnyView(
                                PMDatePicker(
                                  props: .init(
                                    value: model.values.dob,
                                    onChange: actions.onDobChange,
                                    maxValue: model.today
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.sex,
                              error: model.fieldErrors.sex,
                              required: true,
                              id: "intake-sex",
                              children: AnyView(
                                PMRadioGroup(
                                  props: .init(
                                    options: model.sexOptions,
                                    value: model.values.sex,
                                    onChange: actions.onSexChange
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
                title: model.words.contact,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: model.words.phone,
                              description: model.words.phoneHelp,
                              error: model.fieldErrors.phone,
                              required: true,
                              id: "intake-phone",
                              children: AnyView(
                                PMPhoneInput(
                                  props: .init(
                                    value: model.values.phone,
                                    onChange: actions.onPhoneChange,
                                    defaultCountry: "GB"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.email,
                              description: model.words.emailHelp,
                              error: model.fieldErrors.email,
                              id: "intake-email",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.email,
                                    onChange: actions.onEmailChange,
                                    type: .email,
                                    autoComplete: "off"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.address,
                              error: model.fieldErrors.address,
                              required: true,
                              id: "intake-address",
                              children: AnyView(
                                PMTextarea(
                                  props: .init(
                                    rows: 2,
                                    value: model.values.address,
                                    onChange: actions.onAddressChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.postcode,
                              error: model.fieldErrors.postcode,
                              required: true,
                              id: "intake-postcode",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.postcode,
                                    onChange: actions.onPostcodeChange,
                                    autoComplete: "off"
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
                title: model.words.emergency,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: model.words.emergencyName,
                              error: model.fieldErrors.emergencyName,
                              required: true,
                              id: "intake-emergencyName",
                              children: AnyView(
                                PMInput(
                                  props: .init(
                                    value: model.values.emergencyName,
                                    onChange: actions.onEmergencyNameChange,
                                    autoComplete: "off"
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.emergencyRelation,
                              error: model.fieldErrors.emergencyRelation,
                              required: true,
                              id: "intake-emergencyRelation",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.relationOptions,
                                    placeholder: model.words.emergencyRelationPlaceholder,
                                    value: model.values.emergencyRelation,
                                    onChange: actions.onEmergencyRelationChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.emergencyPhone,
                              description: model.words.emergencyPhoneHelp,
                              error: model.fieldErrors.emergencyPhone,
                              required: true,
                              id: "intake-emergencyPhone",
                              children: AnyView(
                                PMPhoneInput(
                                  props: .init(
                                    value: model.values.emergencyPhone,
                                    onChange: actions.onEmergencyPhoneChange,
                                    defaultCountry: "GB"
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
                title: model.words.medical,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: model.words.conditions,
                              description: model.words.conditionsHelp,
                              children: AnyView(
                                PMCheckboxGroup(
                                  props: .init(
                                    options: model.conditionOptions,
                                    value: model.values.conditions,
                                    onChange: actions.onConditionsChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.hasAllergies,
                              error: model.fieldErrors.hasAllergies,
                              required: true,
                              id: "intake-hasAllergies",
                              children: AnyView(
                                PMRadioGroup(
                                  props: .init(
                                    options: model.allergyOptions,
                                    value: model.values.hasAllergies,
                                    onChange: actions.onHasAllergiesChange,
                                    orientation: .horizontal
                                  )
                                )
                              )
                            )
                          )
                          if model.asksAllergies {
                            PMFormField(
                              props: .init(
                                label: model.words.allergies,
                                error: model.fieldErrors.allergies,
                                required: true,
                                id: "intake-allergies",
                                children: AnyView(
                                  PMInput(
                                    props: .init(
                                      value: model.values.allergies,
                                      onChange: actions.onAllergiesChange,
                                      autoComplete: "off"
                                    )
                                  )
                                )
                              )
                            )
                          }
                          PMFormField(
                            props: .init(
                              label: model.words.medications,
                              description: model.words.medicationsHelp,
                              children: AnyView(
                                PMTagInput(
                                  props: .init(
                                    value: model.values.medications,
                                    onChange: actions.onMedicationsChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.smoking,
                              error: model.fieldErrors.smoking,
                              required: true,
                              id: "intake-smoking",
                              children: AnyView(
                                PMRadioGroup(
                                  props: .init(
                                    options: model.smokingOptions,
                                    value: model.values.smoking,
                                    onChange: actions.onSmokingChange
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
                title: model.words.consents,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s5,
                      children: AnyView(
                        Group {
                          PMFormField(
                            props: .init(
                              label: model.words.clinic,
                              description: model.words.clinicHelp,
                              error: model.fieldErrors.clinicId,
                              required: true,
                              id: "intake-clinicId",
                              children: AnyView(
                                PMSelect(
                                  props: .init(
                                    options: model.clinicOptions,
                                    placeholder: model.words.clinicPlaceholder,
                                    value: model.values.clinicId,
                                    onChange: actions.onClinicChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.privacy,
                              description: model.words.privacyHelp,
                              error: model.fieldErrors.privacy,
                              required: true,
                              id: "intake-privacy",
                              children: AnyView(
                                PMCheckbox(
                                  props: .init(
                                    label: model.words.agree,
                                    checked: model.values.privacy,
                                    onCheckedChange: actions.onPrivacyChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.treatment,
                              description: model.words.treatmentHelp,
                              error: model.fieldErrors.treatment,
                              required: true,
                              id: "intake-treatment",
                              children: AnyView(
                                PMCheckbox(
                                  props: .init(
                                    label: model.words.agree,
                                    checked: model.values.treatment,
                                    onCheckedChange: actions.onTreatmentChange
                                  )
                                )
                              )
                            )
                          )
                          PMFormField(
                            props: .init(
                              label: model.words.optional,
                              children: AnyView(
                                PMCheckboxGroup(
                                  props: .init(
                                    options: model.optionalConsentOptions,
                                    value: model.values.optionalConsents,
                                    onChange: actions.onOptionalConsentsChange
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

extension IntakeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onCancel: {},
    onDiscard: {},
    onRetry: {},
    onFirstChange: { _ in },
    onLastChange: { _ in },
    onPreferredChange: { _ in },
    onDobChange: { _ in },
    onSexChange: { _ in },
    onPhoneChange: { _ in },
    onEmailChange: { _ in },
    onAddressChange: { _ in },
    onPostcodeChange: { _ in },
    onEmergencyNameChange: { _ in },
    onEmergencyRelationChange: { _ in },
    onEmergencyPhoneChange: { _ in },
    onConditionsChange: { _ in },
    onHasAllergiesChange: { _ in },
    onAllergiesChange: { _ in },
    onMedicationsChange: { _ in },
    onSmokingChange: { _ in },
    onClinicChange: { _ in },
    onPrivacyChange: { _ in },
    onTreatmentChange: { _ in },
    onOptionalConsentsChange: { _ in }
  )
}
