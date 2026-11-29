// Prices. Every amount in `data.json` is in pounds; the person chooses the
// currency they are shown in, and the file holds a fixed rate for each.

import Foundation

struct Money: Hashable, Sendable {
  let currency: Currency

  /// An amount of pounds in the chosen currency.
  func convert(_ pounds: Double) -> Double {
    pounds * currency.perGBP
  }

  /// An amount of pounds as text in the chosen currency, with no fraction:
  /// "£118", "€138", "¥22,420".
  func text(_ pounds: Double, locale: Locale = .current) -> String {
    convert(pounds).formatted(
      .currency(code: currency.code).precision(.fractionLength(0)).locale(locale))
  }
}
