// The clinics: a weekday's hours and the booked visits they leave outside, rooms added,
// renamed and removed with what refuses each, and services saved and removed.

import Foundation
import PolymorphUI
import XCTest

@testable import LindenDeskKit

@MainActor
final class ClinicsTests: XCTestCase {
  /// A Wednesday morning in December, when the clinics keep Greenwich time.
  private nonisolated static let at = ISO8601DateFormatter().date(from: "2026-12-09T10:10:00Z")!

  private func desk() -> Desk {
    let desk = Desk(file: nil, clock: { Self.at }, loadDelay: .zero)
    desk.signIn("helen")
    return desk
  }

  // MARK: Hours

  func testTheHoursSheetRefusesAnEmptyTimeAndAClosingBeforeItOpens() {
    let words = Words.clinics.hoursDialog.self
    var form = HoursForm(DayHours(open: 480, close: 1110))
    XCTAssertNil(form.error)
    XCTAssertEqual(form.hours, DayHours(open: 480, close: 1110))
    form.to = nil
    XCTAssertEqual(form.error, words.required)
    form.to = 480
    XCTAssertEqual(form.error, words.order)
    form.open = false
    XCTAssertNil(form.error, "a closed day needs no times")
    XCTAssertNil(form.hours)

    let closed = HoursForm(nil)
    XCTAssertFalse(closed.open)
    XCTAssertNotNil(closed.from, "a closed day opens with hours to change")
  }

  func testHoursAreKeptForTheWeekdayAndClosingADayCountsTheVisitsLeftOutside() throws {
    let desk = desk()
    desk.setHours(clinicId: "harbour", weekday: 0, hours: DayHours(open: 600, close: 720))
    XCTAssertEqual(desk.clinic("harbour")?.hours[0], DayHours(open: 600, close: 720))
    XCTAssertEqual(desk.notice?.title, Words.clinics.hoursDialog.saved(desk.format.weekday(0, long: true)))

    let wednesday = 3
    let booked = desk.appointments.filter {
      $0.clinicId == "harbour" && $0.status == .booked && $0.day >= desk.today
        && Days.weekday($0.day) == wednesday
    }.count
    XCTAssertGreaterThan(booked, 0)
    desk.setHours(clinicId: "harbour", weekday: wednesday, hours: nil)
    XCTAssertNil(desk.clinic("harbour")?.hours[wednesday])
    XCTAssertEqual(desk.bookedOutside(clinicId: "harbour", weekday: wednesday), booked)

    desk.setHours(clinicId: "harbour", weekday: wednesday, hours: DayHours(open: 480, close: 600))
    let late = desk.appointments.filter {
      $0.clinicId == "harbour" && $0.status == .booked && $0.day >= desk.today
        && Days.weekday($0.day) == wednesday && $0.end > 600
    }.count
    XCTAssertEqual(desk.bookedOutside(clinicId: "harbour", weekday: wednesday), late)
  }

  // MARK: Rooms

  func testARoomNeedsANameNoOtherRoomThereHas() {
    let desk = desk()
    XCTAssertEqual(desk.addRoom("  ", clinicId: "harbour"), .required)
    XCTAssertEqual(desk.addRoom("room 1", clinicId: "harbour"), .taken)
    let before = desk.clinic("harbour")?.rooms.count ?? 0
    XCTAssertNil(desk.addRoom(" Room 6 ", clinicId: "harbour"))
    let rooms = desk.clinic("harbour")?.rooms ?? []
    XCTAssertEqual(rooms.count, before + 1)
    XCTAssertEqual(rooms.last?.name, "Room 6")
    XCTAssertNil(desk.addRoom("Room 1", clinicId: "mill"), "a name is only taken at its own clinic")
  }

  func testRenamingARoomKeepsItsOwnNameAndRefusesAnother() {
    let desk = desk()
    XCTAssertNil(desk.renameRoom("harbour-1", to: "ROOM 1", clinicId: "harbour"))
    XCTAssertEqual(desk.renameRoom("harbour-1", to: "Room 2", clinicId: "harbour"), .taken)
    XCTAssertEqual(desk.renameRoom("harbour-1", to: "", clinicId: "harbour"), .required)
    XCTAssertNil(desk.renameRoom("harbour-1", to: "Quiet room", clinicId: "harbour"))
    XCTAssertEqual(desk.roomName("harbour", "harbour-1"), "Quiet room")
  }

  func testARoomWithBookedVisitsOrTheLastRoomIsNotRemoved() throws {
    let desk = desk()
    let visit = try XCTUnwrap(
      desk.appointments.first { $0.status == .booked && $0.day >= desk.today })
    let booked = desk.bookedIn(clinicId: visit.clinicId, roomId: visit.roomId)
    XCTAssertGreaterThan(booked, 0)
    XCTAssertEqual(desk.removeRoom(visit.roomId, clinicId: visit.clinicId), .inUse(booked))
    XCTAssertEqual(
      desk.roomWords(.inUse(booked), room: "Room 1"), Words.clinics.roomInUse("Room 1", booked))

    desk.addRoom("Store", clinicId: "harbour")
    let store = try XCTUnwrap(desk.clinic("harbour")?.rooms.last)
    XCTAssertNil(desk.removeRoom(store.id, clinicId: "harbour"))
    XCTAssertFalse(desk.clinic("harbour")?.rooms.contains(store) ?? true)
    desk.undo()
    XCTAssertTrue(desk.clinic("harbour")?.rooms.contains(store) ?? false)

    desk.edit(clinic: "mill") { $0.rooms = [Room(id: "only", name: "Only room")] }
    XCTAssertEqual(desk.removalRefusal(clinicId: "mill", roomId: "only"), .last)
  }

  // MARK: Services

  func testTheServiceSheetNeedsANameNoOtherServiceHasALengthAndAPrice() throws {
    let desk = desk()
    let words = Words.clinics.serviceDialog.self
    var form = ServiceForm(nil)
    form.name = " "
    form.minutes = nil
    form.price = nil
    let errors = desk.serviceErrors(form)
    XCTAssertEqual(errors.name, words.nameRequired)
    XCTAssertEqual(errors.minutes, words.minutesRequired)
    XCTAssertEqual(errors.price, words.priceRequired)

    form.name = "gp CONSULTATION"
    XCTAssertEqual(desk.serviceErrors(form).name, words.nameTaken)

    let gp = try XCTUnwrap(desk.service("gp"))
    let own = ServiceForm(gp)
    XCTAssertEqual(own.price, 45)
    XCTAssertTrue(desk.serviceErrors(own).isEmpty, "a service keeps its own name")
  }

  func testAServiceIsSavedInPenceAndChangedInPlace() throws {
    let desk = desk()
    var form = ServiceForm(nil)
    form.name = "Ear irrigation"
    form.group = .nursing
    form.minutes = 20
    form.price = 37.5
    XCTAssertTrue(desk.saveService(form))
    let added = try XCTUnwrap(desk.services.last)
    XCTAssertEqual(added.name, "Ear irrigation")
    XCTAssertEqual(added.group, .nursing)
    XCTAssertEqual(added.minutes, 20)
    XCTAssertEqual(added.price, 3750)

    var changed = ServiceForm(added)
    changed.minutes = 30
    let count = desk.services.count
    XCTAssertTrue(desk.saveService(changed))
    XCTAssertEqual(desk.services.count, count)
    XCTAssertEqual(desk.service(added.id)?.minutes, 30)

    changed.name = ""
    XCTAssertFalse(desk.saveService(changed))
  }

  func testAServiceABookedVisitUsesIsNotRemovedAndAnotherIsRemovedUntilUndone() throws {
    let desk = desk()
    let used = try XCTUnwrap(
      desk.appointments.first { $0.status == .booked && $0.day >= desk.today }?.serviceId)
    XCTAssertGreaterThan(desk.bookedFor(serviceId: used), 0)
    XCTAssertFalse(desk.removeService(used))
    XCTAssertNotNil(desk.service(used))

    var form = ServiceForm(nil)
    form.name = "Travel advice"
    desk.saveService(form)
    let added = try XCTUnwrap(desk.services.last)
    XCTAssertTrue(desk.removeService(added.id))
    XCTAssertNil(desk.service(added.id))
    XCTAssertEqual(desk.notice?.undoable, true)
    desk.undo()
    XCTAssertNotNil(desk.service(added.id))
  }
}
