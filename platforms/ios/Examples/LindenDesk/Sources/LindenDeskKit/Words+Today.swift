// The words of Today and of a visit (`apps/scheduler/src/words.ts`: `today`, `visit`,
// `cancelVisit`, `offer`, `move`).

import Foundation

extension Words {
  enum today {
    static func greeting(_ part: DayPart, _ name: String) -> String {
      "Good \(part.rawValue), \(name)"
    }
    static func description(_ day: String, _ clinic: String) -> String { "\(day) at \(clinic)" }
    static func yourDescription(_ day: String) -> String {
      "\(day). Your own visits, across the clinics."
    }
    static let clinic = "Clinic"
    static let booked = "Visits today"
    static func bookedHelp(_ left: Int) -> String { "\(left) still to come" }
    static let waiting = "In the waiting room"
    static let waitingHelp = "Checked in, not yet seen"
    static let missed = "No-shows"
    static func missedHelp(_ late: Int) -> String {
      late == 0 ? "Nobody is late" : "\(plural(late, "person is", "people are")) late now"
    }
    static let free = "Free time left"
    static let freeHelp = "Across everyone on today"
    static let loading = "Loading the day"
    static let groupBy = "Show the day by"
    static let byStaff = "Practitioner"
    static let byRoom = "Room"
    static func column(_ done: Int, _ held: Int) -> String { "\(done) of \(held) done" }
    static func columnProgress(_ name: String) -> String { "\(name): visits done" }
    static func shift(_ span: String) -> String { "On \(span)" }
    static let roomEmpty = "Not in use today"
    static let freeTitle = "Free"
    static func freeDetail(_ span: String, _ length: String) -> String { "\(span) · \(length)" }
    static let bookGap = "Book"
    static func bookGapLabel(_ who: String, _ time: String) -> String { "Book \(who) at \(time)" }
    static func visit(_ time: String, _ patient: String) -> String { "\(time) · \(patient)" }
    static func visitDetail(_ service: String, _ length: String) -> String {
      "\(service) · \(length)"
    }
    static func visitList(_ name: String) -> String { "\(name)'s visits" }
    static func roomList(_ name: String) -> String { "Visits in \(name)" }
    static let arrivals = "Arrivals"
    static let arrivalsList = "Visits due next"
    static let arrivalsEmpty = "Nobody else is due today."
    static func arrivalDetail(_ time: String, _ room: String) -> String { "\(time) · \(room)" }
    static let checkIn = "Check in"
    static func checkInLabel(_ patient: String) -> String { "Check in \(patient)" }
    static let waitlist = "Waiting list"
    static let waitlistList = "People waiting for a time"
    static let waitlistEmpty = "Nobody is waiting for a time."
    static let waitlistAll = "Open the waiting list"
    static func waitingFor(_ service: String, _ days: Int) -> String {
      "\(service) · waiting \(days == 0 ? "since today" : plural(days, "day", "days"))"
    }
    static let progress = "How the day is going"
    static func progressLabel(_ done: Int, _ held: Int) -> String {
      "\(done) of \(held) visits done"
    }
    static func closedTitle(_ clinic: String) -> String { "\(clinic) is closed today" }
    static let closedBody = "Choose another clinic above, or look ahead in the calendar."
    static let closedAction = "Open the calendar"
    static let noStaffTitle = "Nobody is on the rota here today"
    static let noStaffBody = "The clinic is open but no practitioner has a shift."
    static let noVisitsTitle = "You have no visits today"
    static let noVisitsBody = "Your next shift is on the rota."
    static let noVisitsAction = "See your rota"
    static let next = "Next patient"
    static let nextEmpty = "Nobody else is booked with you today."
    static func clockTitle(_ back: Bool) -> String {
      back ? "The clocks go back today" : "The clocks go forward today"
    }
    static func clockBody(_ back: Bool, _ at: String, _ by: String) -> String {
      back
        ? "At \(at) the clocks go back \(by), so today is an hour longer. Visit times are clinic time."
        : "At \(at) the clocks go forward \(by), so today is an hour shorter. Visit times are clinic time."
    }
  }

  enum visit {
    static func description(_ service: String, _ day: String, _ span: String) -> String {
      "\(service) · \(day), \(span)"
    }
    static let missingTitle = "This visit is no longer in the diary"
    static let missing = "It may have been removed with its patient, or undone."
    static let when = "When"
    static func whenDetail(_ day: String, _ span: String, _ length: String) -> String {
      "\(day), \(span) (\(length))"
    }
    static let with = "With"
    static let whereLabel = "Where"
    static func whereDetail(_ clinic: String, _ room: String) -> String { "\(clinic) · \(room)" }
    static let service = "Service"
    static func serviceDetail(_ name: String, _ price: String) -> String { "\(name) · \(price)" }
    static let patient = "Patient"
    static func patientDetail(_ age: String, _ phone: String) -> String { "\(age) · \(phone)" }
    static let reminder = "Reminder"
    static let reminderOn = "A reminder goes out two days before"
    static let reminderOff = "No reminder"
    static let cancelled = "Cancelled because"
    static let note = "Note for the visit"
    static let notePlaceholder = "Anything the practitioner should know"
    static let noteSave = "Save the note"
    static let noteSaved = "Note saved"
    static let history = "History"
    static let historyLabel = "What has happened to this visit"
    static func event(_ kind: VisitEvent.Kind) -> String {
      switch kind {
      case .booked: "Booked"
      case .arrived: "Checked in"
      case .completed: "Seen"
      case .noShow: "Marked as a no-show"
      case .cancelled: "Cancelled"
      case .moved: "Moved"
      case .restored: "Put back"
      }
    }
    static func eventBy(_ who: String) -> String { "by \(who)" }
    static let record = "Open the patient record"
    static func recordLabel(_ patient: String) -> String { "\(record): \(patient)" }
    static let more = "More for this visit"
    static let staffLabel = "Practitioner"
    static let missingAction = "Back to today"
    static let checkIn = "Check in"
    static let undoCheckIn = "Undo check-in"
    static let complete = "Mark as seen"
    static let noShow = "Mark as no-show"
    static let undoNoShow = "They did come"
    static let reopen = "Not seen yet"
    static let move = "Move"
    static let cancel = "Cancel visit"
    static let restore = "Put the visit back"
    static let restoreRefused = "The time has been taken since. Book a new time instead."
    static let bookAgain = "Book a new time"
    static func lateAlert(_ minutes: Int, _ phone: String) -> String {
      "\(minutes) minutes late and not checked in. Their number is \(phone)."
    }
    static func said(_ status: VisitStatus, _ patient: String) -> String {
      switch status {
      case .arrived: "\(patient) is checked in"
      case .booked: "\(patient) is back to booked"
      case .completed: "\(patient) is marked as seen"
      case .noShow: "\(patient) is marked as a no-show"
      case .cancelled: "\(patient)'s visit is cancelled"
      }
    }
    static func restored(_ patient: String) -> String { "\(patient)'s visit is back in the diary" }
  }

  enum cancelVisit {
    static let title = "Cancel this visit?"
    static func description(_ patient: String, _ day: String, _ time: String) -> String {
      "\(patient), \(day) at \(time). The time goes back to the diary."
    }
    static let reason = "Why is it being cancelled?"
    static let reasonRequired = "Choose why the visit is being cancelled."
    static let note = "Anything to add"
    static let noteRequired = "Say what happened, so the next person at the desk knows."
    static let noteHelp = "Kept with the visit."
    static let keep = "Keep the visit"
    static let confirm = "Cancel the visit"
    static func said(_ patient: String) -> String { "\(patient)'s visit is cancelled" }
  }

  enum offer {
    static let title = "Offer the freed time?"
    static func description(_ day: String, _ span: String, _ who: String) -> String {
      "\(day), \(span) with \(who) is free again. These people are waiting for a time like it."
    }
    static let list = "People this time fits"
    static func detail(_ service: String, _ days: Int) -> String {
      "\(service) · waiting \(days == 0 ? "since today" : plural(days, "day", "days"))"
    }
    static let give = "Offer"
    static func giveLabel(_ patient: String) -> String { "Offer the time to \(patient)" }
    static let skip = "Leave it free"
    static func said(_ patient: String, _ time: String) -> String {
      "\(patient) has the \(time) time, and is off the waiting list"
    }
  }

  enum move {
    static let title = "Move this visit"
    static func description(_ patient: String, _ service: String, _ length: String) -> String {
      "\(patient) · \(service) · \(length)"
    }
    static let day = "Day"
    static let dayRequired = "Choose the day to move the visit to."
    static let time = "Start time"
    static let timeRequired = "Type the time the visit starts."
    static func timeHelp(_ clinic: String, _ span: String) -> String {
      "\(clinic) is open \(span) that day."
    }
    static func timeClosed(_ clinic: String) -> String { "\(clinic) is closed that day." }
    static let staff = "Practitioner"
    static let same =
      "That is where the visit already is. Choose a different day, time or practitioner."
    static let free = "Next free times"
    static let freeList = "Free times, earliest first"
    static let freeNone = "No free time in the next six weeks."
    static func freePick(_ day: String, _ time: String, _ who: String) -> String {
      "\(day), \(time) · \(who)"
    }
    static let keep = "Leave it"
    static let confirm = "Move the visit"
    static func said(_ patient: String, _ day: String, _ time: String) -> String {
      "\(patient) is moved to \(day) at \(time)"
    }
    static func detail(_ day: String, _ time: String) -> String { "From \(day) at \(time)" }
  }
}
