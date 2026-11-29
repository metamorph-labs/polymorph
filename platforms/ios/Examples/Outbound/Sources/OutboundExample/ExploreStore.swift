// Explore's state: the query, the dates, the guests and the three filters, and
// the stays they keep. No stay has availability, so the dates filter nothing:
// they are carried into the booking.

import Foundation
import Observation
import PolymorphUI

@MainActor @Observable
final class ExploreStore {
  var query = ""
  var dates: PMDateRange?
  var guests: Double? = 2
  /// The most a night may cost, in pounds; `nil` is any price.
  var maxPrice: Double?
  /// The least rating; `nil` is any.
  var minRating: Double?
  var amenities: [String] = []

  private let stays: [Stay]
  /// The wait the first search takes. The app sleeps; a test returns at once.
  private let wait: @Sendable () async -> Void
  private(set) var loaded = false

  init(
    stays: [Stay],
    wait: @escaping @Sendable () async -> Void = { try? await Task.sleep(for: .milliseconds(600)) }
  ) {
    self.stays = stays
    self.wait = wait
  }

  /// The first search: placeholders show until it returns.
  func load() async {
    await wait()
    loaded = true
  }

  /// The price ceilings the filter offers, in pounds.
  static let priceSteps: [Double] = [100, 150, 200]
  /// The rating floors the filter offers.
  static let ratingSteps: [Double] = [4.5, 4.7, 4.8]

  /// Whether a filter, as opposed to the query, the dates or the guests, is set.
  var isFiltered: Bool {
    maxPrice != nil || minRating != nil || !amenities.isEmpty
  }

  /// How many of the sheet's controls narrow the results or carry dates into Book.
  var active: Int {
    [maxPrice != nil, minRating != nil, !amenities.isEmpty, dates != nil].filter { $0 }.count
  }

  func clearFilters() {
    maxPrice = nil
    minRating = nil
    amenities = []
  }

  /// The stays everything set keeps, in the file's order.
  var results: [Stay] {
    let needle = Self.fold(query.trimmingCharacters(in: .whitespaces))
    return stays.filter { stay in
      if !needle.isEmpty {
        let hay = [stay.name, stay.city, stay.country, stay.kind].map(Self.fold)
        guard hay.contains(where: { $0.contains(needle) }) else { return false }
      }
      if let guests, Double(stay.sleeps) < guests { return false }
      if let maxPrice, stay.pricePerNightGBP > maxPrice { return false }
      if let minRating, stay.rating < minRating { return false }
      return amenities.allSatisfy(stay.amenities.contains)
    }
  }

  /// Text without case or accents, so "reykjavik" finds "Reykjavík".
  private static func fold(_ text: String) -> String {
    text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
  }
}
