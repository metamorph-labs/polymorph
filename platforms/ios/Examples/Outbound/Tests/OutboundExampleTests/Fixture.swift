// What every test starts from: the bundled `data.json`, read from the
// checkout, and an app launched on a fixed day in a fixed calendar, so no
// test depends on the day or the time zone it runs in.

import Foundation
import PolymorphUI
import XCTest

@testable import OutboundExample

enum Fixture {
  static let data: TripData = {
    let file = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    do {
      return try TripData.decode(Data(contentsOf: file))
    } catch {
      fatalError("data.json does not decode: \(error)")
    }
  }()

  static var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC") ?? .gmt
    return calendar
  }

  /// A clock whose today is 10 March 2031.
  static var clock: Clock {
    let now = calendar.date(from: DateComponents(year: 2031, month: 3, day: 10, hour: 14)) ?? Date()
    return Clock(now: now, calendar: calendar)
  }

  @MainActor static func app() -> AppModel {
    AppModel(data: data, clock: clock)
  }

  static func date(_ day: Int) -> PMCalendarDate {
    clock.calendarDate(inDays: day)
  }
}
