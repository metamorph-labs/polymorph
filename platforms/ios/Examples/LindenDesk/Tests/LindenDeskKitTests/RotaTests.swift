// The rota: a change is a draft beside the published rota until the month is published,
// discarding throws the drafts away, copying fills an empty month from the month before, and
// the shift sheet refuses a shift the rules refuse, in the words it shows.

import Foundation
import PolymorphUI
import XCTest

@testable import LindenDeskKit

@MainActor
final class RotaTests: XCTestCase {
  /// A Wednesday morning in December, when the clinics keep Greenwich time.
  private nonisolated static let at = ISO8601DateFormatter().date(from: "2026-12-09T10:10:00Z")!
  /// A Monday in the published month after this one, with nobody on leave at Harbour Street but
  /// Tomas.
  private nonisolated static let monday = "2027-01-04"

  private func desk(_ account: String = "helen") -> Desk {
    let desk = Desk(file: nil, clock: { Self.at }, loadDelay: .zero)
    desk.signIn(account)
    return desk
  }

  private func shift(
    _ id: String, day: String = monday, start: Int = 540, end: Int = 1020,
    state: ShiftState = .published
  ) -> Shift {
    Shift(
      id: id, staffId: "ingrid", clinicId: "harbour", day: day, start: start, end: end,
      kind: .shift, state: state)
  }

  // MARK: The changes

  func testChangingAPublishedShiftKeepsItGoingBesideItsDraft() {
    var changed = shift("a")
    changed.start = 600
    let shifts = RotaChanges.save([shift("a")], changed)
    XCTAssertEqual(shifts.count, 2)
    XCTAssertEqual(shifts[0].id, "a")
    XCTAssertEqual(shifts[0].removed, true)
    XCTAssertEqual(shifts[0].state, .published)
    XCTAssertEqual(shifts[1].id, "a~")
    XCTAssertEqual(shifts[1].state, .draft)
    XCTAssertEqual(shifts[1].start, 600)
    let status = RotaRules.status(shifts, month: "2027-01")
    XCTAssertEqual(status.state, .changed)
    XCTAssertEqual(status.changes, 2)
  }

  func testChangingADraftReplacesIt() {
    var changed = shift("d", state: .draft)
    changed.end = 900
    let shifts = RotaChanges.save([shift("d", state: .draft)], changed)
    XCTAssertEqual(shifts.map(\.id), ["d"])
    XCTAssertEqual(shifts[0].end, 900)
  }

  func testRemovingADraftTakesItAwayAndRemovingAPublishedShiftMarksItGoing() {
    let shifts = [shift("p"), shift("d", day: "2027-01-05", state: .draft)]
    XCTAssertEqual(RotaChanges.remove(shifts, "d").map(\.id), ["p"])
    let marked = RotaChanges.remove(shifts, "p")
    XCTAssertEqual(marked.map(\.id), ["p", "d"])
    XCTAssertEqual(marked[0].removed, true)
  }

  func testPublishingAMonthKeepsItsDraftsAndDropsWhatIsGoing() {
    var changed = shift("a")
    changed.start = 600
    let elsewhere = shift("b", day: "2027-02-01", state: .draft)
    let shifts = RotaChanges.save([shift("a"), elsewhere], changed)
    let published = RotaChanges.publish(shifts, month: "2027-01")
    XCTAssertEqual(published.map(\.id), ["b", "a~"])
    XCTAssertEqual(published[1].state, .published)
    XCTAssertEqual(published[0].state, .draft, "another month's draft stays a draft")
    XCTAssertEqual(RotaRules.status(published, month: "2027-01").state, .published)
  }

  func testDiscardingAMonthDropsItsDraftsAndKeepsWhatWasGoing() {
    var changed = shift("a")
    changed.start = 600
    let added = shift("n", day: "2027-01-05", state: .draft)
    let shifts = RotaChanges.save([shift("a"), added], changed)
    let discarded = RotaChanges.discard(shifts, month: "2027-01")
    XCTAssertEqual(discarded.map(\.id), ["a"])
    XCTAssertNil(discarded[0].removed)
    XCTAssertEqual(discarded[0].start, 540)
  }

  // MARK: The desk

  func testPublishingTheDraftMonthCanBeUndone() {
    let desk = desk()
    let month = Days.addMonths(Days.month(of: desk.today), 2)
    XCTAssertEqual(RotaRules.status(desk.shifts, month: month).state, .draft)
    desk.publish(month: month)
    XCTAssertEqual(RotaRules.status(desk.shifts, month: month).state, .published)
    XCTAssertEqual(desk.notice?.undoable, true)
    desk.undo()
    XCTAssertEqual(RotaRules.status(desk.shifts, month: month).state, .draft)
  }

  func testDiscardingThenCopyingFillsTheMonthFromTheMonthBefore() throws {
    let desk = desk()
    let month = Days.addMonths(Days.month(of: desk.today), 2)
    desk.discard(month: month)
    XCTAssertEqual(RotaRules.status(desk.shifts, month: month).state, .empty)

    let copied = desk.copyMonth(into: month, clinicId: "harbour")
    XCTAssertGreaterThan(copied, 0)
    let status = RotaRules.status(desk.shifts, month: month, clinicId: "harbour")
    XCTAssertEqual(status.state, .draft)
    XCTAssertEqual(status.changes, copied)
    XCTAssertEqual(
      RotaRules.status(desk.shifts, month: month, clinicId: "mill").state, .empty,
      "a copy at one clinic leaves the others alone")
    XCTAssertTrue(desk.shifts.filter { Days.month(of: $0.day) == month }.allSatisfy { $0.kind == .shift })

    XCTAssertEqual(desk.copyMonth(into: month, clinicId: "harbour"), 0)
    XCTAssertEqual(desk.notice?.tone, .warning)
  }

  func testCopyingAMonthWithNothingPublishedBeforeItCopiesNothing() {
    let desk = desk()
    let far = Days.addMonths(Days.month(of: desk.today), 6)
    XCTAssertEqual(desk.copyMonth(into: far, clinicId: nil), 0)
    XCTAssertEqual(
      desk.notice?.title, Words.rota.nothingToCopy(desk.format.month(Days.addMonths(far, -1))))
  }

  func testSavingAShiftIsADraftTheDeskDoesNotReadUntilItIsPublished() throws {
    let desk = desk()
    let old = try XCTUnwrap(desk.shift("s-ingrid-\(Self.monday)"))
    var later = old
    later.start = 660
    desk.saveShift(later)
    XCTAssertEqual(desk.notice?.title, Words.rota.dialog.saved)
    XCTAssertEqual(desk.readableShifts.filter { $0.staffId == "ingrid" && $0.day == Self.monday }.count, 2)

    desk.signIn("ingrid")
    let read = desk.readableShifts.filter { $0.staffId == "ingrid" && $0.day == Self.monday }
    XCTAssertEqual(read.map(\.id), [old.id])
    XCTAssertEqual(read.first?.start, old.start)
    XCTAssertNil(read.first?.removed, "the person reads the shift they will work until the change is published")

    desk.signIn("helen")
    desk.publish(month: "2027-01")
    desk.signIn("ingrid")
    let after = desk.readableShifts.filter { $0.staffId == "ingrid" && $0.day == Self.monday }
    XCTAssertEqual(after.map(\.start), [660])
  }

  func testRemovingAShiftCanBeUndone() {
    let desk = desk()
    let id = "s-ingrid-\(Self.monday)"
    desk.removeShift(id)
    XCTAssertEqual(desk.shift(id)?.removed, true)
    desk.undo()
    XCTAssertNil(desk.shift(id)?.removed)
  }

  // MARK: The sheet

  func testANewShiftStartsAtAClinicThePersonWorksAtForItsHours() {
    let desk = desk()
    let form = ShiftForm(
      id: "new", day: Self.monday, staffId: "ingrid", clinicId: "mill", staff: desk.staff,
      clinics: desk.clinics)
    XCTAssertEqual(form.clinicId, "harbour")
    XCTAssertEqual(form.start, 480)
    XCTAssertEqual(form.end, 1110)

    var leave = form
    leave.kind = .leave
    XCTAssertEqual(leave.shift?.start, 0)
    XCTAssertEqual(leave.shift?.end, 0)
    XCTAssertEqual(leave.shift?.state, .draft)
  }

  func testChoosingSomeoneWhoDoesNotWorkAtTheClinicMovesTheShiftToTheirs() {
    let desk = desk()
    var form = ShiftForm(
      id: "new", day: Self.monday, staffId: nil, clinicId: "harbour", staff: desk.staff,
      clinics: desk.clinics)
    form.choose(person: desk.person("ben"))
    XCTAssertEqual(form.staffId, "ben")
    XCTAssertEqual(form.clinicId, "mill")
  }

  func testTheSheetRefusesWhatTheRotaRulesRefuse() {
    let desk = desk()
    let words = Words.rota.dialog.self
    let harbour = "Harbour Street"
    var form = ShiftForm(
      id: "new", day: Self.monday, staffId: nil, clinicId: "harbour", staff: desk.staff,
      clinics: desk.clinics)
    XCTAssertEqual(desk.shiftErrors(form).person, words.personRequired)

    form.staffId = "maeve"
    form.start = 600
    form.end = 540
    XCTAssertEqual(desk.shiftErrors(form).time, words.order)

    form.day = "2027-01-03"
    form.start = 540
    form.end = 600
    XCTAssertEqual(desk.shiftErrors(form).day, words.closed(harbour), "Harbour Street keeps Sunday closed")

    form.day = Self.monday
    form.start = 420
    XCTAssertEqual(
      desk.shiftErrors(form).time,
      words.outside(harbour, desk.format.time(480), desk.format.time(1110)))

    form.start = nil
    XCTAssertEqual(desk.shiftErrors(form).time, words.timeRequired)

    form.staffId = "ingrid"
    form.start = 600
    form.end = 700
    XCTAssertEqual(
      desk.shiftErrors(form).day, words.overlap(words.overlapShift(desk.format.span(630, 480))))

    form.kind = .leave
    XCTAssertEqual(
      desk.shiftErrors(form).day, words.overlap(words.overlapShift(desk.format.span(630, 480))),
      "leave on a working day overlaps the shift")
  }

  func testAShiftChangedInPlaceDoesNotOverlapItself() throws {
    let desk = desk()
    let old = try XCTUnwrap(desk.shift("s-ingrid-\(Self.monday)"))
    var form = ShiftForm(old)
    form.end = 1080
    XCTAssertTrue(desk.shiftErrors(form).isEmpty)
    desk.saveShift(try XCTUnwrap(form.shift))
    var again = ShiftForm(try XCTUnwrap(desk.shift("\(old.id)~")))
    again.end = 1020
    XCTAssertTrue(desk.shiftErrors(again).isEmpty, "the draft does not overlap the shift it replaces")
  }

  func testLeaveOnADayWithBookedVisitsWarnsOfThem() throws {
    let desk = desk()
    let visit = try XCTUnwrap(
      desk.appointments.first {
        $0.status == .booked && $0.day > desk.today && desk.person($0.staffId)?.role == .practitioner
      })
    let worked = try XCTUnwrap(
      desk.shifts.first {
        $0.staffId == visit.staffId && $0.day == visit.day && $0.kind == .shift
          && $0.state == .published
      })
    let booked = desk.appointments.filter {
      $0.staffId == visit.staffId && $0.day == visit.day && $0.status == .booked
    }.count
    var form = ShiftForm(worked)
    XCTAssertEqual(desk.uncoveredVisits(form), 0)
    form.kind = .leave
    XCTAssertEqual(desk.uncoveredVisits(form), booked)
  }
}

extension Desk {
  fileprivate func shift(_ id: String) -> Shift? { shifts.first { $0.id == id } }
}
