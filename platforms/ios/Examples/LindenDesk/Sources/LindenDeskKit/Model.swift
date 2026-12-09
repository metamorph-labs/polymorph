// What Linden Desk holds: the web app's types (`apps/scheduler/src/data/types.ts`)
// as Swift values. A time is a day (`YYYY-MM-DD`) and a minute of that day on
// the clinics' clock.

import Foundation

enum Role: String, Codable, Sendable, CaseIterable {
  case receptionist, practitioner, manager
}

/// One weekday's opening hours in minutes of the day.
struct DayHours: Codable, Hashable, Sendable {
  var open: Int
  var close: Int
}

struct Room: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
}

struct Clinic: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var address: String
  var phone: String
  /// Seven entries, Sunday first; `nil` when the clinic is closed.
  var hours: [DayHours?]
  var rooms: [Room]
}

enum ServiceGroup: String, Codable, Sendable, CaseIterable {
  case general, nursing, physio, wellbeing
}

struct Service: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var group: ServiceGroup
  var minutes: Int
  /// In pence.
  var price: Int
}

struct Staff: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var role: Role
  /// What the person is: "GP", "Practice nurse", "Receptionist".
  var title: String
  var clinicIds: [String]
  /// The groups of service a practitioner offers. Empty for the desk and the manager.
  var groups: [ServiceGroup]
  /// Contracted hours a week.
  var hours: Int
}

enum Sex: String, Codable, Sendable, CaseIterable {
  case female, male, other, unsaid
}

enum Smoking: String, Codable, Sendable, CaseIterable {
  case never, former, current
}

enum Consent: String, Codable, Sendable, CaseIterable {
  case privacy, treatment, reminders, sharing, research
}

struct PatientNote: Codable, Hashable, Sendable, Identifiable {
  var id: String
  /// An ISO moment.
  var at: String
  var authorId: String
  var text: String
}

struct Patient: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var first: String
  var last: String
  var preferred: String
  /// An ISO day.
  var dob: String
  var sex: Sex
  /// E.164.
  var phone: String
  var email: String
  var address: String
  var postcode: String
  var emergencyName: String
  var emergencyRelation: String
  var emergencyPhone: String
  var conditions: [String]
  var allergies: String
  var medications: [String]
  var smoking: Smoking
  var consents: [Consent]
  var clinicId: String
  var registered: String
  var notes: [PatientNote]
  /// The record fails its first load in a session, so the failed state can be seen.
  var flaky: Bool?

  var name: String { "\(first) \(last)" }
  /// The name the desk calls the person by.
  var called: String { preferred.isEmpty ? first : preferred }
}

enum VisitStatus: String, Codable, Sendable, CaseIterable {
  case booked, arrived, completed
  case noShow = "no-show"
  case cancelled
}

enum CancelReason: String, Codable, Sendable, CaseIterable {
  case patient, unwell, clinic, duplicate, other
}

struct VisitEvent: Codable, Hashable, Sendable {
  enum Kind: String, Codable, Sendable {
    case booked, arrived, completed
    case noShow = "no-show"
    case cancelled, moved, restored
  }

  var at: String
  var actorId: String
  var kind: Kind
  var detail: String?
}

struct Appointment: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var patientId: String
  var staffId: String
  var clinicId: String
  var roomId: String
  var serviceId: String
  var day: String
  var start: Int
  var minutes: Int
  var status: VisitStatus
  var cancelReason: CancelReason?
  var cancelNote: String?
  var note: String
  var reminder: Bool
  var history: [VisitEvent]

  var end: Int { start + minutes }
  /// Whether the visit holds its time. A cancelled one gave it back.
  var holdsTime: Bool { status != .cancelled }
  var isDone: Bool { status == .completed || status == .noShow }
}

enum ShiftKind: String, Codable, Sendable {
  case shift, leave
}

enum ShiftState: String, Codable, Sendable {
  case published, draft
}

struct Shift: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var staffId: String
  var clinicId: String
  var day: String
  var start: Int
  var end: Int
  var kind: ShiftKind
  /// A draft is not on the rota staff see, and booking does not read it.
  var state: ShiftState
  /// A published shift that a draft takes away. It stays until the draft is published.
  var removed: Bool?
}

enum DayPart: String, Codable, Sendable, CaseIterable {
  case morning, afternoon, evening

  static func of(_ minute: Int) -> DayPart {
    if minute < 720 { return .morning }
    return minute < 1020 ? .afternoon : .evening
  }
}

struct WaitlistEntry: Codable, Hashable, Sendable, Identifiable {
  var id: String
  var patientId: String
  var clinicId: String
  var serviceId: String
  /// `nil` is anyone who offers the service.
  var staffId: String?
  var parts: [DayPart]
  var note: String
  var added: String
}

/// The seeded world on a day.
struct World: Sendable {
  var today: String
  var minute: Int
  var clinics: [Clinic]
  var services: [Service]
  var staff: [Staff]
  var patients: [Patient]
  var appointments: [Appointment]
  var shifts: [Shift]
  var waitlist: [WaitlistEntry]
}
