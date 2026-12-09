// The words of the calendar (`apps/scheduler/src/words.ts`: `calendar`). The web's week and
// month tables are EventCalendar here, which names its own period and controls, so the calendar's
// messages are written out below. The web's keyboard shortcuts and its "Go to a date" popover
// are left out: a phone has no keyboard, and the month view is the way to a date.

import Foundation

extension Words {
  enum calendar {
    static let title = "Calendar"
    static func description(_ clinic: String, _ count: Int) -> String {
      "\(clinic) · \(plural(count, "visit", "visits"))"
    }
    static let label = "The diary"
    static let view = "View"
    static func viewName(_ view: CalendarView) -> String {
      switch view {
      case .day: "Day"
      case .week: "Week"
      case .month: "Month"
      }
    }
    static func previous(_ view: CalendarView) -> String {
      switch view {
      case .day: "Previous day"
      case .week: "Previous week"
      case .month: "Previous month"
      }
    }
    static func next(_ view: CalendarView) -> String {
      switch view {
      case .day: "Next day"
      case .week: "Next week"
      case .month: "Next month"
      }
    }
    static let today = "Today"
    static let book = "Book on this day"
    static let clinic = "Clinic"
    static let staff = "Practitioner"
    static let everyone = "Everyone"
    static let allDay = "All day"
    static func events(_ count: Int) -> String { plural(count, "visit", "visits") }
    static func more(_ count: Int) -> String { "\(count) more" }
    static let loading = "Loading the diary"
    static func dayList(_ day: String) -> String { "Visits on \(day)" }
    static func visit(_ time: String, _ patient: String) -> String { "\(time) · \(patient)" }
    static func visitDetail(_ service: String, _ length: String) -> String {
      "\(service) · \(length)"
    }
    static func event(_ patient: String, _ service: String) -> String { "\(patient) · \(service)" }
    static func roomAt(_ room: String, _ clinic: String) -> String { "\(room), \(clinic)" }
    static func cancelled(_ count: Int) -> String {
      plural(count, "cancelled visit", "cancelled visits")
    }
    static let cancelledList = "Cancelled visits"
    static let onlyCancelled = "Every visit on this day was cancelled."
    static let emptyDayTitle = "No visits on this day"
    static let emptyDayBody = "Nothing is booked yet. Free time is waiting."
    static func closedTitle(_ clinic: String) -> String { "\(clinic) is closed on this day" }
    static let closedBody = "Step to another day, or choose another clinic."
    static let emptyFilterTitle = "No visit matches"
    static let emptyFilterBody = "Nobody matches these filters on this day."
    static let emptyWeekTitle = "Nobody is on the rota this week"
    static let emptyWeekBody = "No shifts are published for these days."
    static let rotaLink = "Open the rota"
    static func clockTitle(_ back: Bool, _ day: String) -> String {
      back ? "The clocks go back on \(day)" : "The clocks go forward on \(day)"
    }
    static func clockBody(_ back: Bool, _ at: String, _ hours: String) -> String {
      back
        ? "At \(at) they go back an hour, so that day lasts \(hours). Every visit keeps its clinic time."
        : "At \(at) they go forward an hour, so that day lasts \(hours). Every visit keeps its clinic time."
    }
  }
}
