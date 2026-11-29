// Prices. Every amount in `data.json` is in pounds; the person chooses the
// currency they are shown in, and the file holds a fixed rate for each.

import Foundation

struct Money: Hashable, Sendable {
  let currency: Currency

  /// An amount of pounds in the chosen currency.
  func convert(_ pounds: Double) -> Double {
    pounds * currency.perGBP
  }

  /// An amount of pounds as text in the chosen currency, in whole units with
  /// a half rounded up: "£118", "€138", "¥22,420", and £208.50 as "£209". The
  /// formatter's own rounding takes a half to the even unit, so the amount is
  /// rounded before it is formatted.
  func text(_ pounds: Double, locale: Locale = .current) -> String {
    whole(pounds).formatted(
      .currency(code: currency.code).precision(.fractionLength(0)).locale(locale))
  }

  /// An amount of pounds in the chosen currency's whole units, a half rounded up.
  func whole(_ pounds: Double) -> Double {
    convert(pounds).rounded(.toNearestOrAwayFromZero)
  }
}
