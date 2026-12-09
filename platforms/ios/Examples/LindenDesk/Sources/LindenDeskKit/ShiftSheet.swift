// The shift sheet: a shift or a day of leave on the rota, added or changed as a draft
// (`apps/scheduler/src/screens/RotaPage.tsx`: `ShiftDialog`). Written by hand, because which
// fields it draws follows what is chosen: leave has no clinic and no hours. A refusal is said at
// the field and at the top; a shift that takes a person's visits away says so before it is saved.

import PolymorphUI
import SwiftUI

struct ShiftSheet: View {
  @Environment(Desk.self) private var desk
  /// The shift changed, or `nil` for a new one.
  let shiftId: String?
  /// The day a new shift starts on.
  let day: String
  /// The person a new shift is for, or `nil` to choose them in the sheet.
  let staffId: String?
  /// The clinic a new shift is at, or `nil` for the desk's own.
  let clinicId: String?
  /// The form as the person has it; `nil` until they change it.
  @State private var edited: ShiftForm?
  @State private var tried = false
  /// The id a new shift takes, made once for the sheet.
  @State private var freshId = "s-\(UUID().uuidString.prefix(8).lowercased())"

  private var existing: Shift? { shiftId.flatMap { id in desk.shifts.first { $0.id == id } } }

  private var form: ShiftForm {
    if let edited { return edited }
    if let existing { return ShiftForm(existing) }
    return ShiftForm(
      id: freshId, day: day, staffId: staffId, clinicId: clinicId ?? desk.clinicId,
      staff: desk.staff, clinics: desk.clinics)
  }

  var body: some View {
    let words = Words.rota.dialog.self
    if shiftId != nil && existing == nil {
      PMFormPage(
        loadStatus: .failed(message: words.missing), title: words.addTitleNobody,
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

  private func sheet(_ form: ShiftForm) -> some View {
    let words = Words.rota.dialog.self
    let person = desk.person(form.staffId)
    let errors = desk.shiftErrors(form)
    let shown = tried ? errors : ShiftErrors()
    let uncovered = desk.uncoveredVisits(form)
    let title =
      existing == nil
      ? person.map { words.addTitle($0.name) } ?? words.addTitleNobody
      : words.editTitle(person?.name ?? Words.common.unknownPerson)
    return PMFormPage(
      loadStatus: .ready,
      title: title,
      actions: {
        PMButton(
          label: words.cancel, appearance: .ghostNeutral, onClick: { desk.router.dismiss() })
        PMButton(label: words.save, type: .submit)
      },
      leadingAction: {
        if let existing {
          PMButton(
            label: words.remove, appearance: .outlineDanger, size: .sm, icon: .delete,
            onClick: {
              desk.removeShift(existing.id)
              desk.router.dismiss()
            })
        }
      },
      onSubmit: { save() }
    ) {
      if !shown.isEmpty {
        PMErrorSummary(
          title: words.errorsTitle,
          errors: [
            shown.person.map { PMErrorSummaryError(label: $0, fieldId: "shift-person") },
            shown.day.map { PMErrorSummaryError(label: $0, fieldId: "shift-day") },
            shown.time.map { PMErrorSummaryError(label: $0, fieldId: "shift-start") },
          ].compactMap { $0 })
      }
      PMCard {
        PMStack(gap: .s5) {
          PMFormField(label: words.kind) {
            PMRadioGroup(
              options: [
                PMRadioOption(value: ShiftKind.shift.rawValue, label: words.shift),
                PMRadioOption(value: ShiftKind.leave.rawValue, label: words.leave),
              ],
              value: form.kind.rawValue,
              onChange: { value in change { $0.kind = ShiftKind(rawValue: value) ?? .shift } },
              orientation: .horizontal)
          }
          if existing == nil {
            PMFormField(label: words.person, error: shown.person, required: true, id: "shift-person") {
              PMSelect(
                options: desk.staff.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
                placeholder: words.person, invalid: shown.person != nil, value: form.staffId,
                onChange: { id in change { $0.choose(person: desk.person(id)) } })
            }
          }
          PMFormField(label: words.day, error: shown.day, required: true, id: "shift-day") {
            PMDatePicker(
              value: form.day.map { CalendarRows.date($0) },
              onChange: { date in change { $0.day = date.map(CalendarRows.day) } },
              locale: desk.prefs.region.rawValue,
              firstDayOfWeek: PMFirstDayOfWeek(rawValue: desk.format.firstDay),
              invalid: shown.day != nil)
          }
          if form.kind == .shift {
            PMFormField(label: words.clinic) {
              PMSelect(
                options: desk.clinics.filter { person?.clinicIds.contains($0.id) ?? true }.map {
                  .option(PMSelectOption(value: $0.id, label: $0.name))
                },
                value: form.clinicId,
                onChange: { id in if let id { change { $0.clinicId = id } } })
            }
            PMGrid(columns: .columns2, gap: .s5) {
              PMFormField(label: words.start, error: shown.time, required: true, id: "shift-start") {
                time(form.start, invalid: shown.time != nil) { minute in change { $0.start = minute } }
              }
              PMFormField(label: words.end, required: true) {
                time(form.end, invalid: shown.time != nil) { minute in change { $0.end = minute } }
              }
            }
          }
        }
      }
      if uncovered > 0 {
        PMAlert(words.uncovered(uncovered), tone: .warning)
      }
    }
  }

  private func time(_ minute: Int?, invalid: Bool, _ set: @escaping @MainActor (Int?) -> Void)
    -> some View
  {
    PMTimeInput(
      value: minute.map { PMTime(hour: Double($0 / 60), minute: Double($0 % 60), second: 0, millisecond: 0) },
      onChange: { time in set(time.map { Int($0.hour) * 60 + Int($0.minute) }) },
      hourCycle: PMTimeInputHourCycle(rawValue: desk.format.hourCycle),
      locale: desk.prefs.region.rawValue,
      invalid: invalid)
  }

  private func change(_ edit: (inout ShiftForm) -> Void) {
    var next = form
    edit(&next)
    edited = next
  }

  /// Saves the form as it stands when the person submits, after the field being edited commits.
  private func save() {
    guard desk.shiftErrors(form).isEmpty, let shift = form.shift else {
      tried = true
      return
    }
    desk.saveShift(shift)
    desk.router.dismiss()
  }
}
