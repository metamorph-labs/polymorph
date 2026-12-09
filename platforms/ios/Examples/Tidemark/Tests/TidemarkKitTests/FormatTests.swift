// How the workspace writes values and dates in each locale (`apps/analytics/src/format.test.ts`).

import XCTest

@testable import TidemarkKit

final class FormatTests: XCTestCase {
  private let us = Format(Preferences())

  func testValuesAreWrittenInTheirUnit() {
    XCTAssertEqual("1,204", us.value(1204, .count))
    XCTAssertEqual("12.5%", us.value(0.125, .percent))
    XCTAssertEqual("$148,600", us.value(148_600, .money))
    XCTAssertEqual("0.00", us.value(-0.001, .decimal))
    XCTAssertEqual("–", us.value(nil, .count))
    XCTAssertEqual("148.6K", us.short(148_600, .count))
    XCTAssertEqual("$148.6K", us.short(148_600, .money))
    XCTAssertEqual("+12.4%", us.change(0.124))
    XCTAssertEqual("0%", us.change(0.00001))
  }

  func testDatesFollowTheLocale() throws {
    let day = try XCTUnwrap(Time.dayOfIso("2026-08-04"))
    XCTAssertEqual("Aug 4, 2026", us.day(day))
    XCTAssertEqual("4 Aug 2026", Format(Preferences(locale: .enGB)).day(day))
    XCTAssertEqual("Week of Aug 4", us.bucket(day, .week))
    XCTAssertEqual("Aug 2026", us.bucket(day, .month))
  }

  func testOtherLocalesGroupTheirOwnWay() {
    let german = Format(Preferences(currency: .eur, locale: .deDE))
    XCTAssertEqual("1.250.000", german.value(1_250_000, .count))
    XCTAssertEqual("1,3 Mio.", german.short(1_250_000, .count))
  }

  func testNumbersAreWrittenAsJavaScriptWritesThem() {
    XCTAssertEqual("30.7", jsFixed(30.7, 1))
    XCTAssertEqual("1.00", jsFixed(1.005, 2))
    XCTAssertEqual("0.13", jsFixed(0.125, 2))
    XCTAssertEqual("-2.50", jsFixed(-2.5, 2))
    XCTAssertEqual("3", jsString(jsRound(2.5)))
    XCTAssertEqual("-2", jsString(jsRound(-2.5)))
    XCTAssertEqual("0.1", jsString(0.1))
    XCTAssertEqual("1e+21", jsString(1e21))
    XCTAssertEqual("123456789012345680000", jsString(1.2345678901234568e20))
    XCTAssertEqual("0.000001", jsString(0.000001))
    XCTAssertEqual("1e-7", jsString(0.0000001))
    XCTAssertEqual(20, jsNumber(" 20 "))
    XCTAssertEqual(0, jsNumber(""))
    XCTAssertEqual(255, jsNumber("0xff"))
    XCTAssertTrue(jsNumber("20 seats").isNaN)
    XCTAssertEqual("45 min", Words.Report.minutes(44.5))
    XCTAssertEqual("30.7 hours", Words.Report.minutes(1842))
  }
}
