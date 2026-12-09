// Add to the waiting list: the emitted form's model and actions
// (`Screens/add-wait.json`), presented as a sheet. The form is the sheet's own
// until it adds someone; Cancel and a swipe down add nobody.

import PolymorphUI
import SwiftUI

/// The waiting-list form's words.
struct AddWaitWords {
  var title = Words.waitDialog.title
  var description = Words.waitDialog.description
  var errors = Words.waitDialog.errors
  var cancel = Words.waitDialog.keep
  var confirm = Words.waitDialog.confirm
  var patient = Words.waitDialog.patient
  var patientPlaceholder = Words.waitDialog.patientPlaceholder
  var patientNone = Words.waitDialog.patientNone
  var clinic = Words.waitDialog.clinic
  var service = Words.waitDialog.service
  var servicePlaceholder = Words.waitDialog.servicePlaceholder
  var staff = Words.waitDialog.staff
  var anyone = Words.common.anyone
  var parts = Words.waitDialog.parts
  var partsHelp = Words.waitDialog.partsHelp
  var note = Words.waitDialog.note
  var notePlaceholder = Words.waitDialog.notePlaceholder
}

struct AddWaitSheet: View {
  @Environment(Desk.self) private var desk
  /// The form as it is being written, from the clinic Today shows once the sheet appears.
  @State private var draft: WaitDraft?
  /// Whether the last press was refused, so the fields show their errors.
  @State private var tried = false

  var body: some View {
    let draft = draft ?? desk.newWaitDraft()
    let errors = tried ? desk.refusals(draft) : []
    let at = { (id: String) in errors.first { $0.fieldId == id }?.label }
    let people = desk.service(draft.serviceId).map {
      Schedule.offering(desk.diary, $0, at: draft.clinicId)
    } ?? []
    AddWaitView(
      model: AddWaitModel(
        loadStatus: desk.shown(desk.isLoaded("addWait") ? .ready : .loading),
        words: AddWaitWords(),
        errors: errors.map { PMErrorSummaryError(label: $0.label, fieldId: $0.fieldId) },
        patientOptions: desk.patientsByName().map {
          PMComboboxOption(value: $0.id, label: $0.name, description: Format.phone($0.phone))
        },
        patientId: draft.patientId,
        patientError: at(WaitField.patient),
        clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        clinicId: draft.clinicId,
        serviceOptions: ServiceGroup.allCases.compactMap { group in
          let services = desk.services.filter { $0.group == group }
          guard !services.isEmpty else { return nil }
          return .group(
            PMSelectOptionGroup(
              label: Words.group(group),
              options: services.map { PMSelectOption(value: $0.id, label: $0.name) }))
        },
        serviceId: draft.serviceId,
        serviceError: at(WaitField.service),
        hasPeople: !people.isEmpty,
        staffOptions: people.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        staffId: people.contains { $0.id == draft.staffId } ? draft.staffId : nil,
        partOptions: DayPart.allCases.map {
          PMCheckboxGroupOption(value: $0.rawValue, label: Words.dayPart($0))
        },
        parts: draft.parts.map(\.rawValue),
        note: draft.note),
      actions: AddWaitActions(
        onRetry: { desk.retry() },
        onSubmit: {
          if desk.addToWaitlist(draft).isEmpty {
            desk.router.dismiss()
          } else {
            tried = true
          }
        },
        onCancel: { desk.router.dismiss() },
        onPatientChange: { id in change { $0.patientId = id } },
        onClinicChange: { id in
          guard let id else { return }
          change { $0.clinicId = id }
        },
        onServiceChange: { id in change { $0.serviceId = id } },
        onStaffChange: { id in change { $0.staffId = id } },
        onPartsChange: { values in change { $0.parts = values.compactMap(DayPart.init(rawValue:)) } },
        onNoteChange: { note in change { $0.note = note } }))
    .task { await desk.load("addWait") }
  }

  private func change(_ edit: (inout WaitDraft) -> Void) {
    var next = draft ?? desk.newWaitDraft()
    edit(&next)
    draft = next
  }
}
