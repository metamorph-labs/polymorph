// The words of the clinics page and of its service sheet (`apps/scheduler/src/words.ts`:
// `clinics`). The web's tables are lists here, so the words that head a table's columns are
// left out, and a few are added for removing a room, which a phone confirms.

import Foundation

extension Words {
  enum clinics {
    static let nav = "Clinics"
    static let readOnly = "Only the practice manager changes a clinic’s hours, services and rooms."
    static let hours = "Opening hours"
    static let services = "Services"
    static let rooms = "Rooms"
    static let hoursHelp = "Booking refuses a time outside these hours."
    static func open(_ from: String, _ to: String) -> String { "\(from) to \(to)" }
    static let closed = "Closed"
    static let change = "Change"
    static func changeLabel(_ weekday: String) -> String { "Change \(weekday)'s hours" }
    static func outside(_ count: Int, _ weekday: String) -> String {
      "\(plural(count, "booked visit falls", "booked visits fall")) outside the hours on a \(weekday). Move them from the calendar."
    }

    enum hoursDialog {
      static func title(_ weekday: String, _ clinic: String) -> String { "\(weekday) at \(clinic)" }
      static let isOpen = "Open on this day"
      static let opens = "Opens"
      static let closes = "Closes"
      static let required = "Enter when the clinic opens and closes."
      static let order = "The clinic has to close after it opens."
      static let save = "Save hours"
      static func saved(_ weekday: String) -> String { "\(weekday)'s hours are saved" }
    }

    static let servicesHelp = "Offered at every clinic that has a practitioner for them."
    static let servicesList = "Services, with how long each takes and what it costs"
    static func serviceDetail(_ group: String, _ length: String, _ who: String) -> String {
      "\(group) · \(length) · \(who)"
    }
    static let nobody = "Nobody here"
    static func people(_ count: Int) -> String { "\(plural(count, "person", "people")) here" }
    static let addService = "Add a service"

    enum serviceDialog {
      static let addTitle = "Add a service"
      static func editTitle(_ name: String) -> String { "Edit \(name)" }
      static let errorsTitle = "The service cannot be saved yet"
      static let name = "Name"
      static let nameRequired = "Give the service a name."
      static let nameTaken = "Another service already has this name."
      static let group = "Kind"
      static let minutes = "Length"
      static let minutesHelp = "Between 5 minutes and 3 hours."
      static let minutesRequired = "Enter how long it takes."
      static let price = "Price"
      static let priceHelp = "In pounds. Enter 0 if it is free."
      static let priceRequired = "Enter the price."
      static let pricePrefix = "£"
      static let save = "Save service"
      static let cancel = "Cancel"
      static func saved(_ name: String) -> String { "\(name) is saved" }
      static let remove = "Remove"
      static func removeTitle(_ name: String) -> String { "Remove \(name)?" }
      static let removeBody =
        "It goes from the list at every clinic. Visits already seen show it as a removed service."
      static let removeConfirm = "Remove the service"
      static let removeCancel = "Keep it"
      static func removed(_ name: String) -> String { "\(name) is removed" }
      static func inUse(_ count: Int) -> String {
        "\(plural(count, "booked visit uses", "booked visits use")) this service, so it cannot be removed yet."
      }
      static let missing = "This service is no longer offered. It may have been removed or undone."
    }

    static let roomsHelp = "A visit is given a free room when it is booked."
    static let roomsList = "Rooms at this clinic"
    static func roomName(_ name: String) -> String { "Name of \(name)" }
    static func roomVisits(_ count: Int) -> String {
      count == 0 ? "No booked visits" : "\(plural(count, "booked visit", "booked visits"))"
    }
    static func removeRoom(_ name: String) -> String { "Remove \(name)" }
    static func removeRoomTitle(_ name: String) -> String { "Remove \(name)?" }
    static let removeRoomBody = "Visits already seen there will show no room."
    static let removeRoomConfirm = "Remove the room"
    static let removeRoomCancel = "Keep it"
    static func roomInUse(_ name: String, _ count: Int) -> String {
      "\(name) has \(plural(count, "booked visit", "booked visits")). Move them before removing the room."
    }
    static let lastRoom = "A clinic needs at least one room."
    static func roomRemoved(_ name: String) -> String { "\(name) is removed" }
    static let newRoom = "New room"
    static let newRoomPlaceholder = "Room 5"
    static let newRoomRequired = "Give the room a name."
    static let newRoomTaken = "A room here already has this name."
    static let addRoom = "Add room"
    static func roomAdded(_ name: String) -> String { "\(name) is added" }
  }
}
