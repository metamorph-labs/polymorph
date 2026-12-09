// What every test starts from: the bundled `data.json`, read from the
// checkout, resolved against a fixed moment in a fixed calendar, so no test
// depends on the day or the time zone it runs in.

import Foundation
import XCTest

@testable import SorrelKit

enum Fixture {
  static var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC") ?? .gmt
    return calendar
  }

  /// Wednesday 9 December 2026, 10:00 UTC: the moment the seed was written against.
  static var clock: MailClock {
    let now = calendar.date(from: DateComponents(year: 2026, month: 12, day: 9, hour: 10)) ?? Date()
    return MailClock(now: now, calendar: calendar)
  }

  static let file: SeedFile = {
    let url = URL(fileURLWithPath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appendingPathComponent("Resources/data.json")
    do {
      return try SeedFile.decode(Data(contentsOf: url), clock: clock)
    } catch {
      fatalError("data.json does not decode: \(error)")
    }
  }()

  /// A store signed in as Maya, with no waits and nothing stored.
  @MainActor static func store(_ persona: String = "maya", storage: URL? = nil) -> MailStore {
    let store = MailStore(file: file, clock: clock, storage: storage, pace: .none)
    store.signIn(persona)
    return store
  }

  static func temporaryFile() -> URL {
    FileManager.default.temporaryDirectory
      .appendingPathComponent("sorrel-\(UUID().uuidString)/mailbox.json")
  }
}
