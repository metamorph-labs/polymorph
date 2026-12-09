// The words of Insights, the manager's figures (`apps/scheduler/src/words.ts`: `insights`).

import Foundation

extension Words {
  enum insights {
    static func points(_ count: Int) -> String { count == 1 ? "1 pt" : "\(count) pts" }
    static let title = "Insights"
    static func description(_ range: String, _ clinic: String) -> String { "\(range) · \(clinic)" }
    static let range = "Period"
    static func rangeName(_ days: Int) -> String { days == 56 ? "Last 8 weeks" : "Last 4 weeks" }
    static func rangeText(_ from: String, _ to: String) -> String { "\(from) to \(to)" }
    static let clinic = "Clinic"
    static let utilisation = "Time used"
    static let utilisationHelp = "Booked time over time on the rota"
    static let visits = "Visits"
    static let visitsHelp = "Kept or missed, not cancelled"
    static let noShows = "No-shows"
    static func noShowsHelp(_ count: Int) -> String { plural(count, "missed visit", "missed visits") }
    static let cancelled = "Cancelled"
    static func cancelledHelp(_ count: Int) -> String {
      plural(count, "cancelled visit", "cancelled visits")
    }
    static let heatTitle = "How full each hour is"
    static let heatLabel = "Share of rota time booked, by weekday and hour of the day"
    static let heatHour = "Hour"
    static let heatWeekday = "Weekday"
    static let heatHelp = "Darker is fuller. An hour with nobody on the rota is left out."
    static let heatEmpty = "Nobody was on the rota in this period."
    static let peopleTitle = "Each practitioner"
    static let peopleHelp = "Booked time over rota time, fullest first."
    static func peopleText(_ percent: String, _ visits: Int, _ missed: Int) -> String {
      "\(percent) used · \(plural(visits, "visit", "visits")) · \(missed) missed"
    }
    static let peopleNone = "Nobody worked here in this period."
    static let peopleChart = "Visits by practitioner"
    static let peopleKept = "Kept"
    static let peopleMissed = "Missed"
    static let peopleName = "Practitioner"
    static let peopleAxis = "Visits"
    static let weeksTitle = "No-shows week by week"
    static let weeksLabel = "Share of visits missed in each week"
    static let weeksSeries = "Missed"
    static let weeksWeek = "Week starting"
    static let weeksAxis = "Visits missed"
    static let weeksTarget = "Target: under 5%"
    static let missedTitle = "Who misses most"
    static let missedTable = "Patients with the most missed visits"
    static let missedPatient = "Patient"
    static let missedCount = "Missed"
    static let missedPhone = "Phone"
    static func missedOf(_ missed: Int, _ visits: Int) -> String { "\(missed) of \(visits)" }
    static let missedNone = "Nobody missed a visit in this period."
  }
}
