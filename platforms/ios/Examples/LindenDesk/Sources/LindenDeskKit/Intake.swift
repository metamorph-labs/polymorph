// The patient form's rules (`apps/scheduler/src/logic/intake.ts`). An error is
// a field and a problem, and the words for it are `Words.intake.error`, so the
// summary at the top and the message at the field are the same sentence.

import Foundation
import PolymorphUI

enum IntakeField: String, CaseIterable, Sendable {
  case first, last, dob, sex, phone, email, address, postcode
  case emergencyName, emergencyRelation, emergencyPhone
  case hasAllergies, allergies, smoking
  case clinicId, privacy, treatment

  /// The id of the field's FormField, which the summary's link names.
  var fieldId: String { "intake-\(rawValue)" }

  var section: IntakeSection {
    switch self {
    case .first, .last, .dob, .sex: .who
    case .phone, .email, .address, .postcode: .contact
    case .emergencyName, .emergencyRelation, .emergencyPhone: .emergency
    case .hasAllergies, .allergies, .smoking: .medical
    case .clinicId, .privacy, .treatment: .consents
    }
  }
}

enum IntakeProblem: String, Sendable {
  case required, future, tooOld, phone, email, postcode, samePhone, duplicate
}

struct IntakeError: Hashable, Sendable {
  var field: IntakeField
  var problem: IntakeProblem
}

/// The form's five sections, in the order it draws them.
enum IntakeSection: String, CaseIterable, Sendable {
  case who, contact, emergency, medical, consents
}

enum Intake {
  /// The consents a patient must give to be registered.
  static let required: [Consent] = [.privacy, .treatment]
  /// The consents a patient may give besides.
  static let optional: [Consent] = Consent.allCases.filter { !required.contains($0) }

  private static let phone = #/\+\d{9,15}/#
  private static let email = #/[^\s@]+@[^\s@]+\.[^\s@]{2,}/#
  private static let postcode = #/[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}/#

  private static func blank(_ text: String) -> Bool {
    text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  private static func trimmed(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  /// Every error in the draft, in the order of the form, which is the summary's order.
  static func errors(_ draft: PatientDraft, patients: [Patient], today: String) -> [IntakeError] {
    var errors: [IntakeError] = []
    func add(_ field: IntakeField, _ problem: IntakeProblem = .required) {
      errors.append(IntakeError(field: field, problem: problem))
    }

    if blank(draft.first) { add(.first) }
    if blank(draft.last) { add(.last) }
    if let dob = draft.dob {
      if dob > today {
        add(.dob, .future)
      } else if Days.age(born: dob, on: today) > 120 {
        add(.dob, .tooOld)
      } else if !blank(draft.first), !blank(draft.last) {
        let first = trimmed(draft.first).lowercased()
        let last = trimmed(draft.last).lowercased()
        let same = patients.contains {
          $0.id != draft.id && $0.dob == dob && $0.first.lowercased() == first
            && $0.last.lowercased() == last
        }
        if same { add(.first, .duplicate) }
      }
    } else {
      add(.dob)
    }
    if draft.sex == nil { add(.sex) }

    if blank(draft.phone) {
      add(.phone)
    } else if draft.phone.wholeMatch(of: phone) == nil {
      add(.phone, .phone)
    }
    if !blank(draft.email), trimmed(draft.email).wholeMatch(of: email) == nil {
      add(.email, .email)
    }
    if blank(draft.address) { add(.address) }
    if blank(draft.postcode) {
      add(.postcode)
    } else if trimmed(draft.postcode).wholeMatch(of: postcode) == nil {
      add(.postcode, .postcode)
    }

    if blank(draft.emergencyName) { add(.emergencyName) }
    if blank(draft.emergencyRelation) { add(.emergencyRelation) }
    if blank(draft.emergencyPhone) {
      add(.emergencyPhone)
    } else if draft.emergencyPhone.wholeMatch(of: phone) == nil {
      add(.emergencyPhone, .phone)
    } else if draft.emergencyPhone == draft.phone {
      add(.emergencyPhone, .samePhone)
    }

    if draft.hasAllergies == nil { add(.hasAllergies) }
    if draft.hasAllergies == "yes", blank(draft.allergies) { add(.allergies) }
    if draft.smoking == nil { add(.smoking) }

    if draft.clinicId == nil { add(.clinicId) }
    if !draft.consents.contains(.privacy) { add(.privacy) }
    if !draft.consents.contains(.treatment) { add(.treatment) }
    return errors
  }

  /// The sections with nothing left to fix.
  static func sectionsDone(_ errors: [IntakeError]) -> [IntakeSection] {
    let open = Set(errors.map(\.field.section))
    return IntakeSection.allCases.filter { !open.contains($0) }
  }

  /// The form for a new patient: their home clinic is the one the desk shows.
  static func blankDraft(clinicId: String?) -> PatientDraft {
    var draft = PatientDraft()
    draft.clinicId = clinicId
    return draft
  }

  /// The form filled in from a record, to edit it.
  static func draft(of patient: Patient) -> PatientDraft {
    PatientDraft(
      id: patient.id, first: patient.first, last: patient.last, preferred: patient.preferred,
      dob: patient.dob, sex: patient.sex, phone: patient.phone, email: patient.email,
      address: patient.address, postcode: patient.postcode, emergencyName: patient.emergencyName,
      emergencyRelation: patient.emergencyRelation, emergencyPhone: patient.emergencyPhone,
      conditions: patient.conditions, hasAllergies: patient.allergies.isEmpty ? "no" : "yes",
      allergies: patient.allergies, medications: patient.medications, smoking: patient.smoking,
      consents: patient.consents, clinicId: patient.clinicId)
  }

  /// The patient a valid draft describes. `before` is the record being
  /// edited, whose registration day and notes are kept.
  static func patient(_ draft: PatientDraft, id: String, today: String, before: Patient?) -> Patient
  {
    Patient(
      id: id, first: trimmed(draft.first), last: trimmed(draft.last),
      preferred: trimmed(draft.preferred), dob: draft.dob ?? today, sex: draft.sex ?? .unsaid,
      phone: draft.phone, email: trimmed(draft.email), address: trimmed(draft.address),
      postcode: trimmed(draft.postcode).uppercased(), emergencyName: trimmed(draft.emergencyName),
      emergencyRelation: trimmed(draft.emergencyRelation), emergencyPhone: draft.emergencyPhone,
      conditions: draft.conditions,
      allergies: draft.hasAllergies == "yes" ? trimmed(draft.allergies) : "",
      medications: draft.medications, smoking: draft.smoking ?? .never,
      consents: Consent.allCases.filter { draft.consents.contains($0) },
      clinicId: draft.clinicId ?? "", registered: before?.registered ?? today,
      notes: before?.notes ?? [], flaky: before?.flaky)
  }

  /// The next patient id: one past the highest number in use.
  static func nextId(_ patients: [Patient]) -> String {
    let highest = patients.compactMap { Int($0.id.dropFirst(2)) }.max() ?? 0
    return "p-\(String(format: "%04d", highest + 1))"
  }

  /// A day as the date fields hold it.
  static func calendarDate(_ day: String) -> PMCalendarDate {
    let parts = day.split(separator: "-").map { Double($0) ?? 1 }
    return PMCalendarDate(
      year: parts.first ?? 1, month: parts.dropFirst().first ?? 1,
      day: parts.dropFirst(2).first ?? 1)
  }

  /// A date field's value as a day.
  static func day(_ date: PMCalendarDate?) -> String? {
    guard let date else { return nil }
    return String(format: "%04d-%02d-%02d", Int(date.year), Int(date.month), Int(date.day))
  }
}
