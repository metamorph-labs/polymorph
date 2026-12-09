// The words of the patients list, a patient's record and the patient form
// (`apps/scheduler/src/words.ts`: `patients`, `patient`, `intake`). The form's
// first two sections are split differently from the web's: who the person is,
// then how to reach them, which reads better one field under another.

import Foundation

extension Words {
  enum patients {
    static let title = "Patients"
    static func description(_ count: Int) -> String {
      "\(plural(count, "person", "people")) registered across the three clinics."
    }
    static let register = "Register a patient"
    static let search = "Search patients"
    static let clinic = "Home clinic"
    static let show = "Show"
    static let showAll = "Everyone"
    static func showing(_ show: PatientShow) -> String {
      switch show {
      case .booked: "With a visit booked"
      case .allergies: "With allergies recorded"
      case .recent: "Registered in the last 90 days"
      case .missed: "Missed a visit lately"
      }
    }
    static func results(_ shown: Int, _ total: Int) -> String {
      shown == total
        ? plural(total, "patient", "patients")
        : "\(shown) of \(plural(total, "patient", "patients"))"
    }
    static let clear = "Clear filters"
    static let filters = "Filters"
    static let table = "Registered patients"
    static let name = "Name"
    static let born = "Born"
    static let phone = "Phone"
    static let next = "Next visit"
    static func bornCell(_ date: String, _ years: String) -> String { "\(date) · \(years)" }
    static func visitCell(_ day: String, _ time: String) -> String { "\(day), \(time)" }
    static let none = "None"
    static func number(_ id: String) -> String { "No. \(id.dropFirst(2))" }
    static let pages = "Pages of patients"
    static func page(_ page: Int) -> String { "Page \(page)" }
    static let previousPage = "Previous page"
    static let nextPage = "Next page"
    static let emptyTitle = "Nobody matches"
    static let emptyBody = "No patient fits this search and these filters."
    static let emptyAction = "Clear the search"
    static let noneTitle = "No patients yet"
    static let noneBody = "Register the first patient to start the diary."
  }

  enum patient {
    static func number(_ id: String) -> String { "Patient no. \(id.dropFirst(2))" }
    static func allergy(_ what: String) -> String { "Allergy: \(what)" }
    static let noReminders = "No reminders"
    static let registered = "Registered"
    static let book = "Book a visit"
    static let edit = "Edit details"
    static let more = "More for this patient"
    static let delete = "Delete patient"
    static func deleteTitle(_ name: String) -> String { "Delete \(name)?" }
    static func deleteBody(_ visits: Int) -> String {
      visits == 0
        ? "The record and its notes are removed."
        : "The record, its notes and \(plural(visits, "visit", "visits")) are removed, booked ones included."
    }
    static let deleteConfirm = "Delete patient"
    static let deleteCancel = "Keep the record"
    static func deleted(_ name: String) -> String { "\(name)'s record is deleted" }
    static let visitsTab = "Visits"
    static let notesTab = "Notes"
    static let detailsTab = "Details"
    static let upcoming = "Coming up"
    static let upcomingList = "Visits booked"
    static let noUpcoming = "No visit is booked."
    static let past = "Past visits"
    static let pastList = "Past visits, newest first"
    static let noPast = "No past visits yet."
    static func visit(_ day: String, _ time: String) -> String { "\(day) · \(time)" }
    static func visitDetail(_ service: String, _ who: String, _ clinic: String) -> String {
      "\(service) · \(who) · \(clinic)"
    }
    static let pastPages = "Pages of past visits"
    static let notes = "Notes"
    static let notesList = "Notes on this patient"
    static let noNotes = "No notes yet. Add what the next person at the desk should know."
    static let addNote = "Add a note"
    static let notePlaceholder = "Something the next person at the desk should know"
    static let noteRequired = "Write the note first."
    static let saveNote = "Add note"
    static let noteSaved = "Note added"
    static func deleteNoteLabel(_ time: String) -> String { "Delete the note from \(time)" }
    static let deleteNoteTitle = "Delete this note?"
    static let deleteNoteBody = "You can undo it for a few seconds afterwards."
    static let deleteNoteConfirm = "Delete note"
    static let deleteNoteCancel = "Keep it"
    static let noteDeleted = "Note deleted"
    static func noteBy(_ who: String, _ when: String) -> String { "\(who) · \(when)" }
    static let contact = "Contact"
    static let phone = "Phone"
    static let email = "Email"
    static let noEmail = "None given"
    static let address = "Address"
    static let clinic = "Home clinic"
    static let born = "Date of birth"
    static func bornDetail(_ date: String, _ years: String) -> String { "\(date) (\(years))" }
    static let sex = "Sex"
    static let known = "Known as"
    static let emergency = "Emergency contact"
    static func emergencyDetail(_ name: String, _ relation: String, _ phone: String) -> String {
      "\(name) (\(relation.lowercased())) · \(phone)"
    }
    static let medical = "Medical history"
    static let conditions = "Conditions"
    static let allergies = "Allergies"
    static let medications = "Regular medication"
    static let smoking = "Smoking"
    static let noneRecorded = "None recorded."
    static let consents = "Consents"
    static let consentGiven = "Agreed"
    static let consentNot = "Not agreed"
    static let attendance = "Attendance"
    static let attendanceLabel = "Visits missed"
    static func missedText(_ missed: Int, _ due: Int) -> String {
      "Missed \(missed) of \(due) visits"
    }
    static let attendanceHelp = "Counts visits that were kept or missed, not cancelled ones."
    static let attendanceNone = "No visits yet"
    static let attendanceWarn = "Misses more than one visit in five"
    static let attendanceBad = "Misses more than two visits in five"
    static let failed =
      "This record did not load. The clinic’s server did not answer. Nothing is lost."
    static let missingPage = "Patient record"
    static let missingTitle = "No such patient"
    static let missingBody = "This record may have been deleted."
    static let missingAction = "Back to patients"
  }

  enum intake {
    static let newTitle = "Register a patient"
    static let newDescription =
      "Five sections. Everything marked * is needed before the first visit."
    static func editTitle(_ name: String) -> String { "Edit \(name)" }
    static let editDescription = "Change what has changed. Notes and visits stay with the record."
    static func progress(_ done: Int, _ count: Int) -> String {
      "\(done) of \(count) sections complete"
    }
    static let restored = "You started this form earlier. It is as you left it."
    static func summary(_ count: Int) -> String {
      "\(plural(count, "thing needs", "things need")) fixing before this can be saved"
    }
    static func section(_ section: IntakeSection) -> String {
      switch section {
      case .who: "Who they are"
      case .contact: "Contact details"
      case .emergency: "Emergency contact"
      case .medical: "Medical history"
      case .consents: "Clinic and consents"
      }
    }
    static let first = "First name"
    static let last = "Last name"
    static let preferred = "Known as"
    static let preferredHelp = "If they go by another name at the desk."
    static let phone = "Mobile phone"
    static let phoneHelp = "Reminders go to this number."
    static let email = "Email"
    static let emailHelp = "Optional. Used for reminders and letters."
    static let address = "Address"
    static let postcode = "Postcode"
    static let dob = "Date of birth"
    static let dobHelp = "Choose it from the calendar."
    static func age(_ years: String) -> String { "That makes them \(years)." }
    static let sex = "Sex"
    static let emergencyName = "Their name"
    static let emergencyRelation = "Relationship to the patient"
    static let emergencyRelationPlaceholder = "Choose one"
    static let emergencyPhone = "Their phone"
    static let emergencyPhoneHelp = "A different number from the patient’s own."
    static let conditions = "Any of these conditions?"
    static let conditionsHelp = "Tick all that apply. Leave them clear if none do."
    static let hasAllergies = "Any allergies?"
    static let yes = "Yes"
    static let no = "No"
    static let allergies = "What are they allergic to?"
    static let medications = "Regular medication"
    static let medicationsHelp = "Type a name and press Return. Leave it empty if there is none."
    static let smoking = "Smoking"
    static let clinic = "Home clinic"
    static let clinicPlaceholder = "Choose a clinic"
    static let clinicHelp = "Where they will usually be seen."
    static let optional = "Also agree to"
    static let agree = "They agree"
    static let relations = [
      "Partner", "Mother", "Father", "Daughter", "Son", "Sister", "Brother", "Friend", "Carer",
    ]

    /// What the summary at the top and the field both say about a problem.
    static func error(_ field: IntakeField, _ problem: IntakeProblem) -> String {
      switch (field, problem) {
      case (.first, .duplicate): "Someone with this name and date of birth is already registered."
      case (.first, _): "Enter the first name."
      case (.last, _): "Enter the last name."
      case (.dob, .future): "The date of birth is in the future. Check the year."
      case (.dob, .tooOld): "That date of birth is more than 120 years ago. Check the year."
      case (.dob, _): "Enter the date of birth."
      case (.sex, _): "Choose an answer for sex, or “Prefer not to say”."
      case (.phone, .phone): "That phone number is not complete. Enter it with every digit."
      case (.phone, _): "Enter a mobile phone number."
      case (.email, _): "That email address is not complete. It needs an @ and a domain."
      case (.address, _): "Enter the address."
      case (.postcode, .postcode): "That does not look like a postcode. An example is LR1 4QD."
      case (.postcode, _): "Enter the postcode."
      case (.emergencyName, _): "Enter the emergency contact’s name."
      case (.emergencyRelation, _): "Choose how the emergency contact is related."
      case (.emergencyPhone, .phone): "The emergency contact’s number is not complete."
      case (.emergencyPhone, .samePhone):
        "The emergency contact needs a different number from the patient’s own."
      case (.emergencyPhone, _): "Enter the emergency contact’s phone number."
      case (.hasAllergies, _): "Say whether there are any allergies."
      case (.allergies, _): "Say what they are allergic to."
      case (.smoking, _): "Choose an answer for smoking."
      case (.clinicId, _): "Choose a home clinic."
      case (.privacy, _): "The privacy notice has to be read before registering."
      case (.treatment, _): "Agreement to be examined and treated is needed to register."
      }
    }

    static let discard = "Discard"
    static let discardTitle = "Discard this form?"
    static let discardBody = "What you have typed will be thrown away."
    static let discardConfirm = "Discard it"
    static let discardCancel = "Keep writing"
    static let cancel = "Cancel"
    static let submitNew = "Register patient"
    static let submitEdit = "Save changes"
    static func said(_ name: String) -> String { "\(name) is registered" }
    static func saved(_ name: String) -> String { "\(name)'s details are saved" }
  }
}
