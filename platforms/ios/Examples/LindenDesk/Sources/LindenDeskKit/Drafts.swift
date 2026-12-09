// The two forms that are kept while they are written, so leaving them, or
// relaunching the app, loses nothing: the patient form and the booking flow
// (`apps/scheduler/src/state/reduce.ts`). Every field is text or a choice.

import Foundation

/// The intake form as it is being written.
struct PatientDraft: Codable, Hashable, Sendable {
  /// The patient being edited, or `nil` for a new one.
  var id: String?
  var first = ""
  var last = ""
  var preferred = ""
  var dob: String?
  var sex: Sex?
  var phone = ""
  var email = ""
  var address = ""
  var postcode = ""
  var emergencyName = ""
  var emergencyRelation = ""
  var emergencyPhone = ""
  var conditions: [String] = []
  /// `yes`, `no`, or `nil` before the question is answered.
  var hasAllergies: String?
  var allergies = ""
  var medications: [String] = []
  var smoking: Smoking?
  var consents: [Consent] = []
  var clinicId: String?
}

/// The booking flow as far as it has got.
struct BookingDraft: Codable, Hashable, Sendable {
  var step = 0
  var patientId: String?
  var clinicId: String?
  var serviceId: String?
  /// `any` is whoever is free first.
  var staffId: String? = "any"
  var day: String?
  /// The found time chosen, as `day|minute|staffId`.
  var slot: String?
  /// Whether the time is typed by hand instead of chosen from the found ones.
  var own = false
  var ownStart: Int?
  var ownMinutes: Int?
  var note = ""
  var reminder = true
  /// The waiting-list entry this booking answers, which is removed when it is made.
  var waitlistId: String?
}
