// The service sheet: a service added or changed by the manager, or removed when no booked visit
// uses it (`apps/scheduler/src/screens/ClinicsPage.tsx`: the service Dialog). Written by hand,
// because its Remove waits on a confirmation and on the visits that still use the service.

import PolymorphUI
import SwiftUI

struct ServiceSheet: View {
  @Environment(Desk.self) private var desk
  /// The service changed, or `nil` for a new one.
  let serviceId: String?
  /// The form as the person has it; `nil` until they change it.
  @State private var edited: ServiceForm?
  @State private var tried = false
  @State private var removing = false

  private var existing: Service? { desk.service(serviceId) }
  private var form: ServiceForm { edited ?? ServiceForm(existing) }

  var body: some View {
    let words = Words.clinics.serviceDialog.self
    if serviceId != nil && existing == nil {
      PMFormPage(
        loadStatus: .failed(message: words.missing), title: words.addTitle,
        actions: {
          PMButton(label: Words.common.close, onClick: { desk.router.dismiss() })
        }
      ) {
        EmptyView()
      }
    } else {
      sheet(form)
    }
  }

  private func sheet(_ form: ServiceForm) -> some View {
    let words = Words.clinics.serviceDialog.self
    let errors = tried ? desk.serviceErrors(form) : ServiceErrors()
    let inUse = existing.map { desk.bookedFor(serviceId: $0.id) } ?? 0
    return PMFormPage(
      loadStatus: .ready,
      title: existing.map { words.editTitle($0.name) } ?? words.addTitle,
      actions: {
        PMButton(
          label: words.cancel, appearance: .ghostNeutral, onClick: { desk.router.dismiss() })
        PMButton(label: words.save, type: .submit)
      },
      leadingAction: {
        if existing != nil {
          PMButton(
            label: words.remove, appearance: .outlineDanger, size: .sm, icon: .delete,
            disabled: inUse > 0, onClick: { removing = true })
        }
      },
      onSubmit: { save() }
    ) {
      if !errors.isEmpty {
        PMErrorSummary(
          title: words.errorsTitle,
          errors: [
            errors.name.map { PMErrorSummaryError(label: $0, fieldId: "service-name") },
            errors.minutes.map { PMErrorSummaryError(label: $0, fieldId: "service-minutes") },
            errors.price.map { PMErrorSummaryError(label: $0, fieldId: "service-price") },
          ].compactMap { $0 })
      }
      if inUse > 0 {
        PMAlert(words.inUse(inUse), tone: .info)
      }
      PMCard {
        PMStack(gap: .s5) {
          PMFormField(label: words.name, error: errors.name, required: true, id: "service-name") {
            PMInput(
              invalid: errors.name != nil, value: form.name,
              onChange: { name in change { $0.name = name } }, autoComplete: "off")
          }
          PMFormField(label: words.group) {
            PMSelect(
              options: ServiceGroup.allCases.map {
                .option(PMSelectOption(value: $0.rawValue, label: Words.group($0)))
              },
              value: form.group.rawValue,
              onChange: { value in
                if let group = value.flatMap(ServiceGroup.init(rawValue:)) { change { $0.group = group } }
              })
          }
          PMFormField(
            label: words.minutes, description: words.minutesHelp, error: errors.minutes,
            required: true, id: "service-minutes"
          ) {
            PMDurationInput(
              value: form.minutes.map { Double($0 * 60) },
              onChange: { seconds in change { $0.minutes = seconds.map { Int(($0 / 60).rounded()) } } },
              units: [.hours, .minutes], min: 300, max: 10800, locale: desk.prefs.region.rawValue,
              invalid: errors.minutes != nil)
          }
          PMFormField(
            label: words.price, description: words.priceHelp, error: errors.price, required: true,
            id: "service-price"
          ) {
            PMNumberInput(
              value: form.price, onChange: { price in change { $0.price = price } }, min: 0,
              max: 2000, step: 5, prefix: words.pricePrefix, invalid: errors.price != nil)
          }
        }
      }
      if let existing {
        PMConfirmDialog(
          title: words.removeTitle(existing.name), confirmLabel: words.removeConfirm,
          onConfirm: {
            if desk.removeService(existing.id) { desk.router.dismiss() }
          },
          description: words.removeBody, tone: .danger, cancelLabel: words.removeCancel,
          open: removing, onOpenChange: { removing = $0 })
      }
    }
  }

  private func change(_ edit: (inout ServiceForm) -> Void) {
    var next = form
    edit(&next)
    edited = next
  }

  /// Saves the form as it stands when the person submits, after the field being edited commits.
  private func save() {
    if desk.saveService(form) {
      desk.router.dismiss()
    } else {
      tried = true
    }
  }
}
