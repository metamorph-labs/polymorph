// The words of Settings, the PIN sheet and the More tab (`apps/scheduler/src/words.ts`:
// `settings`). The web keeps the person's choices in the browser; here they are kept on this
// phone. The web's keyboard shortcuts are left out, because a phone has no keyboard to press
// them. Who is signed in is one line under their name, as the More tab writes it, in place of
// the web's three rows. The More tab has no page on the web, whose side rail lists every
// destination.

import Foundation

extension Words {
  enum settings {
    static let title = "Settings"
    static let description = "How Linden Desk looks and reads for you. Kept on this phone."
    static func accountLine(_ role: String, _ clinic: String) -> String { "\(role) · \(clinic)" }
    static func clinicList(_ first: String, _ last: String) -> String { "\(first) and \(last)" }
    static let appearance = "Appearance"
    static let theme = "Theme"
    static let themeHelp = "Each theme is a full look: type, shape and colour."
    static let mode = "Mode"
    static func modeName(_ mode: Mode) -> String {
      switch mode {
      case .system: "System"
      case .light: "Light"
      case .dark: "Dark"
      }
    }
    static let density = "Density"
    static let densityHelp = "How much fits on a screen."
    static let densityTheme = "The theme’s own"
    static func densityName(_ density: Density) -> String {
      switch density {
      case .compact: "Compact"
      case .standard: "Standard"
      case .comfortable: "Comfortable"
      }
    }
    static let time = "Dates and times"
    static let region = "Region"
    static let regionHelp = "How dates and money are written."
    static func regionName(_ region: Region) -> String {
      switch region {
      case .gb: "United Kingdom"
      case .us: "United States"
      }
    }
    static let clock = "Clock"
    static let clockHelp = "How every time in the diary is shown and typed."
    static func clockName(_ clock: ClockChoice) -> String {
      switch clock {
      case .region: "The region’s own"
      case .twelve: "12-hour"
      case .twentyFour: "24-hour"
      }
    }
    static let weekStart = "Week starts on"
    static let weekStartHelp = "The first column of the week, the month and the rota."
    static func weekStartName(_ start: WeekStartChoice) -> String {
      switch start {
      case .region: "The region’s own"
      case .monday: "Monday"
      case .sunday: "Sunday"
      case .saturday: "Saturday"
      }
    }
    static func sample(_ day: String, _ time: String, _ week: String) -> String {
      "For example: \(day), \(time). The week starts on \(week)."
    }
    static let desk = "At the desk"
    static let defaultClinic = "Clinic shown first"
    static let defaultClinicHelp = "Today and the calendar open on this clinic."
    static let ownClinic = "My own clinic"
    static let tour = "The tour"
    static let tourHelp = "A short walk around the main screen."
    static let tourAction = "Take the tour again"
    static let security = "Security"
    static let pin = "Desk PIN"
    static let pinHelp = "Unlocks the desk after you lock it. Four to six digits."
    static let pinAction = "Change PIN"
    static let lock = "Lock the desk"
    static let lockHelp =
      "Hides everything until your PIN. You stay signed in, and your work is kept."
    static let lockAction = "Lock now"
    static let data = "Demo data"
    static let reset = "Reset the demo data"
    static let resetHelp = "Puts every patient, visit and rota back as it was. Your settings stay."
    static let resetAction = "Reset the demo data"
    static let resetTitle = "Reset the demo data?"
    static let resetBody =
      "Everything you booked, moved, registered or changed is replaced with the starting data."
    static let resetConfirm = "Reset"
    static let resetCancel = "Keep my changes"
    static let resetDone = "The demo data is back as it started"
    static let account = "Account"
    static let signOut = "Sign out"
    static func signOutHelp(_ name: String) -> String { "Signed in as \(name)." }

    enum pinDialog {
      static let title = "Change your desk PIN"
      static func description(_ pin: String) -> String {
        "This is a demonstration, so the PIN you start with is \(pin)."
      }
      static let current = "Current PIN"
      static let currentRequired = "Enter your current PIN."
      static let currentWrong = "That is not your current PIN."
      static let next = "New PIN"
      static let nextRequired = "Enter a new PIN."
      static let nextShape = "A PIN is four to six digits, and nothing else."
      static let nextSame = "Choose a PIN that differs from the current one."
      static let nextWeak = "Avoid one digit repeated, like 0000."
      static let again = "New PIN again"
      static let againRequired = "Enter the new PIN once more."
      static let againDiffers = "The two new PINs do not match."
      static let show = "Show the PIN"
      static let save = "Change PIN"
      static let saved = "Your PIN is changed"
    }
  }

  enum more {
    static let title = "More"
    static let list = "More of Linden Desk"
    static let emptyTitle = "Nothing more for your role"
    static let rota = "Who works where and when, month by month."
    static let ownRota = "Your shifts, month by month."
    static let clinics = "Opening hours, services and rooms."
    static let insights = "How full the diary is, and who misses visits."
    static let settings = "Theme, dates and times, your PIN and signing out."
  }
}
