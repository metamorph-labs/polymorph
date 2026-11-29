// One trip's itinerary, as a MasterDetailPage: the trip's days are the list,
// each a card of what is on it, and the day picked is the detail, its events as a Timeline and a card for
// each booking that has a ticket. On a phone the page shows the list, then
// the day. Written by hand, because the days and the bookings are lists.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// One day of a trip that has something on it.
struct ItineraryDay: Hashable, Identifiable, Sendable {
  /// Days from the trip's first day.
  var day: Int
  var date: Date
  var items: [Trip.Item]
  var id: Int { day }
}

extension Trip {
  /// The days that hold an item, in order, each with its items by time.
  func days(_ clock: Clock) -> [ItineraryDay] {
    Set(items.map(\.day)).sorted().map { day in
      ItineraryDay(
        day: day, date: clock.day(startInDays + day),
        items: items.filter { $0.day == day }.sorted { $0.time < $1.time })
    }
  }
}

struct ItineraryScreen: View {
  @Environment(AppModel.self) private var app
  #if os(iOS)
    @Environment(\.horizontalSizeClass) private var sizeClass
  #endif
  let trip: Trip
  @State private var picked: Int?

  private var words: Words.Itinerary { app.words.itinerary }

  /// Whether the page has the room to show a day beside the list from the start.
  private var wide: Bool {
    #if os(iOS)
      sizeClass == .regular
    #else
      true
    #endif
  }

  var body: some View {
    let days = trip.days(app.clock)
    let shown = days.first { $0.day == picked } ?? (wide ? days.first : nil)
    let stay = app.stay(trip.stayId)
    PMMasterDetailPage(
      props: .init(
        loadStatus: app.shown(.ready), onRetry: { app.retry() },
        actions: AnyView(
          UI.inline {
            PMBadge(
              props: .init(
                children: app.words.trips.statuses[trip.status.rawValue],
                tone: TripsStore.tone(trip.status)))
            PMButton(
              props: .init(
                icon: .ledger, label: words.budget,
                onClick: { app.router.open(.budget(trip.id)) }, appearance: .outlineNeutral))
          }),
        backLabel: trip.title,
        description: stay.map {
          "\($0.name), \($0.city) · \(app.clock.range(from: app.clock.day(trip.startInDays), nights: trip.nights))"
        },
        detail: shown.map { day in AnyView(DayDetail(trip: trip, day: day)) },
        emptyState: PMEmptyStateProps(icon: .calendar, title: trip.title),
        list: AnyView(list(days, shown: shown)),
        listLabel: trip.title,
        onBack: { picked = nil },
        title: trip.title))
  }

  @ViewBuilder
  private func list(_ days: [ItineraryDay], shown: ItineraryDay?) -> some View {
    let departure = app.clock.departure(of: trip)
    UI.stack(gap: .s4) {
      if let delay = trip.items.compactMap(\.delay).first {
        PMBanner(
          props: .init(children: AnyView(Text(verbatim: delay.message)), tone: .warning))
      }
      if departure > Date() {
        UI.card {
          UI.inline(justify: .between) {
            UI.text(words.countdownLabel, tone: .secondary)
            // Countdown's largest unit is the hour, so it shows in the last
            // day. Until then the days and hours are the app's words, drawn
            // again each minute.
            TimelineView(.everyMinute) { context in
              if let left = app.clock.daysAndHours(until: departure, from: context.date) {
                UI.text(left)
              } else {
                PMCountdown(props: .init(label: words.countdownLabel, until: Clock.iso(departure)))
              }
            }
          }
        }
      }
      if days.isEmpty {
        PMEmptyState(
          props: .init(
            icon: .calendar,
            title: app.words.trips.statuses[trip.status.rawValue] ?? trip.title))
      } else {
        ForEach(days) { day in
          DayCard(trip: trip, day: day, onPick: { picked = day.day })
        }
      }
    }
  }
}

/// One day in the plan: its date, which day of the trip it is, and each thing
/// on it with its time. The whole card opens the day.
struct DayCard: View {
  @Environment(AppModel.self) private var app
  let trip: Trip
  let day: ItineraryDay
  let onPick: @MainActor () -> Void

  var body: some View {
    let label = app.clock.dayLabel(day.date)
    PMCard(
      props: .init(
        children: AnyView(
          UI.stack(gap: .s3) {
            UI.inline(justify: .between) {
              UI.heading(label, level: .level3)
              PMBadge(props: .init(children: "Day \(day.day + 1)", tone: .neutral))
            }
            UI.stack(gap: .s2) {
              ForEach(day.items) { item in
                UI.inline(gap: .s3, wrap: false) {
                  PMIcon(props: .init(name: DayDetail.icon(item.kind), size: .sm))
                  UI.text(item.time, tone: .secondary, size: .sm)
                  UI.text(item.title, size: .sm, lines: 1)
                  if item.delay != nil {
                    PMIcon(props: .init(name: .warning, size: .sm))
                  }
                }
              }
            }
          }),
        href: "day/\(day.day)",
        label: "\(label): \(day.items.map(\.title).joined(separator: ", "))",
        onNavigate: { _ in onPick() }))
  }
}

/// One day: what happens on it, in order, then its bookings with their tickets.
struct DayDetail: View {
  @Environment(AppModel.self) private var app
  let trip: Trip
  let day: ItineraryDay

  private var words: Words.Itinerary { app.words.itinerary }

  static func icon(_ kind: String) -> PMIconRole {
    switch kind {
    case "flight": .send
    case "stay": .home
    case "train": .delivery
    case "food": .time
    default: .favorite
    }
  }

  var body: some View {
    UI.stack(gap: .s5) {
      UI.inline(gap: .s3) {
        UI.heading(app.clock.dayLabel(day.date))
        PMBadge(props: .init(children: "Day \(day.day + 1)", tone: .neutral))
      }
      PMTimeline(
        props: .init(
          events: day.items.map { item in
            PMTimelineEvent(
              title: item.title, time: item.time,
              detail: item.delay.map { "\(item.detail). \($0.message)" } ?? item.detail,
              icon: Self.icon(item.kind), tone: item.delay == nil ? .neutral : .warning)
          },
          label: app.clock.dayLabel(day.date)))
      ForEach(day.items.filter { $0.ticket != nil }) { item in
        UI.card {
          UI.stack(gap: .s3) {
            UI.heading(item.title, level: .level3)
            UI.text("\(item.time) · \(item.detail)", tone: .secondary, size: .sm)
            UI.inline {
              PMDialog(
                props: .init(
                  children: AnyView(
                    UI.stack(gap: .s4, align: .center) {
                      PMQRCode(
                        props: .init(
                          label: "\(words.ticket): \(item.title)", size: .lg,
                          value: item.ticket ?? ""))
                      PMCode(props: .init(children: item.ticket ?? ""))
                    }),
                  description: item.title, title: words.ticket,
                  trigger: AnyView(
                    PMButton(
                      props: .init(
                        icon: .visible, label: words.showTicket, appearance: .outlineNeutral)))))
              PMConfirmDialog(
                props: .init(
                  cancelLabel: words.keepAction, confirmLabel: words.cancelAction,
                  description: words.cancelBody,
                  onConfirm: {
                    app.cancelBooking(item.id, in: trip.id)
                    app.announce(words.cancelled)
                  },
                  title: words.cancelTitle, tone: .danger,
                  trigger: AnyView(
                    PMButton(
                      props: .init(label: words.cancelBooking, appearance: .outlineDanger)))))
            }
          }
        }
      }
    }
  }
}
