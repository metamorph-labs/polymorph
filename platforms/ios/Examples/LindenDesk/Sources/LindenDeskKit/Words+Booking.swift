// The words of booking a visit and of the waiting list
// (`apps/scheduler/src/words.ts`: `book`, `waiting`, `waitDialog`). The phone's
// flow has four steps where the web's has five: the practitioner is chosen on
// the service's step.

import Foundation

extension Words {
  enum book {
    static let title = "Book a visit"
    static let description = "Four short steps. Linden Desk finds the first free times for you."
    static let steps = ["Patient", "Service", "Time", "Confirm"]
    static let errors = "This step is not finished"
    static let next = "Next"
    static let previous = "Back"
    static let submit = "Book the visit"
    static let cancel = "Cancel"
    static let startAgain = "Start again"
    static let resumed = "You were part-way through this booking. It is as you left it."
    static func said(_ patient: String, _ day: String, _ time: String) -> String {
      "\(patient) is booked for \(day) at \(time)"
    }

    enum patient {
      static let title = "Who is the visit for?"
      static let field = "Patient"
      static let placeholder = "Type a name"
      static let help = "Search by first or last name."
      static let none = "Nobody by that name. Check the spelling, or register them."
      static let required = "Choose the patient the visit is for."
      static func option(_ born: String, _ phone: String) -> String { "Born \(born) · \(phone)" }
      static let register = "Register a new patient"
      static let registerHelp =
        "Not on the list yet? Register them first. This booking waits for you."
      static let born = "Date of birth"
      static func bornDetail(_ date: String, _ years: String) -> String { "\(date) (\(years))" }
      static let phone = "Phone"
      static let clinic = "Home clinic"
      static let allergies = "Allergies"
      static let noAllergies = "None recorded"
      static let next = "Next visit"
      static let noNext = "None booked"
      static func nextDetail(_ service: String, _ day: String, _ time: String) -> String {
        "\(service), \(day) at \(time)"
      }
    }

    enum service {
      static let title = "What is it for?"
      static let clinic = "Clinic"
      static let field = "Service"
      static let placeholder = "Choose a service"
      static func option(_ length: String, _ price: String) -> String { "\(length) · \(price)" }
      static let required = "Choose what the visit is for."
      static func nobody(_ clinic: String, _ service: String) -> String {
        "Nobody at \(clinic) offers \(service.lowercased()). Choose another clinic or another service."
      }
    }

    enum staff {
      static let field = "Practitioner"
      static let any = "Anyone available"
      static let anyHelp = "Whoever is free first"
      static func option(_ name: String, _ next: String) -> String { "\(name) · \(next)" }
      static func nextFree(_ day: String, _ time: String) -> String { "next free \(day) at \(time)" }
      static let noFree = "nothing free in six weeks"
      static let required = "Choose a practitioner, or anyone available."
    }

    enum time {
      static let title = "When?"
      static let from = "Look from"
      static let fromHelp = "The first free times on or after this day."
      static let found = "Free times"
      static func foundHelp(_ service: String, _ length: String) -> String {
        "\(service), \(length) each."
      }
      static func slot(_ day: String, _ time: String) -> String { "\(day) · \(time)" }
      static let none =
        "No free time in the six weeks from that day. Choose another practitioner, or type a time."
      static let noneTitle = "Nothing free"
      static let required = "Choose one of the free times, or type a time of your own."
      static let own = "Type a time instead"
      static let ownDay = "Day"
      static let ownDayRequired = "Choose the day of the visit."
      static let ownStart = "Start time"
      static let ownStartRequired = "Type the time the visit starts."
      static let ownLength = "Length"
      static let ownLengthRequired = "Say how long the visit lasts."
      static let ownLengthHelp = "Change it only when this visit needs longer."
      static func ownHours(_ clinic: String, _ span: String) -> String {
        "\(clinic) is open \(span) that day."
      }
      static func ownClosed(_ clinic: String) -> String { "\(clinic) is closed that day." }
    }

    enum confirm {
      static let title = "Check and book"
      static let patient = "Patient"
      static let service = "Service"
      static func serviceDetail(_ name: String, _ length: String) -> String { "\(name) · \(length)" }
      static let with = "With"
      static let when = "When"
      static func whenDetail(_ day: String, _ span: String) -> String { "\(day), \(span)" }
      static let `where` = "Where"
      static func whereDetail(_ clinic: String, _ room: String) -> String { "\(clinic) · \(room)" }
      static let price = "Price"
      static let note = "Note for the visit"
      static let notePlaceholder = "Anything the practitioner should know"
      static let reminder = "Send a reminder two days before"
      static let reminderOff = "This patient has not agreed to reminders, so none is sent."
      static let taken = "That time has just been taken. Choose another."
      static let fromWaitlist = "This booking takes them off the waiting list."
    }
  }

  enum waiting {
    static let title = "Waiting list"
    static func description(_ count: Int) -> String {
      count == 0
        ? "Nobody is waiting."
        : "\(plural(count, "person is", "people are")) waiting for an earlier time."
    }
    static let add = "Add someone"
    static let list = "People waiting"
    static let clinic = "Clinic"
    static func item(_ service: String, _ days: Int) -> String {
      "\(service) · \(days == 0 ? "added today" : "waiting \(plural(days, "day", "days"))")"
    }
    static let noneTitle = "Nobody is waiting"
    static let noneBody = "When a patient wants an earlier time than the diary has, add them here."
    static let noneFiltered = "Nobody is waiting at this clinic"
    static let noneFilteredBody = "Choose another clinic, or show every clinic."
    static let showAll = "Show every clinic"
    static let wants = "What they want"
    enum terms {
      static let service = "Service"
      static let clinic = "Clinic"
      static let staff = "Practitioner"
      static let parts = "Can come"
      static let note = "Note"
      static let added = "Added"
      static let phone = "Phone"
    }
    static let anyTime = "Any time of day"
    static let noNote = "None"
    static let times = "Times that fit"
    static let timesHelp = "The first free times that match what they asked for."
    static let timesList = "Free times"
    static let noTimes = "Nothing free in the next six weeks fits"
    static let noTimesBody = "Try again when a visit is cancelled."
    static func slot(_ day: String, _ time: String) -> String { "\(day) · \(time)" }
    static let noRoom = "Every room is taken at that time now. Choose another."
    static let offer = "Book this"
    static func offerLabel(_ when: String) -> String { "Book \(when)" }
    static func booked(_ name: String, _ when: String) -> String { "\(name) is booked for \(when)" }
    static let record = "Open their record"
    static let remove = "Take off the list"
    static func removeTitle(_ name: String) -> String { "Take \(name) off the list?" }
    static let removeBody = "They will not be offered a freed time."
    static let removeConfirm = "Take off the list"
    static let removeCancel = "Keep waiting"
    static func removed(_ name: String) -> String { "\(name) is off the waiting list" }
    static let missingTitle = "This entry is no longer on the list"
    static let missingBody = "They may have been booked or taken off the list already."
    static let missingAction = "Back to the waiting list"
  }

  enum waitDialog {
    static let title = "Add to the waiting list"
    static let description = "They are offered the first time that fits."
    static let patient = "Patient"
    static let patientPlaceholder = "Type a name"
    static let patientNone = "Nobody by that name."
    static let patientRequired = "Choose who is waiting."
    static let clinic = "Clinic"
    static let service = "Service"
    static let servicePlaceholder = "Choose a service"
    static let serviceRequired = "Choose what they are waiting for."
    static let staff = "Practitioner"
    static let parts = "When can they come?"
    static let partsHelp = "Leave them clear if any time will do."
    static let note = "Note"
    static let notePlaceholder = "Anything that helps find the right time"
    static let duplicate = "They are already waiting for this service at this clinic."
    static let errors = "Check these before adding them"
    static let keep = "Cancel"
    static let confirm = "Add to the list"
    static func said(_ patient: String) -> String { "\(patient) is on the waiting list" }
  }
}
