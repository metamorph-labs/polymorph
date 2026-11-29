// Explore: the search over the stays, as a SearchPage. Written by hand,
// because its results are one Card for each stay the filters keep and a
// screen spec has no way to repeat an element over a list.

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
    PMSearchPage(
      props: .init(
        loadStatus: app.shown(results.isEmpty ? .empty : .ready), onRetry: { app.retry() },
        children: AnyView(
          UI.stack(gap: .s5) {
            ForEach(results) { stay in StayCard(stay: stay, scenes: scenes) }
          }),
        emptyState: PMEmptyStateProps(
          action: AnyView(
            PMButton(
              props: .init(
                label: words.clearFilters,
                onClick: {
                  store.clearFilters()
                  store.query = ""
                  store.guests = nil
                },
                appearance: .outlineNeutral))),
          description: words.emptyBody, icon: .search, title: words.emptyTitle),
        filters: AnyView(filters(shown: results.count)),
        search: AnyView(
          PMSearchInput(
            props: .init(
              ariaLabel: words.searchLabel, onChange: { store.query = $0 },
              placeholder: words.searchPlaceholder, value: store.query))),
        searchLabel: words.searchLabel,
        title: app.words.tabs[0]))
  }

  /// The row under the search: one Button that opens every filter in a sheet,
  /// and how many stays are left. On a phone the five controls in a column
  /// would push the first stay off the screen.
  private func filters(shown: Int) -> some View {
    PMFilterBar(
      props: .init(
        children: AnyView(
          PMDialog(
            props: .init(
              children: AnyView(UI.stack(gap: .s4) { controls }),
              title: ExploreScreen.filtersTitle,
              trigger: AnyView(
                PMButton(
                  props: .init(
                    count: PMButtonCount(
                      value: Double(store.active), label: ExploreScreen.filtersTitle),
                    icon: .filter, label: ExploreScreen.filtersTitle,
                    appearance: .outlineNeutral)))))),
        isFiltered: store.isFiltered,
        messages: PMFilterBarMessages(
          clear: words.clearFilters,
          resultCount: { count in
            "\(Int(count.shown)) of \(Int(count.total ?? count.shown))"
          }),
        onClear: { store.clearFilters() },
        resultCount: PMFilterResultCount(
          shown: Double(shown), total: Double(app.data.stays.count))))
  }

  /// The word on the Button and the sheet. The product names each filter and not the set.
  static let filtersTitle = "Filters"

  @ViewBuilder
  private var controls: some View {
    UI.field(words.datesLabel) {
      PMDateRangePicker(
        props: .init(
          clearable: true, minValue: app.clock.calendarDate(inDays: 0),
          onChange: { store.dates = $0 }, value: .some(store.dates)))
    }
    UI.field(words.guestsLabel) {
      PMNumberInput(
        props: .init(max: 8, min: 1, onChange: { store.guests = $0 }, step: 1, value: .some(store.guests)))
    }
      PMSelect(
        props: .init(
          ariaLabel: words.filters.price, emptyOption: words.filters.price,
          onChange: { store.maxPrice = $0.flatMap(Double.init) },
          options: ExploreStore.priceSteps.map {
            .option(
              PMSelectOption(
                value: String($0), label: "\(app.money.text($0)) or less"))
          },
          size: .sm, value: .some(store.maxPrice.map { String($0) })))
      PMSelect(
        props: .init(
          ariaLabel: words.filters.rating, emptyOption: words.filters.rating,
          onChange: { store.minRating = $0.flatMap(Double.init) },
          options: ExploreStore.ratingSteps.map {
            .option(PMSelectOption(value: String($0), label: "\($0) or more"))
          },
          size: .sm, value: .some(store.minRating.map { String($0) })))
      PMMultiSelect(
        props: .init(
          ariaLabel: words.filters.amenities, onChange: { store.amenities = $0 },
          options: app.data.amenities.map { PMMultiSelectOption(value: $0, label: $0) },
          placeholder: words.filters.amenities, size: .sm, value: store.amenities))
  }

}

/// One stay among the results: its pictures, its name as the link to it, where
/// it is, its rating and what a night costs.
struct StayCard: View {
  @Environment(AppModel.self) private var app
  let stay: Stay
  let scenes: SceneLibrary

  var body: some View {
    UI.card {
      UI.stack(gap: .s3) {
        StayPhotos(stay: stay, scenes: scenes)
        PMLink(
          props: .init(
            children: stay.name, href: "stay/\(stay.id)",
            onNavigate: { _ in app.router.open(.stay(stay.id)) }, variant: .standalone))
        UI.text("\(stay.city), \(stay.country) · \(stay.kind)", tone: .secondary, size: .sm)
        UI.inline(justify: .between) {
          StayRating(stay: stay)
          UI.text("\(app.money.text(stay.pricePerNightGBP)) \(app.words.explore.perNight)")
        }
      }
    }
  }
}

/// A stay's pictures, one at a time.
struct StayPhotos: View {
  let stay: Stay
  let scenes: SceneLibrary

  var body: some View {
    let pictures = scenes.pictures(of: stay)
    PMCarousel(
      props: .init(
        label: "\(stay.name) photos", nextLabel: "Next photo", previousLabel: "Previous photo",
        slides: zip(stay.scenes, pictures).enumerated().map { index, pair in
          PMCarouselSlide(
            id: "\(stay.id)-\(index)", label: pair.0.subject,
            content: AnyView(
              PMImage(
                props: .init(
                  alt: SceneLibrary.alt(pair.0, of: stay), aspectRatio: 1.5, fit: .cover,
                  src: pair.1))))
        }))
  }
}

/// A stay's score as marks, with the number and how many reviews gave it.
struct StayRating: View {
  let stay: Stay

  var body: some View {
    UI.inline(gap: .s2) {
      PMRating(props: .init(label: "Rating", readOnly: true, size: .sm, value: .some(stay.rating)))
      UI.text("\(stay.rating.formatted()) (\(stay.reviewCount))", tone: .secondary, size: .sm)
    }
  }
}
