// Every word a person reads in Linden Desk, as the web app has them
// (`apps/scheduler/src/words.ts`). A screen binds these and writes none of its
// own, so the product's voice is edited here. A section a screen adds lives in
// a `Words+<Screen>.swift` file beside this one.

import Foundation

enum Words {
  static func plural(_ count: Int, _ one: String, _ many: String) -> String {
    "\(count) \(count == 1 ? one : many)"
  }

  enum product {
    static let name = "Linden Desk"
    static let group = "Linden Row Clinics"
  }

  enum common {
    static let noRoom = "No room"
    static let anyone = "Anyone available"
    static let allClinics = "All clinics"
    static let clinic = "Clinic"
    static let cancel = "Cancel"
    static let close = "Close"
    static let save = "Save"
    static let retry = "Try again"
    static let loading = "Loading"
    static let unknownPatient = "Removed patient"
    static let unknownService = "Removed service"
    static let unknownPerson = "Someone who has left"
    static let failed = "This did not load. Check the connection and try again."
    static func age(_ years: Int) -> String { years < 1 ? "Under 1" : "\(years)" }
    static func years(_ years: Int) -> String { years < 1 ? "under a year old" : "\(years) years old" }
    static func visits(_ count: Int) -> String { plural(count, "visit", "visits") }
  }

  enum undo {
    static let action = "Undo"
    static func undone(_ label: String) -> String { "Undone: \(label)" }
  }

  static func role(_ role: Role) -> String {
    switch role {
    case .receptionist: "Front desk"
    case .practitioner: "Practitioner"
    case .manager: "Practice manager"
    }
  }

  static func status(_ status: VisitStatus) -> String {
    switch status {
    case .booked: "Booked"
    case .arrived: "Arrived"
    case .completed: "Seen"
    case .noShow: "No-show"
    case .cancelled: "Cancelled"
    }
  }

  static func late(_ minutes: Int) -> String { "\(minutes) min late" }

  static func group(_ group: ServiceGroup) -> String {
    switch group {
    case .general: "General practice"
    case .nursing: "Nursing"
    case .physio: "Physiotherapy"
    case .wellbeing: "Wellbeing"
    }
  }

  static func dayPart(_ part: DayPart) -> String {
    switch part {
    case .morning: "Mornings"
    case .afternoon: "Afternoons"
    case .evening: "Evenings"
    }
  }

  static func cancelReason(_ reason: CancelReason) -> String {
    switch reason {
    case .patient: "The patient asked to cancel"
    case .unwell: "The patient is too unwell to attend"
    case .clinic: "The clinic had to cancel"
    case .duplicate: "Booked twice by mistake"
    case .other: "Something else"
    }
  }

  static func sex(_ sex: Sex) -> String {
    switch sex {
    case .female: "Female"
    case .male: "Male"
    case .other: "Another term"
    case .unsaid: "Prefer not to say"
    }
  }

  static func smoking(_ smoking: Smoking) -> String {
    switch smoking {
    case .never: "Never smoked"
    case .former: "Used to smoke"
    case .current: "Smokes now"
    }
  }

  static func consent(_ consent: Consent) -> (label: String, description: String) {
    switch consent {
    case .privacy: ("I have read the privacy notice", "How the clinics keep and use this record.")
    case .treatment:
      ("I agree to be examined and treated", "A practitioner still asks before each treatment.")
    case .reminders: ("Text and email reminders", "A reminder two days before each visit.")
    case .sharing: ("Share my record with my own GP", "A summary after each visit, sent securely.")
    case .research: ("Anonymous use in clinic audits", "Counts only. Nothing that names you.")
    }
  }

  /// Why a time cannot be booked, in the words a form shows at the top and at the field.
  enum refusal {
    static let past = "That time has already gone. Choose a time later than now."
    static func closed(_ clinic: String, _ weekday: String) -> String {
      "\(clinic) is closed on \(weekday)s."
    }
    static func beforeOpen(_ clinic: String, _ open: String) -> String {
      "\(clinic) opens at \(open) that day. Choose a time from \(open)."
    }
    static func afterClose(_ clinic: String, _ close: String) -> String {
      "The visit would run past \(close), when \(clinic) closes. Choose an earlier time."
    }
    static func leave(_ who: String) -> String { "\(who) is on leave that day." }
    static func elsewhere(_ who: String, _ clinic: String) -> String {
      "\(who) is working at \(clinic) that day."
    }
    static func offRota(_ who: String) -> String { "\(who) is not on the rota that day." }
    static func outsideShift(_ who: String, _ span: String) -> String {
      "\(who) works \(span) that day. Choose a time inside it."
    }
    static func clash(_ who: String, _ span: String, _ patient: String) -> String {
      "\(who) is with \(patient) from \(span). Choose a time that does not overlap."
    }
    static func patientClash(_ patient: String, _ span: String, _ what: String) -> String {
      "\(patient) already has \(what) from \(span) that day."
    }
    static let noRoom = "Every room is in use at that time."
  }

  enum shell {
    static let book = "Book a visit"
    static let more = "More"
    static let signOutTitle = "Sign out of Linden Desk?"
    static let signOutBody =
      "Everything you changed stays on this phone. You can sign in as someone else."
    static let signOutConfirm = "Sign out"
    static let signOutCancel = "Stay signed in"
    static func draftBanner(_ month: String, _ changes: Int) -> String {
      "The rota for \(month) has \(plural(changes, "unpublished change", "unpublished changes")). Staff see it once you publish."
    }
    static let draftBannerAction = "Review the rota"
    static let notYoursTitle = "This page is for other roles"
    static func notYoursBody(_ who: String) -> String {
      "It is kept for \(who). Sign in as one of them to see it."
    }
    static let notYoursDesk = "the front desk and the practice manager"
    static let notYoursManage = "the practice manager"
    static let notYoursAction = "Go to today"
  }

  enum nav {
    static let today = "Today"
    static let calendar = "Calendar"
    static let patients = "Patients"
    static let waitlist = "Waiting list"
    static let rota = "Rota"
    static let clinics = "Clinics"
    static let insights = "Insights"
    static let settings = "Settings"
    static let more = "More"
    static let book = "Book a visit"
    static let newPatient = "Register a patient"
    static let editPatient = "Edit details"
  }

  enum lock {
    static func title(_ name: String) -> String { "The desk is locked, \(name)" }
    static let description = "Your work is as you left it. Enter your desk PIN to carry on."
    static let pin = "Desk PIN"
    static let show = "Show the PIN"
    static let required = "Enter your desk PIN."
    static let wrong = "That is not your PIN. Try again."
    static func hint(_ pin: String) -> String {
      "This is a demonstration, so the PIN you start with is \(pin)."
    }
    static let submit = "Unlock"
    static let signOut = "Sign out instead"
    static let unlocked = "The desk is unlocked"
  }

  enum signIn {
    static let title = "Welcome to Linden Desk"
    static let description =
      "The front desk of Linden Row Clinics: the diary, the rota and patient intake."
    static let demoTitle = "This is a demonstration"
    static let demo =
      "Every patient, member of staff and clinic here is invented. Nothing you type leaves this phone."
    static let accounts = "Sign in as"
    static func accountDetail(_ role: String, _ clinic: String) -> String { "\(role) · \(clinic)" }
    static let submit = "Sign in"
    static func continueAs(_ name: String) -> String { "Continue as \(name)" }
    static let footer = "No password is needed. Choose a role to see what it sees."
    static let pictureAlt =
      "A front desk in morning light: a month calendar on the wall, a clock at ten past ten and a linden branch in a jar"
  }

  enum tour {
    static let next = "Next"
    static let previous = "Back"
    static let done = "Start working"
    static let close = "Skip the tour"
    static func position(_ position: Int, _ count: Int) -> String { "\(position) of \(count)" }
    static let welcomeTitle = "Welcome to the desk"
    static let welcomeBody =
      "A few things to know before the first patient walks in. It takes half a minute, and you can skip it."
    static let dayTitle = "The day, person by person"
    static let dayBody =
      "Each card is one practitioner or one room. Press a visit to check it in, move it or cancel it. Free time has a Book button."
    static let arrivalsTitle = "Who is due next"
    static let arrivalsBody =
      "The next visits across the clinic, in time order. Check someone in the moment they arrive."
    static let bookTitle = "Book from anywhere"
    static let bookBody =
      "Find the patient, choose the service, and Linden Desk finds the first free times for you."
    static let helpTitle = "This tour, again"
    static let helpBody = "Settings takes this tour again whenever you like."
  }
}
