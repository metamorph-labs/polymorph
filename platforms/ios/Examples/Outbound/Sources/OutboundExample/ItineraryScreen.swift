// One trip's itinerary, as a MasterDetailPage: the trip's days are the list,
// each a card of what is on it, and the day picked is the detail: its events
// as a Timeline, where an event with a ticket is picked to show its booking
// in a card under the Timeline. On a phone the page shows the list, then the
// day. Written by hand, because the days and their events are lists the
// screen groups and orders itself.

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
        loadStatus: app.shown(.ready),
        onRetry: { app.retry() },
        title: trip.title,
        list: AnyView(list(days, shown: shown)),
        listLabel: trip.title,
        emptyState: PMEmptyStateProps(title: trip.title, icon: .calendar),
        backLabel: trip.title,
        onBack: { picked = nil },
        description: stay.map {
          "\($0.name), \($0.city) · \(app.clock.range(from: app.clock.day(trip.startInDays), nights: trip.nights))"
        },
        actions: AnyView(
          PMInline(gap: .s3, align: .center, wrap: true) {
            PMBadge(
              props: .init(
                tone: TripsStore.tone(trip.status),
                children: app.words.trips.statuses[trip.status.rawValue]))
            PMButton(
              props: .init(
                label: words.budget, appearance: .outlineNeutral, icon: .ledger,
                onClick: { app.router.open(.budget(trip.id)) }))
          }),
        detail: shown.map { day in AnyView(DayDetail(trip: trip, day: day)) }))
  }

  @ViewBuilder
  private func list(_ days: [ItineraryDay], shown: ItineraryDay?) -> some View {
    let departure = app.clock.departure(of: trip)
    PMStack(gap: .s4) {
      if let delay = trip.items.compactMap(\.delay).first {
        PMBanner(
          props: .init(tone: .warning, children: AnyView(Text(verbatim: delay.message))))
      }
      if departure > Date() {
        PMCard {
          PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
            PMText(words.countdownLabel, tone: .secondary)
            PMText {
              PMCountdown(
                until: Clock.iso(departure), label: words.countdownLabel, largestUnit: .day)
            }
          }
        }
      }
      if days.isEmpty {
        PMEmptyState(
          props: .init(
            title: app.words.trips.statuses[trip.status.rawValue] ?? trip.title,
            icon: .calendar))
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
        href: "day/\(day.day)",
        label: "\(label): \(day.items.map(\.title).joined(separator: ", "))",
        onNavigate: { _ in onPick() },
        children: AnyView(
          PMStack(gap: .s3) {
            PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
              PMHeading(label, level: .level3)
              PMBadge(props: .init(tone: .neutral, children: "Day \(day.day + 1)"))
            }
            PMStack(gap: .s2) {
              ForEach(day.items) { item in
                PMInline(gap: .s3, align: .center, wrap: false) {
                  PMIcon(props: .init(name: DayDetail.icon(item.kind), size: .sm))
                  PMText(item.time, size: .sm, tone: .secondary)
                  PMText(item.title, size: .sm, lines: 1)
                  if item.delay != nil {
                    PMIcon(props: .init(name: .warning, size: .sm))
                  }
                }
              }
            }
          })))
  }
}

/// One day: what happens on it, in order. An event with a ticket is picked
/// to show its booking, its ticket and the way to cancel it, under the
/// Timeline; the day opens on its first such event.
struct DayDetail: View {
  @Environment(AppModel.self) private var app
  let trip: Trip
  let day: ItineraryDay
  @State private var picked: String?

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
    let booked = day.items.filter { $0.ticket != nil }
    let shown = booked.first { $0.id == picked } ?? booked.first
    PMStack(gap: .s5) {
      PMInline(gap: .s3, align: .center, wrap: true) {
        PMHeading(app.clock.dayLabel(day.date))
        PMBadge("Day \(day.day + 1)", tone: .neutral)
      }
      PMTimeline(
        events: day.items.map { event($0, shown: shown?.id) },
        label: app.clock.dayLabel(day.date))
      if let item = shown {
        booking(item)
      }
    }
  }

  /// An item as the Timeline draws it. One with a ticket is picked, and is
  /// current while its booking shows.
  private func event(_ item: Trip.Item, shown: String?) -> PMTimelineEvent {
    let detail = item.delay.map { "\(item.detail). \($0.message)" } ?? item.detail
    let tone: PMTimelineTone = item.delay == nil ? .neutral : .warning
    guard item.ticket != nil else {
      return PMTimelineEvent(
        title: item.title, time: item.time, detail: detail, icon: Self.icon(item.kind), tone: tone)
    }
    let pick: @MainActor () -> Void = { picked = item.id }
    return PMTimelineEvent(
      title: item.title, time: item.time, detail: detail, icon: Self.icon(item.kind), tone: tone,
      onSelect: pick, current: item.id == shown)
  }

  /// The picked event's booking: its ticket and the way to cancel it.
  private func booking(_ item: Trip.Item) -> some View {
    PMCard {
      PMStack(gap: .s3) {
        PMHeading(item.title, level: .level3)
        PMText("\(item.time) · \(item.detail)", size: .sm, tone: .secondary)
        PMInline(gap: .s3, align: .center, wrap: true) {
          PMDialog(
            title: words.ticket,
            trigger: {
              PMButton(label: words.showTicket, appearance: .outlineNeutral, icon: .visible)
            },
            description: item.title
          ) {
            PMStack(gap: .s4, align: .center) {
              PMQRCode(
                value: item.ticket ?? "", label: "\(words.ticket): \(item.title)", size: .lg)
              PMCode(item.ticket ?? "")
            }
          }
          PMConfirmDialog(
            title: words.cancelTitle,
            confirmLabel: words.cancelAction,
            onConfirm: {
              app.cancelBooking(item.id, in: trip.id)
              app.announce(words.cancelled)
            },
            description: words.cancelBody,
            tone: .danger,
            cancelLabel: words.keepAction,
            trigger: { PMButton(label: words.cancelBooking, appearance: .outlineDanger) })
        }
      }
    }
  }
}
