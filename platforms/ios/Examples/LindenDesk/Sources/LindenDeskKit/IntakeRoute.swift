// Registering or editing a patient: the emitted form's model and actions
// (`Screens/intake.json`), in a sheet. What is typed is the desk's draft, kept
// with the state, so closing the sheet, a failed save and a relaunch all keep
// it; Discard throws it away. Errors show after the first refused save, at the
// top and at each field, and then follow every change. A saved new patient's
// record opens under the closing sheet.

import PolymorphUI
import SwiftUI

/// The form's words.
struct IntakeWords {
  var restored = Words.intake.restored
  var discard = Words.intake.discard
  var discardTitle = Words.intake.discardTitle
  var discardBody = Words.intake.discardBody
  var discardConfirm = Words.intake.discardConfirm
  var discardCancel = Words.intake.discardCancel
  var cancel = Words.intake.cancel
  var who = Words.intake.section(.who)
  var contact = Words.intake.section(.contact)
  var emergency = Words.intake.section(.emergency)
  var medical = Words.intake.section(.medical)
  var consents = Words.intake.section(.consents)
  var first = Words.intake.first
  var last = Words.intake.last
  var preferred = Words.intake.preferred
  var preferredHelp = Words.intake.preferredHelp
  var dob = Words.intake.dob
  var sex = Words.intake.sex
  var phone = Words.intake.phone
  var phoneHelp = Words.intake.phoneHelp
  var email = Words.intake.email
  var emailHelp = Words.intake.emailHelp
  var address = Words.intake.address
  var postcode = Words.intake.postcode
  var emergencyName = Words.intake.emergencyName
  var emergencyRelation = Words.intake.emergencyRelation
  var emergencyRelationPlaceholder = Words.intake.emergencyRelationPlaceholder
  var emergencyPhone = Words.intake.emergencyPhone
  var emergencyPhoneHelp = Words.intake.emergencyPhoneHelp
  var conditions = Words.intake.conditions
  var conditionsHelp = Words.intake.conditionsHelp
  var hasAllergies = Words.intake.hasAllergies
  var allergies = Words.intake.allergies
  var medications = Words.intake.medications
  var medicationsHelp = Words.intake.medicationsHelp
  var smoking = Words.intake.smoking
  var clinic = Words.intake.clinic
  var clinicHelp = Words.intake.clinicHelp
  var clinicPlaceholder = Words.intake.clinicPlaceholder
  var privacy = Words.consent(.privacy).label
  var privacyHelp = Words.consent(.privacy).description
  var treatment = Words.consent(.treatment).label
  var treatmentHelp = Words.consent(.treatment).description
  var agree = Words.intake.agree
  var optional = Words.intake.optional
}

/// What the form holds, as its fields take it.
struct IntakeValues {
  var first: String
  var last: String
  var preferred: String
  var dob: PMCalendarDate?
  var sex: String?
  var phone: String
  var email: String
  var address: String
  var postcode: String
  var emergencyName: String
  var emergencyRelation: String?
  var emergencyPhone: String
  var conditions: [String]
  var hasAllergies: String?
  var allergies: String
  var medications: [String]
  var smoking: String?
  var clinicId: String?
  var privacy: PMCheckedState
  var treatment: PMCheckedState
  var optionalConsents: [String]

  init(_ draft: PatientDraft) {
    first = draft.first
    last = draft.last
    preferred = draft.preferred
    dob = draft.dob.map(Intake.calendarDate)
    sex = draft.sex?.rawValue
    phone = draft.phone
    email = draft.email
    address = draft.address
    postcode = draft.postcode
    emergencyName = draft.emergencyName
    emergencyRelation = draft.emergencyRelation.isEmpty ? nil : draft.emergencyRelation
    emergencyPhone = draft.emergencyPhone
    conditions = draft.conditions
    hasAllergies = draft.hasAllergies
    allergies = draft.allergies
    medications = draft.medications
    smoking = draft.smoking?.rawValue
    clinicId = draft.clinicId
    privacy = draft.consents.contains(.privacy) ? .checked : .unchecked
    treatment = draft.consents.contains(.treatment) ? .checked : .unchecked
    optionalConsents = Intake.optional.filter { draft.consents.contains($0) }.map(\.rawValue)
  }
}

/// Each field's message: the first error the field has.
struct IntakeFieldErrors {
  var first, last, dob, sex, phone, email, address, postcode: String?
  var emergencyName, emergencyRelation, emergencyPhone: String?
  var hasAllergies, allergies, smoking, clinicId, privacy, treatment: String?

  init(_ errors: [IntakeError]) {
    func at(_ field: IntakeField) -> String? {
      errors.first { $0.field == field }.map { Words.intake.error($0.field, $0.problem) }
    }
    first = at(.first)
    last = at(.last)
    dob = at(.dob)
    sex = at(.sex)
    phone = at(.phone)
    email = at(.email)
    address = at(.address)
    postcode = at(.postcode)
    emergencyName = at(.emergencyName)
    emergencyRelation = at(.emergencyRelation)
    emergencyPhone = at(.emergencyPhone)
    hasAllergies = at(.hasAllergies)
    allergies = at(.allergies)
    smoking = at(.smoking)
    clinicId = at(.clinicId)
    privacy = at(.privacy)
    treatment = at(.treatment)
  }
}

/// The sheet: the form, or why there is none. Only the desk and the manager
/// register and edit patients, and a deleted record has nothing to edit.
struct IntakeRoute: View {
  @Environment(Desk.self) private var desk
  let patientId: String?

  init(patientId: String?) {
    self.patientId = patientId
  }

  var body: some View {
    let title = patientId == nil ? Words.nav.newPatient : Words.nav.editPatient
    if !desk.can.desk {
      IntakeClosed(
        page: title, title: Words.shell.notYoursTitle,
        message: Words.shell.notYoursBody(Words.shell.notYoursDesk), icon: .locked)
    } else if patientId != nil, desk.patient(patientId) == nil {
      IntakeClosed(
        page: title, title: Words.patient.missingTitle, message: Words.patient.missingBody,
        icon: .search)
    } else {
      IntakeForm(patientId: patientId, restored: desk.heldDraft(for: patientId) != nil)
    }
  }
}

private struct IntakeForm: View {
  @Environment(Desk.self) private var desk
  let patientId: String?
  /// Whether the sheet opened on a kept draft. Held from the opening, so the
  /// notice stays while the person carries on typing.
  @State private var restored: Bool
  /// Whether a save has been refused, after which the errors show.
  @State private var tried = false

  init(patientId: String?, restored: Bool) {
    self.patientId = patientId
    _restored = State(initialValue: restored)
  }

  var body: some View {
    let words = Words.intake.self
    let draft = desk.intakeDraft(for: patientId)
    let before = desk.patient(patientId)
    let found = Intake.errors(draft, patients: desk.patients, today: desk.today)
    let errors = tried ? found : []
    let done = Intake.sectionsDone(found).count
    let total = IntakeSection.allCases.count
    let age = draft.dob.flatMap { $0 <= desk.today ? Days.age(born: $0, on: desk.today) : nil }

    IntakeView(
      model: IntakeModel(
        loadStatus: desk.shown(.ready), words: IntakeWords(),
        title: before.map { words.editTitle($0.name) } ?? words.newTitle,
        description: before == nil ? words.newDescription : words.editDescription,
        submitLabel: before == nil ? words.submitNew : words.submitEdit,
        restored: restored, hasDraft: desk.heldDraft(for: patientId) != nil,
        progressLabel: words.progress(done, total), progress: Double(done) / Double(total) * 100,
        summaryTitle: words.summary(errors.count),
        errors: errors.map {
          PMErrorSummaryError(label: words.error($0.field, $0.problem), fieldId: $0.field.fieldId)
        },
        fieldErrors: IntakeFieldErrors(errors), values: IntakeValues(draft),
        dobDescription: age.map { words.age(Words.common.years($0)) } ?? words.dobHelp,
        today: Intake.calendarDate(desk.today),
        sexOptions: Sex.allCases.map { PMRadioOption(value: $0.rawValue, label: Words.sex($0)) },
        relationOptions: words.relations.map { .option(PMSelectOption(value: $0, label: $0)) },
        conditionOptions: desk.lists.conditions.map { PMCheckboxGroupOption(value: $0, label: $0) },
        allergyOptions: [
          PMRadioOption(value: "no", label: words.no),
          PMRadioOption(value: "yes", label: words.yes),
        ],
        asksAllergies: draft.hasAllergies == "yes",
        smokingOptions: Smoking.allCases.map {
          PMRadioOption(value: $0.rawValue, label: Words.smoking($0))
        },
        clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        optionalConsentOptions: Intake.optional.map {
          PMCheckboxGroupOption(
            value: $0.rawValue, label: Words.consent($0).label,
            description: Words.consent($0).description)
        }),
      actions: IntakeActions(
        onSubmit: submit,
        onCancel: { desk.router.dismiss() },
        onDiscard: {
          desk.patientDraft = nil
          desk.router.dismiss()
        },
        onRetry: { desk.retry() },
        onFirstChange: { value in edit { $0.first = value } },
        onLastChange: { value in edit { $0.last = value } },
        onPreferredChange: { value in edit { $0.preferred = value } },
        onDobChange: { value in edit { $0.dob = Intake.day(value) } },
        onSexChange: { value in edit { $0.sex = Sex(rawValue: value) } },
        onPhoneChange: { value in edit { $0.phone = value } },
        onEmailChange: { value in edit { $0.email = value } },
        onAddressChange: { value in edit { $0.address = value } },
        onPostcodeChange: { value in edit { $0.postcode = value } },
        onEmergencyNameChange: { value in edit { $0.emergencyName = value } },
        onEmergencyRelationChange: { value in edit { $0.emergencyRelation = value ?? "" } },
        onEmergencyPhoneChange: { value in edit { $0.emergencyPhone = value } },
        onConditionsChange: { values in edit { $0.conditions = values } },
        onHasAllergiesChange: { value in edit { $0.hasAllergies = value } },
        onAllergiesChange: { value in edit { $0.allergies = value } },
        onMedicationsChange: { values in edit { $0.medications = values } },
        onSmokingChange: { value in edit { $0.smoking = Smoking(rawValue: value) } },
        onClinicChange: { value in edit { $0.clinicId = value } },
        onPrivacyChange: { checked in edit { Self.consent(.privacy, checked == .checked, in: &$0) }
        },
        onTreatmentChange: { checked in
          edit { Self.consent(.treatment, checked == .checked, in: &$0) }
        },
        onOptionalConsentsChange: { values in
          edit { draft in
            draft.consents =
              draft.consents.filter { Intake.required.contains($0) }
              + values.compactMap(Consent.init(rawValue:))
          }
        })
    )
  }

  /// Changes the draft the desk keeps. A change that changes nothing keeps no draft.
  private func edit(_ change: (inout PatientDraft) -> Void) {
    let current = desk.intakeDraft(for: patientId)
    var next = current
    change(&next)
    guard next != current else { return }
    desk.patientDraft = next
  }

  private static func consent(_ consent: Consent, _ given: Bool, in draft: inout PatientDraft) {
    draft.consents.removeAll { $0 == consent }
    if given { draft.consents.append(consent) }
  }

  private func submit() {
    switch desk.submit(intake: desk.intakeDraft(for: patientId)) {
    case .refused:
      tried = true
    case .saved(let id, let isNew, let resumesBooking):
      desk.router.dismiss()
      if resumesBooking {
        desk.router.present(.book)
      } else if isNew {
        desk.router.open(.patient(id))
      }
    }
  }
}

/// The sheet when it has no form to show, with its own way out.
private struct IntakeClosed: View {
  @Environment(Desk.self) private var desk
  let page: String
  let title: String
  let message: String
  let icon: PMIconRole

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: page) {
      PMEmptyState(
        title: title, icon: icon, description: message,
        action: {
          PMButton(
            label: Words.common.close, appearance: .softAccent,
            onClick: { desk.router.dismiss() })
        })
    }
  }
}
