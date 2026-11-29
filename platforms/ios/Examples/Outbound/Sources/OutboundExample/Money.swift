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
  /// rounded before it is formatted. The symbol is the currency's short one,
  /// and the digits are grouped as the product's English writes them, on
  /// every device: the app's words are in one language, and its figures
  /// follow them.
  func text(_ pounds: Double, locale: Locale = Money.locale) -> String {
    whole(pounds).formatted(
      .currency(code: currency.code).presentation(.narrow).precision(.fractionLength(0))
        .locale(locale))
  }

  /// The locale of the product's words.
  static let locale = Locale(identifier: "en_GB")

  /// An amount of pounds in the chosen currency's whole units, a half rounded up.
  func whole(_ pounds: Double) -> Double {
    convert(pounds).rounded(.toNearestOrAwayFromZero)
  }
}
