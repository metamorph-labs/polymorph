// Trips, as a ListPage: upcoming or past, each trip a card that opens its
// itinerary, with the stay's picture, the trip's status and when it starts.
// Skeletons show while the list loads, and a pull loads it again. Written by
// hand, because the trips are a list.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct TripsScreen: View {
  @Environment(AppModel.self) private var app
  let store: TripsStore
  let scenes: SceneLibrary

  var body: some View {
    let words = app.words.trips
    PMListPage(
      props: .init(
        loadStatus: app.shown(store.status),
        onRetry: {
          app.retry()
          Task { await store.load() }
        },
        title: app.words.tabs[1],
        emptyState: store.emptyState,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              options: zip(TripsStore.Filter.allCases, words.filters).map {
                PMSegmentedControlOption(value: $0.rawValue, label: $1)
              },
              label: app.words.tabs[1],
              value: store.filter.rawValue,
              onChange: { store.choose(.init(rawValue: $0) ?? .upcoming) }))),
        // Each trip is a Card, and cards do not nest, so the body draws no panel around them.
        body: .bare,
        children: AnyView(
          PMStack(gap: .s6) {
            ForEach(store.rows, id: \.id) { row in TripCard(row: row, store: store, scenes: scenes) }
          })))
    .refreshable { await store.refresh() }
    .task { if !store.loaded { await store.load() } }
  }
}

/// One trip. The whole card is the way into its itinerary.
struct TripCard: View {
  @Environment(AppModel.self) private var app
  let row: TripRow
  let store: TripsStore
  let scenes: SceneLibrary

  var body: some View {
    let stay = app.stay(row.stayId)
    PMCard(
      props: .init(
        href: "trip/\(row.id)",
        label: row.title,
        onNavigate: { _ in store.open(row) },
        children: AnyView(
          PMStack(gap: .s3) {
            if let stay, let picture = scenes.pictures(of: stay).first {
              PMImage(
                props: .init(
                  src: picture.src, alt: picture.alt, aspectRatio: 2.4, fit: .cover))
            }
            PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
              PMHeading(row.title, level: .level3)
              PMBadge(props: .init(tone: TripsStore.tone(row.status), children: row.statusLabel))
            }
            PMStack(gap: .s1) {
              PMText(row.place, size: .sm, tone: .secondary)
              PMText(row.dates, size: .sm)
            }
            PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
              PMText(row.length, size: .sm, tone: .secondary)
              PMText(size: .sm) { PMRelativeTime(props: .init(value: row.starts, format: .long)) }
            }
          })))
  }
}
