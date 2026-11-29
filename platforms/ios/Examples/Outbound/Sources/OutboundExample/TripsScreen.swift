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
        // Each trip is a Card, and cards do not nest, so the body draws no panel around them.
        body: .bare,
        children: AnyView(
          UI.stack(gap: .s6) {
            ForEach(store.rows, id: \.id) { row in TripCard(row: row, store: store, scenes: scenes) }
          }),
        emptyState: store.emptyState,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              label: app.words.tabs[1], onChange: { store.choose(.init(rawValue: $0) ?? .upcoming) },
              options: zip(TripsStore.Filter.allCases, words.filters).map {
                PMSegmentedControlOption(value: $0.rawValue, label: $1)
              },
              value: store.filter.rawValue))),
        title: app.words.tabs[1]))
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
        children: AnyView(
          UI.stack(gap: .s3) {
            if let stay, let picture = scenes.pictures(of: stay).first {
              PMImage(
                props: .init(
                  alt: picture.alt, aspectRatio: 2.4, fit: .cover, src: picture.src))
            }
            UI.inline(justify: .between) {
              UI.heading(row.title, level: .level3)
              PMBadge(props: .init(children: row.statusLabel, tone: TripsStore.tone(row.status)))
            }
            UI.stack(gap: .s1) {
              UI.text(row.place, tone: .secondary, size: .sm)
              UI.text(row.dates, size: .sm)
            }
            UI.inline(justify: .between) {
              UI.text(row.length, tone: .secondary, size: .sm)
              UI.text(size: .sm) { PMRelativeTime(props: .init(format: .long, value: row.starts)) }
            }
          }),
        href: "trip/\(row.id)", label: row.title,
        onNavigate: { _ in store.open(row) }))
  }
}
