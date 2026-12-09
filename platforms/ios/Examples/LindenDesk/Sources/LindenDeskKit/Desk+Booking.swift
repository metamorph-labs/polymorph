// Booking a visit (`apps/scheduler/src/screens/BookPage.tsx`): the flow's steps
// over the kept draft, what each step refuses, the free times it finds, and the
// visit it books. The flow reads the desk and changes nothing; the sheet writes
// the draft, and the last step books through `Desk.book`, which takes the
// waiting-list entry it answers off the list.

import Foundation

/// The booking flow's steps, in order. The practitioner is chosen on the
/// service's step, so the phone's flow has four steps where the web's has five.
enum BookingStep: Int, CaseIterable, Hashable, Sendable {
  case patient, service, time, confirm
}

/// A refusal at a field: its words, and the id of the FormField an ErrorSummary links to.
struct FieldError: Hashable, Sendable {
  var fieldId: String
  var label: String
}

/// The ids of the booking flow's fields.
enum BookField {
  static let patient = "book-patient"
  static let service = "book-service"
  static let staff = "book-staff"
  static let slot = "book-slot"
  static let ownDay = "book-own-day"
  static let ownStart = "book-own-start"
  static let ownLength = "book-own-length"
}

/// A time typed by hand: the practitioner who can take it, or the first one
/// asked when nobody can, and the words of the refusal then.
struct OwnTime: Hashable, Sendable {
  var slot: Slot
  var refusal: String?
}

/// What the booking sheet learns from the screen that opened it, which the draft does not hold.
@MainActor
enum BookingHandoff {
  /// The draft was just started from a preset, so the sheet does not say it carries on a booking.
  static var preset = false
  /// The sheet asked for a patient to be registered, and the booking waits for them.
  static var registering = false
  /// Whether the sheet has opened since the app launched, and the draft as it last left it.
  static var opened = false
  static var left: BookingDraft?

  /// Whether the sheet opens on a booking someone left part-way: a draft past
  /// its first step that no screen has just preset, and, once the sheet has
  /// been open this session, the draft as the sheet left it.
  static func resumes(_ draft: BookingDraft?) -> Bool {
    guard let draft, draft.step > 0, !preset else { return false }
    return !opened || draft == left
  }
}

/// The booking flow over one draft: what it has chosen, the times it finds,
/// and what each step refuses.
@MainActor
struct BookingFlow {
  let desk: Desk
  let draft: BookingDraft
  /// The first free times from the day asked, found once the flow reaches the time step.
  let found: [Slot]

  init(desk: Desk, draft: BookingDraft? = nil) {
    self.desk = desk
    let draft = draft ?? desk.bookingDraft ?? desk.newBookingDraft()
    self.draft = draft
    let clinicId = desk.clinic(draft.clinicId)?.id ?? desk.clinicId
    if draft.step >= BookingStep.time.rawValue, let service = desk.service(draft.serviceId) {
      let staffId = draft.staffId == "any" ? nil : draft.staffId
      found = Schedule.freeSlots(
        desk.diary, clinicId: clinicId, service: service, staffId: staffId,
        from: draft.day ?? desk.today, patientId: draft.patientId, limit: 8, now: desk.now)
    } else {
      found = []
    }
  }

  var patient: Patient? { desk.patient(draft.patientId) }
  var clinic: Clinic? { desk.clinic(draft.clinicId) ?? desk.clinic(desk.clinicId) }
  var clinicId: String { clinic?.id ?? desk.clinicId }
  var service: Service? { desk.service(draft.serviceId) }

  /// The practitioners who offer the service at the clinic.
  var people: [Staff] {
    service.map { Schedule.offering(desk.diary, $0, at: clinicId) } ?? []
  }

  /// The practitioner asked for; `nil` is anyone available.
  var staffId: String? {
    draft.staffId == "any" ? nil : draft.staffId
  }

  /// The day the search for free times starts.
  var from: String { draft.day ?? desk.today }

  /// How long the visit lasts: the length typed, else the service's.
  var minutes: Int { draft.ownMinutes ?? service?.minutes ?? 15 }

  /// The found time chosen, while it is still free.
  var chosen: Slot? { found.first { $0.key == draft.slot } }

  /// The time typed by hand, tried with the practitioner asked for, or with
  /// each who offers the service when anyone will do.
  var own: OwnTime? {
    guard draft.own, let day = draft.day, let start = draft.ownStart else { return nil }
    let candidates = staffId.map { [$0] } ?? people.map(\.id)
    var first: OwnTime?
    for candidate in candidates {
      let ask = SlotAsk(
        clinicId: clinicId, staffId: candidate, day: day, start: start, minutes: minutes,
        patientId: draft.patientId)
      let slot = Slot(day: day, start: start, minutes: minutes, staffId: candidate, clinicId: clinicId)
      guard let problem = Schedule.check(desk.diary, ask, now: desk.now) else {
        return OwnTime(slot: slot, refusal: nil)
      }
      if first == nil {
        first = OwnTime(
          slot: slot, refusal: desk.refusal(problem, clinicId: clinicId, staffId: candidate, day: day))
      }
    }
    return first
  }

  /// The time the visit is booked for: the typed one when it is free, else the found one chosen.
  var picked: Slot? {
    guard draft.own else { return chosen }
    guard let own, own.refusal == nil else { return nil }
    return own.slot
  }

  /// What a step refuses, in the order its fields are drawn.
  func errors(_ step: BookingStep) -> [FieldError] {
    typealias words = Words.book
    switch step {
    case .patient:
      return patient == nil ? [FieldError(fieldId: BookField.patient, label: words.patient.required)] : []
    case .service:
      guard let service else {
        return [FieldError(fieldId: BookField.service, label: words.service.required)]
      }
      let people = people
      if people.isEmpty {
        return [
          FieldError(
            fieldId: BookField.service,
            label: words.service.nobody(clinic?.name ?? Words.common.clinic, service.name))
        ]
      }
      if let staffId, !people.contains(where: { $0.id == staffId }) {
        return [FieldError(fieldId: BookField.staff, label: words.staff.required)]
      }
      return []
    case .time:
      guard draft.own else {
        return chosen == nil ? [FieldError(fieldId: BookField.slot, label: words.time.required)] : []
      }
      var errors: [FieldError] = []
      if draft.day == nil {
        errors.append(FieldError(fieldId: BookField.ownDay, label: words.time.ownDayRequired))
      }
      if draft.ownStart == nil {
        errors.append(FieldError(fieldId: BookField.ownStart, label: words.time.ownStartRequired))
      }
      if minutes <= 0 {
        errors.append(FieldError(fieldId: BookField.ownLength, label: words.time.ownLengthRequired))
      }
      if let refusal = own?.refusal {
        errors.append(FieldError(fieldId: BookField.ownStart, label: refusal))
      }
      return errors
    case .confirm:
      return []
    }
  }

  /// The step the draft is at.
  var asked: BookingStep {
    BookingStep(rawValue: min(max(draft.step, 0), BookingStep.confirm.rawValue)) ?? .patient
  }

  /// The step shown: the draft's, or the first one before it that no longer
  /// holds, such as a time taken since it was chosen.
  var shown: BookingStep {
    let asked = asked
    return BookingStep.allCases.first { $0.rawValue < asked.rawValue && !errors($0).isEmpty }
      ?? asked
  }

  /// Whether the flow was sent back from the step it had reached.
  var interrupted: Bool { shown != asked }

  // MARK: What the steps show

  /// The chosen patient at a glance: born, phone, clinic, allergies and the next visit.
  var patientLines: [(term: String, detail: String)] {
    guard let patient else { return [] }
    let words = Words.book.patient.self
    let format = desk.format
    let next = desk.appointments.filter {
      $0.patientId == patient.id && $0.holdsTime && $0.day >= desk.today
    }.sorted(by: Schedule.byTime).first
    return [
      (
        words.born,
        words.bornDetail(
          format.date(patient.dob), Words.common.years(Days.age(born: patient.dob, on: desk.today)))
      ),
      (words.phone, Format.phone(patient.phone)),
      (words.clinic, desk.clinic(patient.clinicId)?.name ?? Words.common.clinic),
      (words.allergies, patient.allergies.isEmpty ? words.noAllergies : patient.allergies),
      (
        words.next,
        next.map {
          words.nextDetail(
            desk.serviceName($0.serviceId), format.day($0.day, today: desk.today),
            format.time($0.start))
        } ?? words.noNext
      ),
    ]
  }

  /// Anyone available, then each practitioner who offers the service there,
  /// with their next free time.
  var staffChoices: [(value: String, label: String)] {
    let words = Words.book.staff.self
    guard let service else { return [] }
    let format = desk.format
    var choices: [(value: String, label: String)] = [
      (value: "any", label: "\(words.any) · \(words.anyHelp)")
    ]
    for person in people {
      let next = Schedule.freeSlots(
        desk.diary, clinicId: clinicId, service: service, staffId: person.id, from: desk.today,
        patientId: draft.patientId, limit: 1, now: desk.now
      ).first
      let free =
        next.map { words.nextFree(format.day($0.day, today: desk.today), format.time($0.start)) }
        ?? words.noFree
      choices.append((value: person.id, label: words.option("\(person.name), \(person.title)", free)))
    }
    return choices
  }

  /// The clinic's hours on the day typed, or that it is closed then.
  var hoursLine: String {
    guard let clinic, let day = draft.day else { return "" }
    guard let hours = Schedule.hours(clinic, on: day) else {
      return Words.book.time.ownClosed(clinic.name)
    }
    return Words.book.time.ownHours(clinic.name, desk.format.span(hours.open, hours.close - hours.open))
  }

  /// The visit as it will be booked.
  var summaryLines: [(term: String, detail: String)] {
    guard let patient, let service, let picked else { return [] }
    let words = Words.book.confirm.self
    let format = desk.format
    let room = Schedule.room(
      desk.diary,
      SlotAsk(
        clinicId: clinicId, staffId: picked.staffId, day: picked.day, start: picked.start,
        minutes: picked.minutes, patientId: patient.id))
    return [
      (words.patient, patient.name),
      (words.service, words.serviceDetail(service.name, Format.duration(picked.minutes))),
      (words.with, desk.personName(picked.staffId)),
      (words.when, words.whenDetail(format.longDay(picked.day), format.span(picked.start, picked.minutes))),
      (
        words.`where`,
        words.whereDetail(clinic?.name ?? Words.common.clinic, desk.roomName(clinicId, room))
      ),
      (words.price, format.money(service.price)),
    ]
  }

  /// Whether the patient agreed to reminders, without which none is sent.
  var remindable: Bool { patient?.consents.contains(.reminders) ?? false }

  // MARK: Booking

  /// Books the visit the draft describes and clears the draft. `nil` when the
  /// time was taken since it was chosen, which the diary is checked for once more.
  func book() -> Appointment? {
    guard let patient, let service, let picked,
      let visit = desk.newVisit(
        patientId: patient.id, serviceId: service.id, clinicId: clinicId, staffId: picked.staffId,
        day: picked.day, start: picked.start, minutes: picked.minutes,
        note: draft.note.trimmingCharacters(in: .whitespacesAndNewlines),
        reminder: draft.reminder && remindable)
    else { return nil }
    let format = desk.format
    desk.book(
      visit, answering: draft.waitlistId,
      label: Words.book.said(
        patient.name, format.day(picked.day, today: desk.today), format.time(picked.start)))
    desk.bookingDraft = nil
    return visit
  }
}

extension Desk {
  /// Every patient by surname, then first name, as a field that finds one by name lists them.
  func patientsByName() -> [Patient] {
    patients.sorted { ($0.last, $0.first, $0.id) < ($1.last, $1.first, $1.id) }
  }

  /// A booking from its first step, at the clinic Today shows.
  func newBookingDraft() -> BookingDraft {
    var draft = BookingDraft()
    draft.clinicId = clinicId
    return draft
  }

  /// Opens the booking sheet. A preset starts a new draft from it; with none,
  /// a booking under way carries on where it was.
  func startBooking(_ preset: ((inout BookingDraft) -> Void)? = nil) {
    if let preset {
      var draft = newBookingDraft()
      preset(&draft)
      bookingDraft = draft
      BookingHandoff.preset = true
    } else if bookingDraft == nil {
      bookingDraft = newBookingDraft()
    }
    router.present(.book)
  }

  /// A patient registered for a booking that waited for them: the booking
  /// takes them and opens again on its second step. Returns whether it did,
  /// so the form that registered them knows not to open their record.
  @discardableResult
  func pickUpRegistered(_ patientId: String) -> Bool {
    guard BookingHandoff.registering, var draft = bookingDraft, draft.patientId == nil else {
      return false
    }
    BookingHandoff.registering = false
    draft.patientId = patientId
    draft.step = BookingStep.service.rawValue
    bookingDraft = draft
    router.present(.book)
    return true
  }
}
