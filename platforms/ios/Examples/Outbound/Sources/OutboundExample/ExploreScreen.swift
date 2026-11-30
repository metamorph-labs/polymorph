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
    let status = app.shown(store.loaded ? (results.isEmpty ? .empty : .ready) : .loading)
    page(results, status)
      .task { if !store.loaded { await store.load() } }
  }

  private func page(_ results: [Stay], _ status: PMLoadStatus) -> some View {
    PMSearchPage(
      props: .init(
        loadStatus: status,
        onRetry: { app.retry() },
        title: app.words.tabs[0],
        search: AnyView(
          PMSearchInput(
            props: .init(
              value: store.query, onChange: { store.query = $0 },
              placeholder: words.searchPlaceholder, ariaLabel: words.searchLabel))),
        searchLabel: words.searchLabel,
        emptyState: PMEmptyStateProps(
          title: words.emptyTitle,
          icon: .search,
          description: words.emptyBody,
          action: AnyView(
            PMButton(
              props: .init(
                label: words.clearFilters,
                appearance: .outlineNeutral,
                onClick: {
                  store.clearFilters()
                  store.query = ""
                  store.guests = nil
                })))),
        filters: AnyView(filters(shown: status == .loading ? nil : results.count)),
        children: AnyView(
          PMStack(gap: .s6) {
            // SearchPage keeps its children while it loads, so the first load's
            // placeholders are the app's: three results' worth of Skeleton.
            if status == .loading {
              ForEach(0..<3, id: \.self) { _ in StayPlaceholder() }
            } else {
              ForEach(results) { stay in StayCard(stay: stay, scenes: scenes) }
            }
          })))
  }

  /// The row under the search: one Button that opens every filter in a sheet,
  /// and how many stays are left, which the first search has yet to count. On
  /// a phone the five controls in a column would push the first stay off the
  /// screen.
  private func filters(shown: Int?) -> some View {
    PMFilterBar(
      props: .init(
        isFiltered: store.isFiltered,
        onClear: { store.clearFilters() },
        resultCount: shown.map {
          PMFilterResultCount(shown: Double($0), total: Double(app.data.stays.count))
        },
        messages: PMFilterBarMessages(
          clear: words.clearFilters,
          resultCount: { count in
            "\(Int(count.shown)) of \(Int(count.total ?? count.shown))"
          }),
        children: AnyView(
          PMDialog(
            props: .init(
              title: ExploreScreen.filtersTitle,
              trigger: AnyView(
                PMButton(
                  props: .init(
                    label: ExploreScreen.filtersTitle,
                    appearance: .outlineNeutral,
                    icon: .filter,
                    count: PMButtonCount(
                      value: Double(store.active), label: ExploreScreen.filtersTitle)))),
              children: AnyView(PMStack(gap: .s4) { controls }))))))
  }

  /// The rating filter's choice that filters nothing. Not in the product's words.
  static let anyRating = "Any rating"

  /// The word on the Button and the sheet. The product names each filter and not the set.
  static let filtersTitle = "Filters"

  @ViewBuilder
  private var controls: some View {
    PMFormField(label: words.datesLabel) {
      PMDateRangePicker(
        props: .init(
          value: store.dates, onChange: { store.dates = $0 },
          minValue: app.clock.calendarDate(inDays: 0), clearable: true))
    }
    PMFormField(label: words.guestsLabel) {
      PMNumberInput(
        props: .init(value: store.guests, onChange: { store.guests = $0 }, min: 1, max: 8, step: 1))
    }
      PMSelect(
        props: .init(
          options: ExploreStore.priceSteps.map {
            .option(
              PMSelectOption(
                value: String($0), label: "\(app.money.text($0)) or less"))
          },
          size: .sm,
          emptyOption: words.filters.price,
          value: store.maxPrice.map { String($0) },
          onChange: { store.maxPrice = $0.flatMap(Double.init) },
          ariaLabel: words.filters.price))
      PMSelect(
        props: .init(
          options: ExploreStore.ratingSteps.map {
            .option(PMSelectOption(value: String($0), label: "\($0) or more"))
          },
          size: .sm,
          emptyOption: ExploreScreen.anyRating,
          value: store.minRating.map { String($0) },
          onChange: { store.minRating = $0.flatMap(Double.init) },
          ariaLabel: words.filters.rating))
      PMMultiSelect(
        props: .init(
          options: app.data.amenities.map { PMMultiSelectOption(value: $0, label: $0) },
          value: store.amenities, onChange: { store.amenities = $0 },
          placeholder: words.filters.amenities, size: .sm, ariaLabel: words.filters.amenities))
  }

}

/// One stay among the results: its pictures, then a card with its name, what
/// and where it is, its rating and what a night costs. A press on a picture
/// or on the card opens the stay. The pictures sit above the card and not in
/// it, because a card that is a link covers what it holds, and the Carousel's
/// buttons must take their presses.
struct StayCard: View {
  @Environment(AppModel.self) private var app
  let stay: Stay
  let scenes: SceneLibrary

  var body: some View {
    let open = { app.router.open(.stay(stay.id)) }
    PMStack(gap: .s3) {
      StayPhotos(stay: stay, scenes: scenes, press: stay.name, onPress: open)
      PMCard(
        props: .init(
          href: "stay/\(stay.id)",
          label: stay.name,
          onNavigate: { _ in open() },
          children: AnyView(
            PMStack(gap: .s1) {
              PMHeading(stay.name, level: .level3)
              PMText(stay.where, size: .sm, tone: .secondary)
              PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
                StayRating(stay: stay)
                PMText("\(app.money.text(stay.pricePerNightGBP)) \(app.words.explore.perNight)")
              }
            })))
    }
  }
}

extension Stay {
  /// What the stay is and where: "Guesthouse in Lisbon, Portugal".
  var `where`: String { "\(kind) in \(city), \(country)" }
}

/// A result while the first search runs: a picture's block, then a card with
/// a line for the name and two for what sits under it. A Skeleton's width is
/// a space step or the full width, so the name's line fills the card.
struct StayPlaceholder: View {
  var body: some View {
    PMStack(gap: .s3) {
      PMSkeleton(props: .init(shape: .rect, size: .s10))
      PMCard(
        props: .init(
          children: AnyView(
            PMStack(gap: .s2) {
              PMSkeleton(props: .init(shape: .text, textStep: .lg))
              PMSkeleton(props: .init(shape: .text, textStep: .sm, width: .width10))
              PMSkeleton(props: .init(shape: .text, textStep: .sm, width: .width9))
            })))
    }
  }
}

/// A stay's pictures, one at a time. Each is a card that is a link, because
/// Image takes no press: `press` names what a press does, and `onPress` does it.
struct StayPhotos: View {
  let stay: Stay
  let scenes: SceneLibrary
  let press: String
  let onPress: @MainActor () -> Void

  var body: some View {
    let pictures = scenes.pictures(of: stay)
    PMCarousel(
      props: .init(
        slides: pictures.enumerated().map { index, picture in
          PMCarouselSlide(
            id: "\(stay.id)-\(index)", label: picture.subject,
            content: AnyView(
              PMCard(
                props: .init(
                  patch: PMCardPatch(p: .s0, radius: .md),
                  href: "photos/\(stay.id)/\(index)",
                  label: press,
                  onNavigate: { _ in onPress() },
                  children: AnyView(
                    PMImage(
                      props: .init(
                        src: picture.src, alt: picture.alt, aspectRatio: 1.5, fit: .cover)))))))
        },
        label: "\(stay.name) photos",
        previousLabel: "Previous photo",
        nextLabel: "Next photo"))
  }
}

/// A stay's score as marks, with the number and how many reviews gave it.
struct StayRating: View {
  let stay: Stay

  var body: some View {
    PMInline(gap: .s2, align: .center, wrap: true) {
      PMRating(props: .init(label: "Rating", value: stay.rating, readOnly: true, size: .sm))
      PMText("\(stay.rating.formatted()) (\(stay.reviewCount))", size: .sm, tone: .secondary)
    }
  }
}
