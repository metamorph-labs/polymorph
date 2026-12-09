// The words of the rota and of its shift sheet (`apps/scheduler/src/words.ts`: `rota`). The web
// draws a month as a table of people by day; a phone lists each day's shifts, so the words that
// name a table's cells are left out, and a few are added for the day lists, the publish
// confirmation and a practitioner's own empty month.

import Foundation

extension Words {
  enum rota {
    static let title = "Rota"
    static func description(_ month: String, _ clinic: String) -> String { "\(month) at \(clinic)" }
    static func ownDescription(_ month: String) -> String { "Your shifts in \(month)" }
    static let month = "Month"
    static let previous = "Previous month"
    static let next = "Next month"
    static let thisMonth = "This month"
    static let clinic = "Clinic"
    static let person = "Person"
    static let everyone = "Everyone"
    static func state(_ state: MonthState) -> String {
      switch state {
      case .empty: "Not started"
      case .draft: "Draft"
      case .published: "Published"
      case .changed: "Unpublished changes"
      }
    }
    static func stateHelp(_ state: MonthState, _ changes: Int) -> String {
      switch state {
      case .empty: "Nothing is planned for this month yet."
      case .draft: "Staff cannot see this month until it is published."
      case .published: "Staff see this rota, and booking follows it."
      case .changed:
        "\(plural(changes, "change is", "changes are")) waiting. Staff still see the rota as it was published."
      }
    }
    static let publish = "Publish"
    static func publishTitle(_ month: String) -> String { "Publish the rota for \(month)?" }
    static func publishBody(_ changes: Int) -> String {
      "\(plural(changes, "change goes", "changes go")) to every member of staff at once, and booking follows the new rota."
    }
    static let publishConfirm = "Publish the rota"
    static let publishCancel = "Not yet"
    static func published(_ month: String) -> String { "The rota for \(month) is published" }
    static let more = "More for this month"
    static let discard = "Discard changes"
    static func discardTitle(_ month: String) -> String { "Discard the changes to \(month)?" }
    static func discardBody(_ count: Int) -> String {
      "\(plural(count, "unpublished change is", "unpublished changes are")) thrown away. The published rota stays."
    }
    static let discardConfirm = "Discard changes"
    static let discardCancel = "Keep them"
    static func discarded(_ month: String) -> String { "Changes to \(month) are discarded" }
    static func copy(_ month: String) -> String { "Copy the pattern from \(month)" }
    static func copied(_ count: Int, _ month: String) -> String {
      "\(plural(count, "draft shift", "draft shifts")) copied from \(month)"
    }
    static func nothingToCopy(_ month: String) -> String {
      "\(month) has no published shifts to copy."
    }
    static func emptyTitle(_ month: String) -> String { "No rota for \(month) yet" }
    static let emptyBody = "Start from last month’s pattern, then change what differs."
    static let emptyBodyStaff = "The practice manager has not published this month."
    static func ownEmptyTitle(_ month: String) -> String { "No shifts for you in \(month)" }
    static let ownEmptyBody = "The practice manager has not put you on the rota this month."
    static func week(_ first: String, _ last: String) -> String { "\(first) – \(last)" }
    static func dayShifts(_ day: String) -> String { "Shifts on \(day)" }
    static let leave = "Leave"
    static let off = "Off"
    static let closed = "Closed"
    static let nobody = "Nobody is on"
    static let noShifts = "No shifts this week"
    static let draft = "Draft"
    static let going = "Being removed"
    static func at(_ clinic: String) -> String { "at \(clinic)" }
    static func add(_ day: String) -> String { "Add to the rota on \(day)" }
    static func hoursTitle(_ month: String) -> String { "Hours in \(month)" }
    static let hoursHelp =
      "Planned hours against contracted hours for the month. A shift of six hours or more loses an hour for the break. Drafts are counted."
    static let ownHoursHelp =
      "Your published hours against your contract for the month. A shift of six hours or more loses an hour for the break."
    static func hoursLabel(_ person: String) -> String { "\(person), planned hours" }
    static func hoursText(_ person: String, _ planned: Double, _ contract: Int) -> String {
      "\(person): \(hours(planned)) of \(contract) h"
    }
    static let hoursOver = "Over contracted hours"
    static let hoursFar = "Far over contracted hours"

    /// Hours as a person writes them: "120", or "120.5".
    static func hours(_ value: Double) -> String {
      value == value.rounded() ? String(Int(value)) : String(format: "%.1f", value)
    }

    enum dialog {
      static func addTitle(_ person: String) -> String { "Add to \(person)'s rota" }
      static let addTitleNobody = "Add to the rota"
      static func editTitle(_ person: String) -> String { "Change \(person)'s rota" }
      static let errorsTitle = "The rota cannot take this yet"
      static let person = "Person"
      static let personRequired = "Choose whose rota this goes on."
      static let day = "Day"
      static let dayRequired = "Choose the day."
      static let kind = "What is it?"
      static let shift = "A shift"
      static let leave = "Leave for the day"
      static let clinic = "Clinic"
      static let start = "Starts"
      static let end = "Ends"
      static let timeRequired = "Enter when the shift starts and ends."
      static let order = "The shift has to end after it starts."
      static func closed(_ clinic: String) -> String { "\(clinic) is closed that day." }
      static func outside(_ clinic: String, _ open: String, _ close: String) -> String {
        "\(clinic) is open \(open) to \(close) that day. Keep the shift inside those hours."
      }
      static func overlap(_ what: String) -> String { "They already have \(what) that day." }
      static func overlapShift(_ span: String) -> String { "a shift, \(span)," }
      static let overlapLeave = "leave"
      static func uncovered(_ count: Int) -> String {
        "\(plural(count, "booked visit", "booked visits")) would be left without them. Move those visits before you publish."
      }
      static let save = "Save as draft"
      static let remove = "Remove"
      static let cancel = "Cancel"
      static let saved = "Saved as a draft"
      static let removed = "Removed in the draft"
      static let missing = "This shift is no longer on the rota. It may have been removed, discarded or undone."
    }
  }
}
