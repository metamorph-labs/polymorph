// The calendar's rows: the days a day, a week or a month holds, the visits and shifts in scope,
// why a day has nothing to list, and where each person starts. Insights' deltas are here too,
// since both read the diary over a period.

import Foundation
import PolymorphUI
import XCTest

@testable import LindenDeskKit

@MainActor
final class CalendarTests: XCTestCase {
  /// A Wednesday morning in December, when the clinics keep Greenwich time.
  private nonisolated static let at = ISO8601DateFormatter().date(from: "2026-12-09T10:10:00Z")!

  private func desk(_ account: String = "priya") -> Desk {
    let desk = Desk(file: nil, clock: { Self.at }, loadDelay: .zero)
    desk.signIn(account)
    return desk
  }

  private func rows(_ desk: Desk, _ scope: CalendarScope) -> CalendarRows {
    CalendarRows(scope, diary: desk.diary, firstDay: desk.format.firstDay)
  }

  func testADayListsItsVisitsAtTheClinicEarliestFirst() {
    let desk = desk()
    let scope = CalendarScope(view: .day, day: desk.today, clinicId: "harbour", staffId: nil)
    let rows = rows(desk, scope)
    XCTAssertEqual(rows.days, [desk.today])
    XCTAssertFalse(rows.visits.isEmpty)
    XCTAssertTrue(rows.visits.allSatisfy { $0.day == desk.today && $0.clinicId == "harbour" })
    XCTAssertEqual(rows.visits.map(\.start), rows.visits.map(\.start).sorted())
    XCTAssertEqual(rows.count, rows.dayHeld.count)
    XCTAssertTrue(rows.dayCancelled.allSatisfy { $0.status == .cancelled })
    XCTAssertEqual(rows.dayHeld.count + rows.dayCancelled.count, rows.visits.count)
    XCTAssertNil(rows.dayEmpty)
  }

  func testAWeekStartsOnTheRegionsFirstDayAndAMonthHoldsItsOwnDays() {
    let desk = desk()
    let week = rows(desk, CalendarScope(view: .week, day: desk.today, clinicId: nil, staffId: "ingrid"))
    XCTAssertEqual(week.days.count, 7)
    XCTAssertEqual(Days.weekday(week.days[0]), desk.format.firstDay)
    XCTAssertTrue(week.days.contains(desk.today))
    XCTAssertTrue(week.visits.allSatisfy { $0.staffId == "ingrid" })
    XCTAssertTrue(week.shifts.allSatisfy { $0.staffId == "ingrid" && $0.state == .published })
    XCTAssertFalse(week.weekEmpty)

    let month = rows(desk, CalendarScope(view: .month, day: desk.today, clinicId: nil, staffId: nil))
    XCTAssertEqual(month.days, Days.monthDays(Days.month(of: desk.today)))
    XCTAssertEqual(month.count, month.held.count)
  }

  func testAWeekWithNobodyOnTheRotaIsEmpty() {
    let desk = desk()
    let far = Days.add(desk.today, 240)
    XCTAssertTrue(rows(desk, CalendarScope(view: .week, day: far, clinicId: nil, staffId: nil)).weekEmpty)
  }

  func testAnEmptyDaySaysWhetherTheClinicIsClosedOrThePractitionerHasNothing() {
    let desk = desk()
    let sunday = Days.add(desk.today, 4)
    XCTAssertEqual(Days.weekday(sunday), 0)
    XCTAssertEqual(
      rows(desk, CalendarScope(view: .day, day: sunday, clinicId: "harbour", staffId: nil)).dayEmpty,
      .closed)
    XCTAssertEqual(
      rows(desk, CalendarScope(view: .day, day: desk.today, clinicId: "harbour", staffId: "ben"))
        .dayEmpty,
      .filtered)
    XCTAssertEqual(
      rows(desk, CalendarScope(view: .day, day: Days.add(desk.today, 240), clinicId: nil, staffId: nil))
        .dayEmpty,
      .nothing)
  }

  func testAStepMovesByThePeriodAndAMonthKeepsADayItHas() {
    var scope = CalendarScope(view: .day, day: "2027-01-31", clinicId: nil, staffId: nil)
    XCTAssertEqual(scope.stepped(-1), "2027-01-30")
    scope.view = .week
    XCTAssertEqual(scope.stepped(1), "2027-02-07")
    scope.view = .month
    XCTAssertEqual(scope.stepped(1), "2027-02-28")
    XCTAssertEqual(scope.stepped(-1), "2026-12-31")
    scope.day = "2027-03-05"
    XCTAssertEqual(scope.stepped(-1), "2027-02-05")
  }

  func testAPractitionerStartsOnTheirOwnDayAndTheDeskAtItsClinic() {
    let desk = desk("ingrid")
    let own = CalendarScope.start(today: desk.today, clinicId: desk.clinicId, me: desk.me)
    XCTAssertEqual(own.view, .day)
    XCTAssertEqual(own.staffId, "ingrid")
    XCTAssertNil(own.clinicId)

    let front = CalendarScope.start(today: desk.today, clinicId: "harbour", me: desk.person("priya"))
    XCTAssertEqual(front.clinicId, "harbour")
    XCTAssertNil(front.staffId)
  }

  func testChoosingAClinicLetsGoOfAPractitionerWhoDoesNotWorkThere() {
    let desk = desk()
    let scope = CalendarScope(view: .day, day: desk.today, clinicId: nil, staffId: "ingrid")
    XCTAssertEqual(scope.choosing(clinic: "harbour", staff: desk.staff).staffId, "ingrid")
    XCTAssertNil(scope.choosing(clinic: "mill", staff: desk.staff).staffId)
    XCTAssertEqual(scope.choosing(clinic: nil, staff: desk.staff).staffId, "ingrid")
    XCTAssertEqual(
      CalendarRows.practitioners(desk.staff, clinicId: "northgate").map(\.id),
      ["samir", "kofi", "lucia", "ravi"])
  }

  func testTheScopeKeptForTheSceneIsOnlyTheAccountsOwn() {
    let scope = CalendarScope(view: .week, day: "2027-01-04", clinicId: "mill", staffId: nil)
    let kept = scope.kept(by: "priya")
    XCTAssertEqual(CalendarScope.kept(kept, by: "priya"), scope)
    XCTAssertNil(CalendarScope.kept(kept, by: "owen"))
    XCTAssertNil(CalendarScope.kept("", by: "priya"))
  }

  func testACalendarDateAndADayGoBothWays() {
    let date = CalendarRows.date("2027-03-28", 615)
    XCTAssertEqual(date.hour, 10)
    XCTAssertEqual(date.minute, 15)
    XCTAssertEqual(CalendarRows.day(date), "2027-03-28")
  }

  // MARK: Insights

  func testInsightsComparesAShareWithThePeriodBeforeInWholePoints() {
    let up = InsightsBoard.delta(0.62, 0.55, goodWhenUp: true)
    XCTAssertEqual(up?.value, Words.insights.points(7))
    XCTAssertEqual(up?.direction, .up)
    XCTAssertEqual(up?.positive, true)
    let worse = InsightsBoard.delta(0.08, 0.05, goodWhenUp: false)
    XCTAssertEqual(worse?.direction, .up)
    XCTAssertEqual(worse?.positive, false)
    XCTAssertNil(InsightsBoard.delta(0.501, 0.5, goodWhenUp: true))
  }

  func testInsightsCountsTheWeeksBeforeTodayWithTheHeatInTheRegionsWeekdayOrder() {
    let desk = desk("helen")
    let board = InsightsBoard(
      diary: desk.diary, patients: desk.patients, today: desk.today, days: 28, clinicId: nil,
      firstDay: desk.format.firstDay)
    XCTAssertEqual(board.range.to, Days.add(desk.today, -1))
    XCTAssertGreaterThan(board.now.visits, 0)
    XCTAssertTrue(board.grid.allSatisfy { $0.percent != nil })
    XCTAssertEqual(board.grid.first?.weekday, desk.format.firstDay)
    XCTAssertEqual(
      board.people.map(\.utilisation), board.people.map(\.utilisation).sorted(by: >))
  }
}
