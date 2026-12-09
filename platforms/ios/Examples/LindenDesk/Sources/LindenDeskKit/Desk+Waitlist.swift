// The waiting list (`apps/scheduler/src/screens/WaitingListPage.tsx`,
// `shell/WaitDialog.tsx`): who is waiting at a clinic, the free times that fit
// what each asked for, booking one of them, which takes them off the list, and
// adding someone, which refuses a second entry for the same service at the
// same clinic. Every change can be undone from its notice.

import Foundation

/// The ids of the waiting-list form's fields.
enum WaitField {
  static let patient = "wait-patient"
  static let service = "wait-service"
}

/// The waiting-list form as it is being written.
struct WaitDraft: Hashable, Sendable {
  var patientId: String?
  var clinicId: String
  var serviceId: String?
  /// `nil` is anyone who offers the service.
  var staffId: String?
  var parts: [DayPart] = []
  var note = ""
}

extension Desk {
  /// The entries at a clinic, or at every clinic, the longest waiting first.
  func waiting(at clinicId: String?) -> [WaitlistEntry] {
    waitlist.enumerated()
      .filter { clinicId == nil || $0.element.clinicId == clinicId }
      .sorted { ($0.element.added, $0.offset) < ($1.element.added, $1.offset) }
      .map(\.element)
  }

  /// Whole days an entry has waited.
  func waited(_ entry: WaitlistEntry) -> Int {
    max(0, Days.between(entry.added, today))
  }

  /// The first free times that fit an entry: its clinic, its service, the
  /// practitioner it asked for and the parts of the day it can come.
  func times(for entry: WaitlistEntry, limit: Int = 5) -> [Slot] {
    guard let service = service(entry.serviceId) else { return [] }
    return Schedule.freeSlots(
      diary, clinicId: entry.clinicId, service: service, staffId: entry.staffId, from: today,
      patientId: entry.patientId, parts: entry.parts, limit: limit, now: now)
  }

  /// Books one of an entry's times, which takes the entry off the list.
  /// `nil` when the time is no longer free.
  func book(entry: WaitlistEntry, at slot: Slot) -> Appointment? {
    guard let service = service(entry.serviceId),
      let visit = newVisit(
        patientId: entry.patientId, serviceId: service.id, clinicId: slot.clinicId,
        staffId: slot.staffId, day: slot.day, start: slot.start, minutes: slot.minutes,
        note: entry.note, reminder: patient(entry.patientId)?.consents.contains(.reminders) ?? false)
    else { return nil }
    let when = Words.waiting.slot(format.day(slot.day, today: today), format.time(slot.start))
    book(visit, answering: entry.id, label: Words.waiting.booked(patientName(entry.patientId), when))
    return visit
  }

  /// Takes someone off the list without booking them.
  func takeOff(entry id: String) {
    guard let entry = entry(id) else { return }
    run(Words.waiting.removed(patientName(entry.patientId))) { remove(entry: id) }
  }

  /// A new entry at the clinic Today shows.
  func newWaitDraft(patientId: String? = nil) -> WaitDraft {
    WaitDraft(patientId: patientId, clinicId: clinicId)
  }

  /// What the waiting-list form refuses: nobody chosen, no service chosen, or
  /// a second entry for the same service at the same clinic.
  func refusals(_ draft: WaitDraft) -> [FieldError] {
    var found: [FieldError] = []
    if patient(draft.patientId) == nil {
      found.append(FieldError(fieldId: WaitField.patient, label: Words.waitDialog.patientRequired))
    }
    if service(draft.serviceId) == nil {
      found.append(FieldError(fieldId: WaitField.service, label: Words.waitDialog.serviceRequired))
    } else if waitlist.contains(where: {
      $0.patientId == draft.patientId && $0.serviceId == draft.serviceId
        && $0.clinicId == draft.clinicId
    }) {
      found.append(FieldError(fieldId: WaitField.service, label: Words.waitDialog.duplicate))
    }
    return found
  }

  /// Puts someone on the waiting list. Returns what it refused, empty when it added them.
  @discardableResult
  func addToWaitlist(_ draft: WaitDraft) -> [FieldError] {
    let found = refusals(draft)
    guard found.isEmpty, let patient = patient(draft.patientId),
      let service = service(draft.serviceId)
    else { return found }
    // A practitioner who does not offer the service at the clinic is anyone.
    let offers = Schedule.offering(diary, service, at: draft.clinicId).contains {
      $0.id == draft.staffId
    }
    let entry = WaitlistEntry(
      id: freshId("w"), patientId: patient.id, clinicId: draft.clinicId, serviceId: service.id,
      staffId: offers ? draft.staffId : nil, parts: DayPart.allCases.filter { draft.parts.contains($0) },
      note: draft.note.trimmingCharacters(in: .whitespacesAndNewlines), added: today)
    run(Words.waitDialog.said(patient.name)) { put(entry: entry) }
    return []
  }
}
