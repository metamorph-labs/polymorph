// The seed and the rules Fennel keeps: offsets resolved against today, the
// web's password digest, totals, late invoices, the month's numbers and plans.

import XCTest

@testable import FennelKit

final class LogicTests: XCTestCase {
  func testTheSeedResolvesAgainstToday() {
    let account = Fixture.catalog.demoAccount(now: Fixture.moment)
    XCTAssertEqual(account.name, "Marta Osei")
    XCTAssertEqual(account.clients.count, 14)
    XCTAssertEqual(account.invoices.count, 90)
    let today = Day.of(Fixture.moment)
    XCTAssertTrue(account.invoices.allSatisfy { $0.issued <= today })
    XCTAssertEqual(account.invoices.last?.status, .draft)
    XCTAssertTrue(account.receipts.allSatisfy { $0.id == "rc-\(Day.of($0.at))" })
  }

  func testTheDigestMatchesTheWebs() {
    let account = Fixture.catalog.demoAccount(now: Fixture.moment)
    XCTAssertEqual(Password.digest(Fixture.catalog.demoPassword), account.secret)
  }

  func testPasswordStrength() {
    XCTAssertEqual(Password.strength("").score, 0)
    XCTAssertEqual(Password.strength("short").score, 1)
    XCTAssertEqual(Password.strength("myfennelpassword").score, 1)
    XCTAssertEqual(Password.strength("plainlowercase").score, 2)
    XCTAssertEqual(Password.strength("fig-Harbour-27").score, 4)
  }

  func testLateInvoicesAndTheSummary() {
    let account = Fixture.catalog.demoAccount(now: Fixture.moment)
    let today = Day.of(Fixture.moment)
    let summary = Ledger.summarise(account.invoices, today: today)
    XCTAssertGreaterThanOrEqual(summary.overdueCount, 2)
    XCTAssertGreaterThan(summary.outstanding, summary.overdue)
    XCTAssertNotNil(summary.daysToPay)
    let income = Ledger.income(account.invoices, today: today, count: 12)
    XCTAssertEqual(income.count, 12)
    XCTAssertEqual(income.last?.month, Day.month(today))
  }

  func testNumbersFollowTheYear() {
    let invoices = Fixture.catalog.demoAccount(now: Fixture.moment).invoices
    let next = Ledger.nextNumber(invoices, today: "2026-12-09")
    XCTAssertTrue(next.hasPrefix("2026-"))
    XCTAssertFalse(invoices.contains { $0.number == next })
    XCTAssertEqual(Ledger.nextNumber(invoices, today: "2030-01-02"), "2030-001")
  }

  func testDays() {
    XCTAssertEqual(Day.add("2026-12-30", 3), "2027-01-02")
    XCTAssertEqual(Day.between("2026-12-01", "2026-12-09"), 8)
    XCTAssertEqual(Day.addMonths("2026-01", -1), "2025-12")
    XCTAssertEqual(Format.day("2026-12-03"), "3 Dec 2026")
    XCTAssertEqual(Format.money(1240, .EUR), "€1,240.00")
  }

  func testPlans() {
    let solo = Fixture.catalog.plan(.solo)
    XCTAssertEqual(Billing.charge(solo, .yearly), 120)
    XCTAssertTrue(Billing.isUpgrade(from: .free, to: .studio))
    XCTAssertFalse(Billing.isUpgrade(from: .studio, to: .solo))
  }
}
