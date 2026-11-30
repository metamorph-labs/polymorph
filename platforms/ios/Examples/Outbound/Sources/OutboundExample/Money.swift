// Prices. Every amount in `data.json` is in pounds; the person chooses the
// currency they are shown in, and the file holds a fixed rate for each. Text
// and the charts write a price with the one `format`, so a figure beside a
// chart reads as the chart writes it.

import Foundation
import PolymorphUI

struct Money: Hashable, Sendable {
  let currency: Currency

  /// An amount of pounds in the chosen currency.
  func convert(_ pounds: Double) -> Double {
    pounds * currency.perGBP
  }

  /// How a price is written: in whole units of the chosen currency with its
  /// short symbol, a half rounded away from zero, "£118", "€138", "¥22,420".
  var format: PMValueFormat {
    PMValueFormat(
      style: .currency, currency: currency.code, currencyDisplay: .narrowSymbol,
      maximumFractionDigits: 0)
  }

  /// An amount of pounds as text in the chosen currency, £208.50 as "£209".
  /// The digits are grouped as the product's English writes them, on every
  /// device: the app's words are in one language, and its figures follow them.
  func text(_ pounds: Double, locale: Locale = Money.locale) -> String {
    format.string(convert(pounds), locale: locale)
  }

  /// The locale of the product's words.
  static let locale = Locale(identifier: "en_GB")
}
