import XCTest

@testable import PolymorphUI

/// A `PMValueFormat` writes what the web's `ValueFormat` writes for the same
/// value and locale: the table is the one `packages/engine/src/charts/charts.test.ts`
/// holds the engine to. A half rounds away from zero, as `Intl` rounds it, and
/// `currencyDisplay` picks the currency's mark. `PMValueFormat.string` is the
/// formatter the charts print with.
final class ChartTextTests: XCTestCase {
  func testAFormatWritesWhatTheWebWritesForTheSameLocale() {
    let table: [(Double, PMValueFormat, String, String)] = [
      (208.5, PMValueFormat(style: .currency, currency: "GBP", maximumFractionDigits: 0), "en-GB", "£209"),
      (2.5, PMValueFormat(maximumFractionDigits: 0), "en-US", "3"),
      (0.125, PMValueFormat(style: .percent), "en-US", "13%"),
      (1234.5, PMValueFormat(style: .currency, currency: "USD"), "en-US", "$1,234.50"),
      (158_460, PMValueFormat(style: .currency, currency: "JPY"), "en-GB", "JP¥158,460"),
      (
        158_460, PMValueFormat(style: .currency, currency: "JPY", currencyDisplay: .narrowSymbol),
        "en-GB", "¥158,460"
      ),
      (
        12, PMValueFormat(style: .currency, currency: "USD", currencyDisplay: .name), "en-US",
        "12.00 US dollars"
      ),
      (1_240_000, PMValueFormat(style: .compact), "en-US", "1.2M"),
    ]
    for (value, format, locale, text) in table {
      XCTAssertEqual(format.string(value, locale: Locale(identifier: locale)), text, "\(value)")
    }
  }

  /// A chart prints a number through the same formatter an app calls.
  func testAChartPrintsWhatTheFormatWrites() {
    let format = PMValueFormat(style: .currency, currency: "GBP", maximumFractionDigits: 0)
    let locale = Locale(identifier: "en-GB")
    XCTAssertEqual(PMChartText.number(208.5, format, locale), format.string(208.5, locale: locale))
  }
}
