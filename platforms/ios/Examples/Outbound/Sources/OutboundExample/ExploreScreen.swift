// Explore: the search over the stays, as a SearchPage. Written by hand,
// because a result's pictures are a Carousel whose slides are data a spec
// cannot repeat into, and the filters' controls read the store directly.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct ExploreScreen: View {
  @Environment(AppModel.self) private var app
  let store: ExploreStore
  let scenes: SceneLibrary

  private var words: Words.Explore { app.words.explore }

  var body: some View {
    let results = store.results
    let status = app.shown(store.loaded ? (results.isEmpty ? .empty : .ready) : .loading)
    page(results, status)
      .task { if !store.loaded { await store.load() } }
  }

  private func page(_ results: [Stay], _ status: PMLoadStatus) -> some View {
    PMSearchPage(
      loadStatus: status,
      onRetry: { app.retry() },
      title: app.words.tabs[0],
      search: {
        PMSearchInput(
          value: store.query, onChange: { store.query = $0 },
          placeholder: words.searchPlaceholder, ariaLabel: words.searchLabel)
      },
      searchLabel: words.searchLabel,
      emptyState: PMEmptyStateProps(
        title: words.emptyTitle,
        icon: .search,
        description: words.emptyBody,
        action: AnyView(
          PMButton(
            label: words.clearFilters,
            appearance: .outlineNeutral,
            onClick: {
              store.clearFilters()
              store.query = ""
              store.guests = nil
            }))),
      filters: { filters(shown: status == .loading ? nil : results.count) }
    ) {
      PMStack(gap: .s6) {
        // The first search's placeholders are shaped like a result.
        if status == .loading {
          ForEach(0..<3, id: \.self) { _ in StayPlaceholder() }
        } else {
          ForEach(results) { stay in StayCard(stay: stay, scenes: scenes) }
        }
      }
    }
  }

  /// The row under the search: the filters behind one control on a phone, in
  /// a row where there is room, and how many stays are left, which the first
  /// search has yet to count.
  private func filters(shown: Int?) -> some View {
    PMFilterBar(
      isFiltered: store.isFiltered,
      onClear: { store.clearFilters() },
      resultCount: shown.map {
        PMFilterResultCount(shown: Double($0), total: Double(app.data.stays.count))
      },
      fold: .narrow,
      messages: PMFilterBarMessages(
        clear: words.clearFilters,
        resultCount: { count in "\(Int(count.shown)) of \(Int(count.total ?? count.shown))" })
    ) {
      controls
    }
  }

  /// The rating filter's choice that filters nothing. Not in the product's words.
  static let anyRating = "Any rating"

  @ViewBuilder
  private var controls: some View {
    PMFormField(label: words.datesLabel) {
      PMDateRangePicker(
        value: store.dates, onChange: { store.dates = $0 },
        minValue: app.clock.calendarDate(inDays: 0), clearable: true)
    }
    PMFormField(label: words.guestsLabel) {
      PMNumberInput(value: store.guests, onChange: { store.guests = $0 }, min: 1, max: 8, step: 1)
    }
    PMSelect(
      options: ExploreStore.priceSteps.map {
        .option(PMSelectOption(value: String($0), label: "\(app.money.text($0)) or less"))
      },
      size: .sm,
      emptyOption: words.filters.price,
      value: store.maxPrice.map { String($0) },
      onChange: { store.maxPrice = $0.flatMap(Double.init) },
      ariaLabel: words.filters.price)
    PMSelect(
      options: ExploreStore.ratingSteps.map {
        .option(PMSelectOption(value: String($0), label: "\($0) or more"))
      },
      size: .sm,
      emptyOption: ExploreScreen.anyRating,
      value: store.minRating.map { String($0) },
      onChange: { store.minRating = $0.flatMap(Double.init) },
      ariaLabel: words.filters.rating)
    PMMultiSelect(
      options: app.data.amenities.map { PMMultiSelectOption(value: $0, label: $0) },
      value: store.amenities, onChange: { store.amenities = $0 },
      placeholder: words.filters.amenities, size: .sm, ariaLabel: words.filters.amenities)
  }
}

/// One stay among the results: a card that opens the stay, its pictures at
/// its top, then its name, what and where it is, its rating and what a night
/// costs. The card's link covers its body, so the Carousel's buttons and
/// swipe stay the Carousel's, and a tap on a picture opens the stay.
struct StayCard: View {
  @Environment(AppModel.self) private var app
  let stay: Stay
  let scenes: SceneLibrary

  var body: some View {
    PMCard(
      href: "stay/\(stay.id)",
      label: stay.name,
      onNavigate: { _ in app.router.open(.stay(stay.id)) },
      media: { StayPhotos(stay: stay, scenes: scenes) }
    ) {
      PMStack(gap: .s1) {
        PMHeading(stay.name, level: .level3)
        PMText(stay.where, size: .sm, tone: .secondary)
        PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
          StayRating(stay: stay)
          PMText("\(app.money.text(stay.pricePerNightGBP)) \(app.words.explore.perNight)")
        }
      }
    }
  }
}

extension Stay {
  /// What the stay is and where: "Guesthouse in Lisbon, Portugal".
  var `where`: String { "\(kind) in \(city), \(country)" }
}

/// A result while the first search runs: the picture's block at its ratio,
/// then a line for the name and two shorter ones for what sits under it.
struct StayPlaceholder: View {
  var body: some View {
    PMCard(media: { PMSkeleton(shape: .rect, aspectRatio: StayPhotos.ratio) }) {
      PMStack(gap: .s2) {
        PMSkeleton(shape: .text, textStep: .lg, width: .twoThirds)
        PMSkeleton(shape: .text, textStep: .sm, width: .threeQuarters)
        PMSkeleton(shape: .text, textStep: .sm, width: .half)
      }
    }
  }
}

/// A stay's pictures, one at a time. With `onPress`, a press on a picture
/// calls it with the picture's place in the list.
struct StayPhotos: View {
  let stay: Stay
  let scenes: SceneLibrary
  var onPress: (@MainActor (Int) -> Void)?

  /// The pictures' width over their height.
  static let ratio = 1.5

  var body: some View {
    let pictures = scenes.pictures(of: stay)
    PMCarousel(
      slides: pictures.enumerated().map { index, picture in
        PMCarouselSlide(
          id: "\(stay.id)-\(index)", label: picture.subject,
          content: AnyView(
            PMImage(
              src: picture.src, alt: picture.alt, aspectRatio: Self.ratio, fit: .cover,
              onClick: onPress.map { press in { press(index) } })))
      },
      label: "\(stay.name) photos",
      previousLabel: "Previous photo",
      nextLabel: "Next photo")
  }
}

/// A stay's score as marks, with the number and how many reviews gave it.
struct StayRating: View {
  let stay: Stay

  var body: some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      PMRating(label: "Rating", value: stay.rating, readOnly: true, size: .sm)
      PMText("\(stay.rating.formatted()) (\(stay.reviewCount))", size: .sm, tone: .secondary)
    }
  }
}
