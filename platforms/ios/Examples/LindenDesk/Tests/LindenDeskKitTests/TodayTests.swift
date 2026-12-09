// Today's figures and a visit's changes, on the fixed day the seed is held to.

import XCTest

@testable import LindenDeskKit

@MainActor
final class TodayTests: XCTestCase {
  /// Wednesday 9 December 2026, 10:15 in London.
  private func desk(_ account: String = "priya", on day: String = "2026-12-09") -> Desk {
    let date = Days.instant(day, 615)
    let desk = Desk(file: nil, clock: { date }, loadDelay: .zero)
    desk.signIn(account)
    return desk
  }

  func testTheDeskSeesItsClinicByPractitionerWithItsNumbers() {
    let desk = desk()
    let model = desk.todayModel(groupBy: .staff)
    XCTAssertEqual(model.dayShows, .columns)
    XCTAssertTrue(model.forDesk)
    XCTAssertTrue(model.canBook)
    XCTAssertEqual(model.title, "Good morning, Priya")
    XCTAssertEqual(model.stats.count, 4)
    let held = Schedule.visits(desk.diary.on(desk.today), on: desk.today, at: desk.clinicId)
      .filter(\.holdsTime)
    XCTAssertEqual(model.stats[0].value, String(held.count))
    XCTAssertFalse(model.columns.isEmpty)
    XCTAssertTrue(model.columns.allSatisfy(\.hasStaff))
    XCTAssertLessThanOrEqual(model.arrivals.count, 6)
  }

  func testByRoomEachCardIsARoom() {
    let desk = desk()
    let model = desk.todayModel(groupBy: .room)
    let rooms = desk.clinic(desk.clinicId)?.rooms.map(\.name) ?? []
    XCTAssertEqual(model.columns.map(\.title), rooms)
    XCTAssertFalse(model.columns.flatMap(\.rows).contains(where: \.bookable))
  }

  func testAPractitionerSeesTheirOwnDayAndNoBooking() {
    let desk = desk("tomas")
    let model = desk.todayModel(groupBy: .staff)
    XCTAssertFalse(model.forDesk)
    XCTAssertFalse(model.canBook)
    XCTAssertFalse(model.showClinic)
    XCTAssertTrue(model.columns.allSatisfy { $0.title == desk.me?.name })
    XCTAssertFalse(model.columns.flatMap(\.rows).contains(where: \.bookable))
  }

  func testAClosedClinicSaysSo() throws {
    // Sunday 13 December 2026.
    let desk = desk(on: "2026-12-13")
    let closed = try XCTUnwrap(desk.clinics.first { Schedule.hours($0, on: desk.today) == nil })
    desk.setPrefs { $0.clinicId = closed.id }
    XCTAssertEqual(desk.todayModel(groupBy: .staff).dayShows, .closed)
  }

  func testAFreeGapBooksFromItsFirstMinuteWithItsPractitioner() throws {
    let desk = desk()
    let gap = try XCTUnwrap(desk.todayModel(groupBy: .staff).columns.flatMap(\.rows).first(where: \.bookable))
    desk.bookGap(gap.id)
    let draft = try XCTUnwrap(desk.bookingDraft)
    XCTAssertTrue(draft.own)
    XCTAssertEqual(draft.day, desk.today)
    XCTAssertEqual(draft.ownStart.map { $0 % 5 }, 0)
    XCTAssertGreaterThanOrEqual(draft.ownStart ?? 0, desk.now.minute)
    XCTAssertEqual(desk.router.sheet, .book)
  }

  func testCheckingInIsUndone() throws {
    let desk = desk()
    let arrival = try XCTUnwrap(desk.todayModel(groupBy: .staff).arrivals.first)
    desk.setStatus(arrival.id, .arrived)
    XCTAssertEqual(desk.visit(arrival.id)?.status, .arrived)
    XCTAssertEqual(desk.visit(arrival.id)?.history.last?.kind, .arrived)
    desk.undo()
    XCTAssertEqual(desk.visit(arrival.id)?.status, .booked)
  }

  func testCancellingAndPuttingBack() throws {
    let desk = desk()
    let visit = try XCTUnwrap(
      desk.appointments.first { $0.status == .booked && $0.day > desk.today })
    XCTAssertFalse(CancelForm().isValid)
    XCTAssertEqual(CancelForm(reason: .other).noteError, Words.cancelVisit.noteRequired)
    XCTAssertTrue(CancelForm(reason: .patient).isValid)
    desk.cancel(visit.id, reason: .patient, note: "")
    XCTAssertEqual(desk.visit(visit.id)?.status, .cancelled)
    XCTAssertTrue(desk.canRestore(try XCTUnwrap(desk.visit(visit.id))))
    XCTAssertTrue(desk.restore(visit.id))
    XCTAssertEqual(desk.visit(visit.id)?.status, .booked)
  }

  func testOfferingAFreedTimeBooksItAndTakesThemOffTheList() throws {
    let desk = desk()
    let pair = desk.appointments.lazy
      .filter { $0.status == .booked && $0.day > desk.today }
      .compactMap { visit -> (Appointment, WaitlistEntry)? in
        var freed = visit
        freed.status = .cancelled
        return desk.waiters(for: freed).first.map { (visit, $0) }
      }
      .first
    let (visit, entry) = try XCTUnwrap(pair)
    desk.cancel(visit.id, reason: .patient, note: "")
    let freed = try XCTUnwrap(desk.visit(visit.id))
    XCTAssertTrue(desk.offer(freed, to: entry))
    XCTAssertNil(desk.entry(entry.id))
    XCTAssertTrue(
      desk.appointments.contains {
        $0.patientId == entry.patientId && $0.day == freed.day && $0.start == freed.start
      })
  }

  func testAMoveIsCheckedAndNamesWhereItWasMovedFrom() throws {
    let desk = desk()
    let visit = try XCTUnwrap(
      desk.appointments.first { $0.status == .booked && $0.day > desk.today })
    var form = MoveForm(visit, today: desk.today)
    XCTAssertEqual(desk.moveErrors(form, for: visit).time, Words.move.same)
    let slot = try XCTUnwrap(desk.moveSuggestions(form, for: visit).first)
    form.day = slot.day
    form.start = slot.start
    form.staffId = slot.staffId
    XCTAssertNil(desk.moveErrors(form, for: visit).day)
    XCTAssertNil(desk.moveErrors(form, for: visit).time)
    desk.move(visit.id, day: slot.day, start: slot.start, staffId: slot.staffId)
    let moved = try XCTUnwrap(desk.visit(visit.id))
    XCTAssertEqual(moved.day, slot.day)
    XCTAssertEqual(moved.start, slot.start)
    XCTAssertEqual(moved.history.last?.kind, .moved)
  }
}
