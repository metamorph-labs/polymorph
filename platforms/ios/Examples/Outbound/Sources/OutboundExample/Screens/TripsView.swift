// Emitted from a screen spec (`polymorph-screen/1`): `TripsView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TripsView` shows. `loadStatus` says which of the four load states it is in.
struct TripsModel {
  var loadStatus: PMLoadStatus
  /// `upcoming` or `past`.
  var filter: String
  var filterOptions: [PMSegmentedControlOption]
  /// What the list says when the filter keeps no trip.
  var emptyState: PMEmptyStateProps
  /// The trips the filter keeps, in order.
  var trips: [TripRow]
  /// Whether a refresh runs, while the trips shown stay.
  var refreshing: Bool
}

/// The code the app supplies to `TripsView`, one closure per action.
struct TripsActions {
  let onFilterChange: @MainActor (String) -> Void
  /// Opens the trip with this id.
  let onOpen: @MainActor (String, String) -> Void
  /// Loads the trips again after a failure.
  let onRetry: @MainActor () -> Void
  /// Loads the trips again under what is shown, as a pull to refresh asks.
  let onRefresh: @MainActor () -> Void
}

/// Outbound's trips: upcoming or past, each a card with the stay's picture that opens the trip's
/// itinerary.
@MainActor
struct TripsView: View {
  let model: TripsModel
  let actions: TripsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Trips",
        emptyState: model.emptyState,
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              options: model.filterOptions,
              label: "Trips",
              value: model.filter,
              onChange: actions.onFilterChange
            )
          )
        ),
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                ForEach(model.trips, id: \.id) { trip in
                  PMCard(
                    props: .init(
                      href: trip.href,
                      label: trip.title,
                      onNavigate: { href in actions.onOpen(trip.id, href) },
                      media: AnyView(
                        PMImage(
                          props: .init(
                            src: trip.picture,
                            alt: trip.pictureAlt,
                            aspectRatio: 2.4,
                            fit: .cover
                          )
                        )
                      ),
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s3,
                            children: AnyView(
                              Group {
                                PMInline(
                                  props: .init(
                                    gap: .s3,
                                    align: .center,
                                    justify: .between,
                                    wrap: true,
                                    children: AnyView(
                                      Group {
                                        PMHeading(
                                          props: .init(level: .level3, children: trip.title)
                                        )
                                        PMBadge(
                                          props: .init(tone: trip.tone, children: trip.statusLabel)
                                        )
                                      }
                                    )
                                  )
                                )
                                PMStack(
                                  props: .init(
                                    gap: .s1,
                                    children: AnyView(
                                      Group {
                                        PMText(
                                          props: .init(
                                            size: .sm,
                                            tone: .secondary,
                                            children: AnyView(Text(verbatim: trip.place))
                                          )
                                        )
                                        PMText(
                                          props: .init(
                                            size: .sm,
                                            children: AnyView(Text(verbatim: trip.dates))
                                          )
                                        )
                                      }
                                    )
                                  )
                                )
                                PMInline(
                                  props: .init(
                                    gap: .s3,
                                    align: .center,
                                    justify: .between,
                                    wrap: true,
                                    children: AnyView(
                                      Group {
                                        PMText(
                                          props: .init(
                                            size: .sm,
                                            tone: .secondary,
                                            children: AnyView(Text(verbatim: trip.length))
                                          )
                                        )
                                        PMText(
                                          props: .init(
                                            size: .sm,
                                            children: AnyView(
                                              PMRelativeTime(
                                                props: .init(value: trip.starts, format: .long)
                                              )
                                            )
                                          )
                                        )
                                      }
                                    )
                                  )
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                }
              )
            )
          )
        )
      )
    )
  }
}

extension TripsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onFilterChange: { _ in },
    onOpen: { _, _ in },
    onRetry: {},
    onRefresh: {}
  )
}
