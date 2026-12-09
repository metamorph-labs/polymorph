// What the desk does to a patient's record: register or change it from the
// form, delete it with its visits and waiting-list entries, and add or delete
// a note. Every change but adding a note can be undone from its notice.

import Foundation

/// What a submit of the patient form came to.
enum IntakeOutcome: Equatable, Sendable {
  /// Nothing was saved, for these reasons.
  case refused([IntakeError])
  /// The record was saved. `resumesBooking` is true when a booking that
  /// stopped to register its patient now has them.
  case saved(id: String, isNew: Bool, resumesBooking: Bool)
}

extension Desk {
  /// The form as it is written: the draft kept for this record, else a new
  /// one, blank for a new patient and filled in from the record to edit it.
  func intakeDraft(for patientId: String?) -> PatientDraft {
    if let held = heldDraft(for: patientId) { return held }
    if let before = patient(patientId) { return Intake.draft(of: before) }
    return Intake.blankDraft(clinicId: clinicId)
  }

  /// The draft kept for this record, or for a new patient when `nil`.
  func heldDraft(for patientId: String?) -> PatientDraft? {
    guard let draft = patientDraft, draft.id == patientId else { return nil }
    return draft
  }

  /// Saves the form when it holds no error: a new patient with the next
  /// number, or the record it edits. The draft goes once it is saved.
  func submit(intake draft: PatientDraft) -> IntakeOutcome {
    let errors = Intake.errors(draft, patients: patients, today: today)
    guard errors.isEmpty else { return .refused(errors) }
    let before = patient(draft.id)
    let id = before?.id ?? Intake.nextId(patients)
    let saved = Intake.patient(draft, id: id, today: today, before: before)
    run(before == nil ? Words.intake.said(saved.name) : Words.intake.saved(saved.name)) {
      put(patient: saved)
    }
    patientDraft = nil
    // A booking that stopped to register its patient picks the new patient up.
    if before == nil, BookingHandoff.registering, var booking = bookingDraft,
      booking.patientId == nil
    {
      BookingHandoff.registering = false
      booking.patientId = id
      booking.step = BookingStep.service.rawValue
      bookingDraft = booking
      return .saved(id: id, isNew: true, resumesBooking: true)
    }
    return .saved(id: id, isNew: before == nil, resumesBooking: false)
  }

  /// Deletes a patient with their visits and their waiting-list entries.
  func deletePatient(_ id: String) {
    guard let record = patient(id) else { return }
    run(Words.patient.deleted(record.name)) {
      remove(patient: id)
      remove(visitsOf: id)
      remove(entriesOf: id)
    }
    if patientDraft?.id == id { patientDraft = nil }
  }

  /// Adds a note by the person signed in, newest first. Returns whether it
  /// could: a note with no words is refused.
  @discardableResult
  func addNote(_ text: String, to patientId: String) -> Bool {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty, patient(patientId) != nil else { return false }
    let note = PatientNote(
      id: freshId("n"), at: Days.iso(clock()), authorId: accountId ?? "", text: words)
    update { edit(patient: patientId) { $0.notes.insert(note, at: 0) } }
    announce(Words.patient.noteSaved)
    return true
  }

  func deleteNote(_ noteId: String, of patientId: String) {
    run(Words.patient.noteDeleted) {
      edit(patient: patientId) { $0.notes.removeAll { $0.id == noteId } }
    }
  }

  /// Whether the person signed in may delete a note: the desk deletes any,
  /// a practitioner their own.
  func mayDelete(_ note: PatientNote) -> Bool {
    can.desk || note.authorId == accountId
  }
}
