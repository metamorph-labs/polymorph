// The Swift seed against the web seed: `parity.json` is the web app's world on
// a fixed day and minute (`scripts/seed.mjs`), and the port must build the
// same records from the same lists.

import Foundation
import XCTest

@testable import LindenDeskKit

final class SeedTests: XCTestCase {
  struct Parity: Decodable {
    struct Counts: Decodable {
      var patients: Int
      var shifts: Int
      var appointments: Int
      var cancelled: Int
      var noShows: Int
    }

    var today: String
    var minute: Int
    var counts: Counts
    var patients: [Patient]
    var appointments: [Appointment]
    var todays: [String]
  }

  private func parity() throws -> Parity {
    let url = try XCTUnwrap(Bundle.module.url(forResource: "parity", withExtension: "json"))
    return try JSONDecoder().decode(Parity.self, from: Data(contentsOf: url))
  }

  func testTheSwiftSeedBuildsTheWebSeedsWorld() throws {
    let web = try parity()
    let world = Seed.build(today: web.today, minute: web.minute, lists: .bundled())
    XCTAssertEqual(world.patients.count, web.counts.patients)
    XCTAssertEqual(world.shifts.count, web.counts.shifts)
    XCTAssertEqual(world.appointments.count, web.counts.appointments)
    XCTAssertEqual(world.appointments.filter { $0.status == .cancelled }.count, web.counts.cancelled)
    XCTAssertEqual(world.appointments.filter { $0.status == .noShow }.count, web.counts.noShows)
    for patient in web.patients {
      XCTAssertEqual(world.patients.first { $0.id == patient.id }, patient)
    }
    for visit in web.appointments {
      XCTAssertEqual(world.appointments.first { $0.id == visit.id }, visit)
    }
    let todays = world.appointments.filter { $0.day == web.today }
      .map { "\($0.id) \($0.staffId) \($0.start) \($0.status.rawValue)" }
    XCTAssertEqual(todays, web.todays)
  }

  func testDaysCountWholeDaysAcrossAClockChange() {
    XCTAssertEqual(Days.add("2026-03-28", 1), "2026-03-29")
    XCTAssertEqual(Days.weekday("2026-12-09"), 3)
    XCTAssertEqual(Days.length("2026-03-29"), 1380)
    XCTAssertEqual(Days.length("2026-10-25"), 1500)
    XCTAssertEqual(Days.clockChange("2026-10-25")?.back, true)
    XCTAssertNil(Days.clockChange("2026-12-09"))
    XCTAssertEqual(Days.monthWeeks("2026-12", first: 1).count, 5)
    XCTAssertEqual(Days.age(born: "2000-12-10", on: "2026-12-09"), 25)
  }
}
