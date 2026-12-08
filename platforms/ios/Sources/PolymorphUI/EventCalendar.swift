// EventCalendar (`design/components/event-calendar.md`): events laid out on
// the days and hours they fall on, one period at a time, in a month, a week or
// a day, under a header that names the period, moves to the previous and next
// period and to today, and switches the view.
//
// The layout is the engine's (`eventCalendarLayout` in
// `packages/engine/src/dates/event-calendar.ts`), ported below with
// Foundation's Gregorian calendar: the days a view draws, the lanes an event
// keeps across the days it spans, the columns timed events that overlap share,
// and the names of the period, the days and the hours in the locale. An
// event's times are wall-clock values with no time zone, so the arithmetic and
// the names are computed in UTC, where no daylight-saving change moves them.
// Today and the current time are the reader's, in the device's time zone.
//
// The iOS platform map adapts it. Narrower than 34rem, as on an iPhone, the
// month marks each day that holds events with a `space.2` dot under its
// number, in place of its events, and a press on the day opens it in the day
// view; the week lists its days one under another, each its heading beside its
// whole-day events and then its timed ones, with the time at the end of each
// line. From 34rem, as on an iPad, the month draws a day's events in lanes, at
// most three, or two and how many more, and the week draws seven columns of
// hours. The day view draws its hours at every width. The calendar measures
// its own width, so a calendar in a narrow column of an iPad is drawn as on a
// phone.
//
// The header is the period's name in `text.lg` with tabular figures, the
// Spinner beside it while `loading`, then the controls: Today
// (`outline/neutral/sm`), previous and next (`ghost/neutral/sm`, icon-only,
// named per view) `space.1` apart, and the view switch, a SegmentedControl at
// `sm`. On a phone the controls are a line of their own. An event is its
// tone's subtle fill with a rule of its solid colour on its start edge; the
// side it continues from or to has no rule, no margin and no radius, so the
// days of one event join. Nothing moves: a new period replaces the old one.
//
// Each event with an `href` is a SwiftUI `Link`, routed through `onNavigate`
// when the app gives it (`link.md` §Routing); without one, a Button that
// calls `onSelect` with its id when the calendar has it; otherwise text. An
// event takes its press where it is drawn at least the hit target tall: in a
// row of the phone's week and in the day view, whose whole-day events are rows
// too. A lane of the iPad's month or week is one line of `text.xs`, and a
// week's column shares its width between the events that overlap, so there an
// event is drawn for reading and its day's button opens the day. Each is named
// by its title and its time. A day of the month is a button named by
// its date and its count of events, its value the calendar's word for today
// on today. In the week and the day each day is a group named the same way,
// with its whole-day events in a group named "All day". The hour labels and
// the current-time line are hidden: each event says its own time. The period's
// name is a header and is announced when it changes.

import PolymorphTokens
import SwiftUI

public struct PMEventCalendar: PMEventCalendarRendering {
  @Environment(\.locale) private var environmentLocale
  @State private var ownView: PMEventCalendarView
  /// The calendar's own date; `nil` is today.
  @State private var ownDate: PMCalendarDate?
  private let props: PMEventCalendarProps

  public init(props: PMEventCalendarProps) {
    self.props = props
    _ownView = State(initialValue: props.defaultView ?? .month)
    _ownDate = State(initialValue: props.defaultDate)
  }

  public var body: some View {
    let locale = props.locale.map(Locale.init(identifier:)) ?? environmentLocale
    let days = EventCalendarDays(locale: locale, firstDayOfWeek: props.firstDayOfWeek)
    let today = days.today()
    let view = props.view ?? ownView
    let date = days.day(props.date ?? ownDate ?? days.value(today))
    let layout = EventCalendarLayout(
      view: view, date: date, events: props.events, days: days, today: today)
    let words = EventCalendarWords(
      messages: props.messages ?? PMStrings.eventCalendarMessages, given: props.messages != nil)
    let model = EventCalendarModel(
      layout: layout, words: words, loading: props.loading ?? false, onSelect: props.onSelect,
      onNavigate: props.onNavigate,
      step: { by in change(view: view, date: days.step(view, date, by: by), days: days) },
      today: { change(view: view, date: today, days: days) },
      choose: { next in change(view: next, date: date, days: days) },
      open: { day in change(view: .day, date: day, days: days) })

    ViewThatFits(in: .horizontal) {
      EventCalendarForm(model: model, phone: false)
        .frame(
          minWidth: PMRecipe.eventCalendarPhoneBelow, idealWidth: PMRecipe.eventCalendarPhoneBelow,
          maxWidth: .infinity, alignment: .topLeading)
      EventCalendarForm(model: model, phone: true)
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(props.label))
    .pmMember("EventCalendar", attributes(layout, days: days))
  }

  /// Shows `date` in `view`, reports each that changed, and announces the
  /// period's new name, because the days below cannot say it changed.
  private func change(view next: PMEventCalendarView, date day: Int, days: EventCalendarDays) {
    let current = props.view ?? ownView
    let shown = days.day(props.date ?? ownDate ?? days.value(days.today()))
    guard next != current || day != shown else { return }
    if day != shown {
      ownDate = days.value(day)
      props.onDateChange?(days.value(day))
    }
    if next != current {
      ownView = next
      props.onViewChange?(next)
    }
    AccessibilityNotification.Announcement(days.title(next, day)).post()
  }

  private func attributes(_ layout: EventCalendarLayout, days: EventCalendarDays)
    -> [String: String]
  {
    var attributes = [
      "view": layout.view.rawValue, "start": days.iso(layout.start), "end": days.iso(layout.end),
    ]
    if props.loading == true { attributes["loading"] = "true" }
    return attributes
  }
}

// MARK: - The days

/// The Gregorian calendar of the locale, in UTC, and the names it writes: an
/// event's wall-clock times as day and minute counts from 1970-01-01, so a day
/// is an integer and no time zone moves one.
struct EventCalendarDays {
  let calendar: Calendar
  let locale: Locale
  /// The week's first day, 0 being Sunday.
  let firstWeekday: Int

  private static let secondsPerMinute = 60
  static let minutesPerHour = 60
  static let hoursPerDay = 24
  static let minutesPerDay = minutesPerHour * hoursPerDay
  private static let daysPerWeek = 7
  /// 1970-01-01, day 0, was a Thursday.
  private static let thursday = 4

  init(locale: Locale, firstDayOfWeek: PMFirstDayOfWeek?) {
    var calendar = PMDates.calendar(locale, firstWeekday: firstDayOfWeek.map { $0.rawValue + 1 })
    calendar.timeZone = .gmt
    self.calendar = calendar
    self.locale = locale
    firstWeekday = calendar.firstWeekday - 1
  }

  /// The day a date falls on, counted from 1970-01-01.
  func day(_ value: PMCalendarDate) -> Int {
    let date =
      calendar.date(
        from: DateComponents(year: Int(value.year), month: Int(value.month), day: Int(value.day)))
      ?? Date(timeIntervalSince1970: 0)
    let seconds = Int(date.timeIntervalSince1970.rounded(.down))
    return Int((Double(seconds) / Double(Self.secondsPerMinute * Self.minutesPerDay)).rounded(.down))
  }

  /// The minute a date with a time falls on, counted from 1970-01-01.
  func minute(_ value: PMCalendarDate) -> Int {
    day(value) * Self.minutesPerDay + Int(value.hour ?? 0) * Self.minutesPerHour
      + Int(value.minute ?? 0)
  }

  func moment(_ day: Int) -> Date {
    Date(timeIntervalSince1970: TimeInterval(day * Self.minutesPerDay * Self.secondsPerMinute))
  }

  private func moment(minute: Int) -> Date {
    Date(timeIntervalSince1970: TimeInterval(minute * Self.secondsPerMinute))
  }

  func value(_ day: Int) -> PMCalendarDate {
    PMDates.value(moment(day), in: calendar)
  }

  /// The reader's today, in the device's time zone.
  func today() -> Int {
    day(PMDates.value(Date(), in: PMDates.calendar(locale)))
  }

  /// The day's place in its week, 0 being Sunday.
  func weekday(_ day: Int) -> Int {
    ((day + Self.thursday) % Self.daysPerWeek + Self.daysPerWeek) % Self.daysPerWeek
  }

  func weekStart(_ day: Int) -> Int {
    day - (weekday(day) - firstWeekday + Self.daysPerWeek) % Self.daysPerWeek
  }

  /// The first and last day of the month a day is in.
  func month(_ day: Int) -> (start: Int, end: Int) {
    let parts = value(day)
    let start = self.day(PMCalendarDate(year: parts.year, month: parts.month, day: 1))
    let length = calendar.range(of: .day, in: .month, for: moment(start))?.count ?? 1
    return (start, start + length - 1)
  }

  /// The period a view shows around a day.
  func range(_ view: PMEventCalendarView, _ day: Int) -> (start: Int, end: Int) {
    switch view {
    case .month: month(day)
    case .week: (weekStart(day), weekStart(day) + Self.daysPerWeek - 1)
    case .day: (day, day)
    }
  }

  /// The day a step to the next (`1`) or previous (`-1`) period moves to.
  func step(_ view: PMEventCalendarView, _ day: Int, by: Int) -> Int {
    switch view {
    case .month:
      let next = calendar.date(byAdding: .month, value: by, to: moment(day)) ?? moment(day)
      return self.day(PMDates.value(next, in: calendar))
    case .week: return day + by * Self.daysPerWeek
    case .day: return day + by
    }
  }

  private func style() -> Date.FormatStyle {
    Date.FormatStyle(locale: locale, calendar: calendar, timeZone: .gmt)
  }

  /// The period's name: "July 2026", "Jul 13 – 19, 2026", "Wednesday, July 15, 2026".
  func title(_ view: PMEventCalendarView, _ day: Int) -> String {
    switch view {
    case .month: return moment(day).formatted(style().month(.wide).year())
    case .day: return long(day)
    case .week:
      let (start, end) = range(view, day)
      let style = Date.IntervalFormatStyle(
        date: .abbreviated, time: .omitted, locale: locale, calendar: calendar, timeZone: .gmt)
      return (moment(start)..<moment(end)).formatted(style)
    }
  }

  /// The whole date in the locale's words, "Wednesday, July 15, 2026".
  func long(_ day: Int) -> String {
    moment(day).formatted(style().weekday(.wide).month(.wide).day().year())
  }

  func shortWeekday(_ day: Int) -> String {
    moment(day).formatted(style().weekday(.abbreviated))
  }

  func number(_ day: Int) -> String {
    Int(value(day).day).formatted(.number.locale(locale))
  }

  /// `2026-07-15`, the identifier's form of a day.
  func iso(_ day: Int) -> String {
    let parts = value(day)
    return String(format: "%04d-%02d-%02d", Int(parts.year), Int(parts.month), Int(parts.day))
  }

  /// A time of day in the locale's clock, "10:00 AM".
  func time(_ minute: Int) -> String {
    moment(minute: minute).formatted(
      Date.FormatStyle(
        date: .omitted, time: .shortened, locale: locale, calendar: calendar, timeZone: .gmt))
  }

  /// From one time to another, "10:00 – 11:30 AM".
  func times(_ from: Int, _ to: Int) -> String {
    let style = Date.IntervalFormatStyle(
      date: .omitted, time: .shortened, locale: locale, calendar: calendar, timeZone: .gmt)
    return (moment(minute: from)..<moment(minute: to)).formatted(style)
  }

  /// The hour labels, one per hour from midnight: "9 AM" where the locale's
  /// clock has twelve hours, "09:00" where it has twenty-four.
  func hours() -> [String] {
    let pattern = DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: locale) ?? ""
    let twelve = pattern.contains("a")
    let format =
      twelve
      ? style().hour()
      : style().hour(.twoDigits(amPM: .omitted)).minute(.twoDigits)
    return (0..<Self.hoursPerDay).map { moment(minute: $0 * Self.minutesPerHour).formatted(format) }
  }
}

// MARK: - The layout

/// One event drawn on one day.
struct EventCalendarItem: Identifiable {
  let event: PMEventCalendarEvent
  /// The event's id and the day's, unique within one layout.
  let id: String
  /// The row the event takes in its day, the same on every day it spans.
  let lane: Int
  /// It began on an earlier day, so its start edge is not drawn.
  let before: Bool
  /// It goes on to a later day, so its end edge is not drawn.
  let after: Bool
  /// The month's start time on the day it starts; the hours' time from start to end.
  let time: String
  /// On the hours: its start and length as fractions of the day, and its
  /// column among the events it overlaps.
  var top: CGFloat = 0
  var height: CGFloat = 0
  var column = 0
  var columns = 1
}

/// One day a view draws.
struct EventCalendarDay: Identifiable {
  let id: Int
  let label: String
  let weekday: String
  let number: String
  let today: Bool
  /// How many events fall on the day, those not drawn included.
  let count: Int
  /// The month's drawn events, or the week's and the day's whole-day ones, by lane.
  let items: [EventCalendarItem]
  /// How many events of the month's day are not drawn.
  let more: Int
  /// How many lanes the whole-day events take across the view.
  let lanes: Int
  /// The events on the hours, in time order.
  let timed: [EventCalendarItem]
}

/// An event's days and how it is drawn.
private struct EventCalendarSpan {
  let event: PMEventCalendarEvent
  let index: Int
  let first: Int
  let last: Int
  let start: Int
  let end: Int
  /// A whole day or longer: drawn with the whole-day events, never on the hours.
  let long: Bool

  init(_ event: PMEventCalendarEvent, index: Int, days: EventCalendarDays) {
    self.event = event
    self.index = index
    start = days.minute(event.start)
    end = days.minute(event.end)
    first = days.day(event.start)
    let allDay = event.allDay ?? false
    var last: Int
    if allDay {
      last = days.day(event.end)
    } else if end <= start {
      last = first
    } else {
      // A timed event ends at its end, so an end at midnight leaves that day untouched.
      let ends = days.day(event.end)
      last = end == ends * EventCalendarDays.minutesPerDay ? ends - 1 : ends
    }
    self.last = max(last, first)
    long = allDay || end - start >= EventCalendarDays.minutesPerDay
  }

  func covers(_ day: Int) -> Bool { first <= day && last >= day }

  /// The order events are laid out and read in: the earlier first day, then
  /// the longer, then a whole-day event before a timed one, then the earlier
  /// start, then the caller's order.
  static func ordered(_ a: Self, _ b: Self) -> Bool {
    if a.first != b.first { return a.first < b.first }
    if a.last - a.first != b.last - b.first { return a.last - a.first > b.last - b.first }
    if a.long != b.long { return a.long }
    if a.start != b.start { return a.start < b.start }
    return a.index < b.index
  }
}

/// A timed event on one day's hours, in minutes from the day's start: where
/// it is drawn from and to, and where it reaches for overlapping, at least the
/// least length.
private struct EventCalendarSlot {
  let span: EventCalendarSpan
  let start: Int
  let end: Int
  let reach: Int

  /// The earlier start first, then the longer, then the caller's order.
  static func ordered(_ a: Self, _ b: Self) -> Bool {
    if a.start != b.start { return a.start < b.start }
    if a.end != b.end { return a.end > b.end }
    return a.span.index < b.span.index
  }
}

/// The layout of a view around a day: the engine's `eventCalendarLayout`.
struct EventCalendarLayout {
  let view: PMEventCalendarView
  let start: Int
  let end: Int
  let title: String
  /// The month's column headers from the week's first day.
  let weekdays: [String]
  /// The month's weeks; a day of a neighbouring month is `nil`.
  let weeks: [[EventCalendarDay?]]
  /// The week's or the day's days.
  let days: [EventCalendarDay]
  /// The hour the hours open at: the working hour, or the first event's when earlier.
  let firstHour: Int
  /// The hour labels.
  let hours: [String]

  init(
    view: PMEventCalendarView, date: Int, events: [PMEventCalendarEvent],
    days: EventCalendarDays, today: Int
  ) {
    let (start, end) = days.range(view, date)
    let spans = events.enumerated()
      .map { EventCalendarSpan($1, index: $0, days: days) }
      .filter { $0.first <= end && $0.last >= start }
    self.view = view
    self.start = start
    self.end = end
    title = days.title(view, date)
    hours = days.hours()
    firstHour = spans.filter { !$0.long && $0.first >= start }
      .map { Int($0.event.start.hour ?? 0) }
      .reduce(PMRecipe.eventCalendarWorkingHour, min)

    let named = { (day: Int, count: Int, items: [EventCalendarItem], more: Int, lanes: Int, timed: [EventCalendarItem]) in
      EventCalendarDay(
        id: day, label: days.long(day), weekday: days.shortWeekday(day), number: days.number(day),
        today: day == today, count: count, items: items, more: more, lanes: lanes, timed: timed)
    }

    if view == .month {
      let first = days.weekStart(start)
      weekdays = (0..<7).map { days.shortWeekday(first + $0) }
      var weeks: [[EventCalendarDay?]] = []
      var week = first
      while week <= end {
        let row = (0..<7).map { week + $0 }.map { $0 >= start && $0 <= end ? $0 : nil }
        let placed = Self.lanes(row, spans)
        weeks.append(
          row.enumerated().map { column, day in
            guard let day else { return nil }
            let on = placed[column]
            let lanes = on.map { $0.lane + 1 }.max() ?? 0
            let most = PMRecipe.eventCalendarMonthLanes
            let limit = lanes > most ? most - 1 : most
            let items = on.filter { $0.lane < limit }.map { span, lane in
              Self.item(
                span, day: day, lane: lane,
                time: !span.long && span.first == day ? days.time(span.start) : "")
            }
            return named(day, on.count, items, on.count - items.count, 0, [])
          })
        week += 7
      }
      self.weeks = weeks
      self.days = []
      return
    }

    weekdays = []
    weeks = []
    let row = Array(start...end)
    let whole = Self.lanes(row, spans.filter(\.long))
    let lanes = whole.flatMap { $0.map { $0.lane + 1 } }.max() ?? 0
    self.days = row.enumerated().map { column, day in
      let allDay = whole[column].map { Self.item($0.span, day: day, lane: $0.lane, time: "") }
      let timed = Self.hours(day, spans, days: days)
      return named(day, allDay.count + timed.count, allDay, 0, lanes, timed)
    }
  }

  private static func item(_ span: EventCalendarSpan, day: Int, lane: Int, time: String)
    -> EventCalendarItem
  {
    EventCalendarItem(
      event: span.event, id: "\(span.event.id)@\(day)", lane: lane, before: span.first < day,
      after: span.last > day, time: time)
  }

  /// Lays a row of days out in lanes: each event takes the lowest lane free
  /// on every day of the row it covers, so an event that spans days stays in
  /// one lane across them. Per day, its events and their lanes, by lane.
  private static func lanes(_ row: [Int?], _ spans: [EventCalendarSpan])
    -> [[(span: EventCalendarSpan, lane: Int)]]
  {
    var placed = row.map { _ in [(span: EventCalendarSpan, lane: Int)]() }
    var taken: [[Bool]] = []
    for span in spans.sorted(by: EventCalendarSpan.ordered) {
      let columns = row.indices.filter { row[$0].map(span.covers) ?? false }
      if columns.isEmpty { continue }
      var lane = 0
      while columns.contains(where: { lane < taken.count && taken[lane][$0] }) { lane += 1 }
      while taken.count <= lane { taken.append(row.map { _ in false }) }
      for column in columns {
        taken[lane][column] = true
        placed[column].append((span, lane))
      }
    }
    return placed.map { $0.sorted { $0.lane < $1.lane } }
  }

  /// The events on a day's hours, in time order, each with its place and its
  /// share of the width: events that overlap, directly or through another,
  /// share it, each in the first column free at its start.
  private static func hours(_ day: Int, _ spans: [EventCalendarSpan], days: EventCalendarDays)
    -> [EventCalendarItem]
  {
    let whole = EventCalendarDays.minutesPerDay
    let opens = day * whole
    let clamp = { (minute: Int) in min(whole, max(0, minute - opens)) }
    let laid: [EventCalendarSlot] =
      spans
      .filter { !$0.long && $0.covers(day) }
      .map { span in
        let start = clamp(span.start)
        let end = max(start, clamp(span.end))
        let reach = min(whole, max(end, start + PMRecipe.eventCalendarLeastMinutes))
        return EventCalendarSlot(span: span, start: start, end: end, reach: reach)
      }
      .sorted(by: EventCalendarSlot.ordered)

    var items: [EventCalendarItem] = []
    var cluster: [(slot: EventCalendarSlot, column: Int)] = []
    var columnsEnd: [Int] = []
    var clusterEnd = -1
    let close = {
      for (slot, column) in cluster {
        let span = slot.span
        let time = span.end > span.start ? days.times(span.start, span.end) : days.time(span.start)
        var drawn = item(span, day: day, lane: 0, time: time)
        drawn.top = CGFloat(slot.start) / CGFloat(whole)
        drawn.height = CGFloat(slot.end - slot.start) / CGFloat(whole)
        drawn.column = column
        drawn.columns = columnsEnd.count
        items.append(drawn)
      }
      cluster = []
      columnsEnd = []
    }
    for slot in laid {
      if slot.start >= clusterEnd { close() }
      let column = columnsEnd.firstIndex { $0 <= slot.start } ?? columnsEnd.count
      if column == columnsEnd.count {
        columnsEnd.append(slot.reach)
      } else {
        columnsEnd[column] = slot.reach
      }
      cluster.append((slot, column))
      clusterEnd = max(clusterEnd, slot.reach)
    }
    close()
    return items
  }
}

// MARK: - The drawing

/// What every part of the drawing reads: the layout, the words and the
/// calendar's actions.
private struct EventCalendarModel {
  let layout: EventCalendarLayout
  let words: EventCalendarWords
  let loading: Bool
  let onSelect: (@MainActor (String) -> Void)?
  let onNavigate: (@MainActor (String) -> Void)?
  let step: @MainActor (Int) -> Void
  let today: @MainActor () -> Void
  let choose: @MainActor (PMEventCalendarView) -> Void
  let open: @MainActor (Int) -> Void
}

/// The words the calendar writes: the app's `messages`, or the spec's
/// English, which says "no events" for a day with none.
@MainActor
private struct EventCalendarWords {
  let messages: PMEventCalendarMessages
  let given: Bool

  func count(_ count: Int) -> String {
    !given && count == 0 ? PMStrings.eventCalendarNoEvents : messages.events(Double(count))
  }

  /// A day's name: its date and its count of events.
  func name(_ day: EventCalendarDay) -> String {
    "\(day.label), \(count(day.count))"
  }

  func previous(_ view: PMEventCalendarView) -> String {
    switch view {
    case .month: messages.previousMonth
    case .week: messages.previousWeek
    case .day: messages.previousDay
    }
  }

  func next(_ view: PMEventCalendarView) -> String {
    switch view {
    case .month: messages.nextMonth
    case .week: messages.nextWeek
    case .day: messages.nextDay
    }
  }

  func option(_ view: PMEventCalendarView) -> String {
    switch view {
    case .month: messages.month
    case .week: messages.week
    case .day: messages.day
    }
  }
}

/// The header over the view the calendar shows, in its phone form or its full one.
private struct EventCalendarForm: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let phone: Bool

  var body: some View {
    let layout = model.layout
    VStack(alignment: .leading, spacing: theme.defaultDensity.space.s4) {
      EventCalendarHeader(model: model, phone: phone)
      switch layout.view {
      case .month:
        EventCalendarMonth(model: model, phone: phone)
      case .week where phone:
        EventCalendarWeekList(model: model)
      default:
        EventCalendarHours(model: model)
      }
    }
  }
}

private struct EventCalendarHeader: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let phone: Bool

  var body: some View {
    let space = theme.defaultDensity.space
    if phone {
      VStack(alignment: .leading, spacing: space.s3) {
        period
        controls
      }
    } else {
      HStack(spacing: space.s3) {
        period
        Spacer(minLength: 0)
        controls
      }
    }
  }

  private var period: some View {
    HStack(spacing: theme.defaultDensity.space.s3) {
      Text(model.layout.title)
        .pmTextStyle(theme.text.lg)
        .pmTabularFigures(true)
        .foregroundStyle(theme.colors.textPrimary.color)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityAddTraits(.isHeader)
      if model.loading {
        PMSpinner(props: PMSpinnerProps(size: .sm, label: model.words.messages.loading))
      }
    }
  }

  private var controls: some View {
    let space = theme.defaultDensity.space
    let words = model.words
    let view = model.layout.view
    return HStack(spacing: space.s3) {
      HStack(spacing: space.s1) {
        PMButton(
          props: PMButtonProps(
            label: words.messages.today, appearance: .outlineNeutral, size: .sm,
            onClick: model.today))
        PMButton(
          props: PMButtonProps(
            label: words.previous(view), appearance: .ghostNeutral, size: .sm, icon: .previous,
            iconOnly: true, onClick: { model.step(-1) }))
        PMButton(
          props: PMButtonProps(
            label: words.next(view), appearance: .ghostNeutral, size: .sm, icon: .next,
            iconOnly: true, onClick: { model.step(1) }))
      }
      PMSegmentedControl(
        props: PMSegmentedControlProps(
          options: PMEventCalendarView.allCases.map {
            PMSegmentedControlOption(value: $0.rawValue, label: words.option($0))
          },
          label: words.messages.view, value: view.rawValue,
          onChange: { value in PMEventCalendarView(rawValue: value).map(model.choose) },
          size: .sm))
    }
  }
}

// MARK: The month

private struct EventCalendarMonth: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let phone: Bool

  var body: some View {
    let layout = model.layout
    VStack(spacing: 0) {
      // Each day's name says its weekday, so the row is not spoken.
      HStack(spacing: 0) {
        ForEach(Array(layout.weekdays.enumerated()), id: \.offset) { _, name in
          Text(name)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(theme.colors.textMuted.color)
            .lineLimit(1)
            .frame(maxWidth: .infinity)
            .padding(.vertical, theme.defaultDensity.space.s2)
        }
      }
      .accessibilityHidden(true)
      ForEach(Array(layout.weeks.enumerated()), id: \.offset) { _, week in
        HStack(spacing: 0) {
          ForEach(Array(week.enumerated()), id: \.offset) { _, day in
            if let day {
              if phone {
                EventCalendarMarkedDay(model: model, day: day)
              } else {
                EventCalendarFullDay(model: model, day: day)
              }
            } else {
              // A day of a neighbouring month only holds its column.
              theme.colors.bgSubtle.color
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .overlay { EventCalendarCellEdge() }
            }
          }
        }
        .fixedSize(horizontal: false, vertical: true)
      }
    }
    .background(theme.colors.bgSurface.color)
  }
}

/// A cell's `1px` border: drawn on the cell's edge, so two cells that touch share one line.
private struct EventCalendarCellEdge: View {
  @Environment(\.pmTheme) private var theme

  var body: some View {
    Rectangle()
      .stroke(theme.colors.borderSubtle.color, lineWidth: PMGeometry.hairline)
      .allowsHitTesting(false)
      .accessibilityHidden(true)
  }
}

/// The day's number in its `space.6` circle: `text.secondary`, and today
/// `accent.text` inside an `accent.bg` hairline, a border and never a fill.
private struct EventCalendarDayNumber: View {
  @Environment(\.pmTheme) private var theme
  let day: EventCalendarDay

  var body: some View {
    let colors = theme.colors
    let side = theme.defaultDensity.space.s6
    Text(day.number)
      .pmTextStyle(theme.text.xs)
      .pmTabularFigures(true)
      .foregroundStyle((day.today ? colors.accentText : colors.textSecondary).color)
      .frame(width: side, height: side)
      .overlay {
        if day.today {
          Circle().strokeBorder(colors.accentBg.color, lineWidth: PMGeometry.hairline)
        }
      }
  }
}

/// A day of the month on a phone: its number, and a dot under it when it
/// holds events. The whole cell, the hit target tall, is the button that
/// opens the day.
private struct EventCalendarMarkedDay: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let day: EventCalendarDay

  var body: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    Button {
      model.open(day.id)
    } label: {
      VStack(spacing: space.s1) {
        EventCalendarDayNumber(day: day)
        Circle()
          .fill((day.today ? colors.accentBg : colors.textMuted).color)
          .frame(width: space.s2, height: space.s2)
          .opacity(day.count > 0 ? 1 : 0)
      }
      .padding(.top, space.s1)
      .frame(maxWidth: .infinity, minHeight: theme.defaultDensity.hitTarget, alignment: .top)
    }
    .buttonStyle(EventCalendarDayStyle())
    .overlay { EventCalendarCellEdge() }
    .modifier(EventCalendarDayName(name: model.words.name(day), today: day.today, word: model.words.messages.today))
    .pmMember("EventCalendar", EventCalendarDayName.attributes(day))
  }
}

/// A day of the month at full width: its number at the cell's start, its
/// lanes and how many more. The cell is the button that opens the day, under
/// the events, which are drawn for reading and leave a press to the cell. The
/// cell holds the number and four lanes, so a week's rows are as tall as each
/// other.
private struct EventCalendarFullDay: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let day: EventCalendarDay

  var body: some View {
    let space = theme.defaultDensity.space
    let most = PMRecipe.eventCalendarMonthLanes
    let shown = day.more > 0 ? most - 1 : most
    ZStack(alignment: .topLeading) {
      Button {
        model.open(day.id)
      } label: {
        EventCalendarDayNumber(day: day)
          .padding(space.s1)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
      .buttonStyle(EventCalendarDayStyle())
      .modifier(EventCalendarDayName(name: model.words.name(day), today: day.today, word: model.words.messages.today))
      .pmMember("EventCalendar", EventCalendarDayName.attributes(day))
      VStack(alignment: .leading, spacing: space.s1) {
        ForEach(0..<shown, id: \.self) { lane in
          if let item = day.items.first(where: { $0.lane == lane }) {
            EventCalendarEvent(model: model, item: item, form: .lane, reads: true)
              .allowsHitTesting(false)
          } else {
            EventCalendarLanePlaceholder()
          }
        }
        if day.more > 0 {
          // The day's name says how many events it holds, so this is for the eye.
          Text(model.words.messages.more(Double(day.more)))
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(theme.colors.textSecondary.color)
            .lineLimit(1)
            .padding(.horizontal, space.s3)
            .padding(.top, space.s1)
            .accessibilityHidden(true)
        }
      }
      .padding(.top, space.s6 + space.s3)
      .padding(.bottom, space.s1)
    }
    .background(alignment: .top) {
      // The cell's least height: the number and four lanes.
      VStack(spacing: space.s1) {
        ForEach(0..<(most + 1), id: \.self) { _ in EventCalendarLanePlaceholder() }
      }
      .padding(.top, space.s6 + space.s3)
      .padding(.bottom, space.s1)
      .hidden()
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .overlay { EventCalendarCellEdge() }
  }
}

/// An empty lane, which keeps its height so an event that spans days stays level.
private struct EventCalendarLanePlaceholder: View {
  @Environment(\.pmTheme) private var theme

  var body: some View {
    Text(" ")
      .pmTextStyle(theme.text.xs)
      .padding(.vertical, theme.defaultDensity.space.s1)
      .frame(maxWidth: .infinity)
      .hidden()
      .accessibilityHidden(true)
  }
}

/// A day's cell under a press or the pointer: the `bg.subtle` wash.
private struct EventCalendarDayStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    EventCalendarDayCell(pressed: configuration.isPressed) { configuration.label }
  }
}

private struct EventCalendarDayCell<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let motion = theme.defaultMotion
    let active = pressed || hovering
    label()
      .background(active ? theme.colors.bgSubtle.color : .clear)
      .contentShape(.rect)
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .onHover { hovering = $0 }
  }
}

/// A day's name, its date and its count of events, and today's value: the
/// calendar's word for today, the web's `aria-current="date"`.
private struct EventCalendarDayName: ViewModifier {
  let name: String
  let today: Bool
  let word: String

  func body(content: Content) -> some View {
    if today {
      content.accessibilityLabel(Text(name)).accessibilityValue(Text(word))
    } else {
      content.accessibilityLabel(Text(name))
    }
  }

  static func attributes(_ day: EventCalendarDay) -> [String: String] {
    var attributes = ["part": "day"]
    if day.today { attributes["today"] = "true" }
    return attributes
  }
}

// MARK: The week on a phone

/// The week's days one under another: each day's heading, `space.9` wide,
/// the button that opens the day, beside its whole-day events and then its
/// timed ones, with no hours.
private struct EventCalendarWeekList: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel

  var body: some View {
    let space = theme.defaultDensity.space
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    VStack(spacing: 0) {
      ForEach(Array(model.layout.days.enumerated()), id: \.element.id) { index, day in
        if index > 0 { PMRule(theme.colors.borderSubtle) }
        HStack(alignment: .top, spacing: space.s3) {
          EventCalendarHeading(model: model, day: day, opens: true)
            .frame(width: space.s9)
          VStack(alignment: .leading, spacing: space.s1) {
            if !day.items.isEmpty {
              VStack(alignment: .leading, spacing: space.s1) {
                ForEach(day.items) { item in
                  EventCalendarEvent(model: model, item: item, form: .row)
                }
              }
              .accessibilityElement(children: .contain)
              .accessibilityLabel(Text(model.words.messages.allDay))
            }
            ForEach(day.timed) { item in
              EventCalendarEvent(model: model, item: item, form: .row)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(space.s2)
        .accessibilityElement(children: .contain)
        .modifier(EventCalendarDayName(name: model.words.name(day), today: day.today, word: model.words.messages.today))
      }
    }
    .background(theme.colors.bgSurface.color, in: shape)
    .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: PMGeometry.hairline) }
  }
}

/// A day's weekday over its number, the number a `control-height-sm` circle
/// in `text.lg`, today's inside an `accent.bg` hairline. In the week it is the
/// button that opens the day; in the day it is text the day's group names.
private struct EventCalendarHeading: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let day: EventCalendarDay
  let opens: Bool

  var body: some View {
    if opens {
      Button {
        model.open(day.id)
      } label: {
        face
      }
      .buttonStyle(EventCalendarHeadingStyle())
      .accessibilityLabel(Text(day.label))
      .pmMember("EventCalendar", ["part": "heading"])
    } else {
      face.accessibilityHidden(true)
    }
  }

  private var face: some View {
    let colors = theme.colors
    let density = theme.defaultDensity
    let side = density.controlHeight.sm
    return VStack(spacing: density.space.s1) {
      Text(day.weekday)
        .pmTextStyle(theme.text.xs)
        .foregroundStyle(colors.textMuted.color)
        .lineLimit(1)
      Text(day.number)
        .pmTextStyle(theme.text.lg)
        .pmTabularFigures(true)
        .foregroundStyle((day.today ? colors.accentText : colors.textPrimary).color)
        .frame(minWidth: side, minHeight: side)
        .overlay {
          if day.today {
            Capsule().strokeBorder(colors.accentBg.color, lineWidth: PMGeometry.hairline)
          }
        }
    }
    .padding(.vertical, density.space.s1)
    .padding(.horizontal, density.space.s3)
  }
}

/// A heading under a press or the pointer: the `bg.subtle` wash in `radius.md`.
private struct EventCalendarHeadingStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    EventCalendarHeadingFace(pressed: configuration.isPressed) { configuration.label }
  }
}

private struct EventCalendarHeadingFace<Label: View>: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let pressed: Bool
  @ViewBuilder let label: () -> Label

  var body: some View {
    let motion = theme.defaultMotion
    let active = pressed || hovering
    label()
      .background(
        active ? theme.colors.bgSubtle.color : .clear,
        in: RoundedRectangle(cornerRadius: theme.radius.md)
      )
      .contentShape(.rect)
      .pmHitTarget()
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .onHover { hovering = $0 }
  }
}

// MARK: The hours

/// The hours of a week or a day: the gutter of hour labels and a column per
/// day, each its head (its heading and its whole-day events in lanes, every
/// head as tall as the tallest) over its 24 hours, `space.8` each, a
/// `border.subtle` line at each. At most ten hours show; the rest scroll, and
/// the hours open at the working day.
private struct EventCalendarHours: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  let model: EventCalendarModel

  var body: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let layout = model.layout
    let hour = space.s8
    let day = hour * CGFloat(EventCalendarDays.hoursPerDay)
    let shown = min(day, hour * PMRecipe.eventCalendarHoursShown)
    // The hour the hours open at, with its label's line above it, so the label shows whole.
    let opening = max(0, hour * CGFloat(layout.firstHour) - theme.text.xs.size * theme.text.xs.lineHeight)
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)

    VStack(spacing: 0) {
      HStack(alignment: .top, spacing: 0) {
        Color.clear.frame(width: hour)
        ForEach(layout.days) { each in
          EventCalendarHead(model: model, day: each)
            .frame(maxWidth: .infinity)
            .overlay(alignment: .leading) { PMRule(colors.borderSubtle, axis: .vertical) }
        }
      }
      .padding(.vertical, space.s2)
      PMRule(colors.borderSubtle)
      Group {
        if scrolls {
          ScrollViewReader { proxy in
            ScrollView(.vertical) {
              VStack(spacing: 0) {
                Color.clear.frame(height: opening)
                Color.clear.frame(height: 0).id(EventCalendarHours.opens)
                Color.clear.frame(height: day - opening)
              }
              .frame(maxWidth: .infinity)
              .overlay(alignment: .top) { grid(day: day) }
            }
            .onAppear { proxy.scrollTo(EventCalendarHours.opens, anchor: .top) }
            .onChange(of: "\(layout.view.rawValue)\(layout.start)\(layout.firstHour)") {
              proxy.scrollTo(EventCalendarHours.opens, anchor: .top)
            }
          }
        } else {
          // What the hours show at rest: the window from the working day.
          grid(day: day)
            .offset(y: -min(opening, day - shown))
            .frame(height: shown, alignment: .top)
            .clipped()
        }
      }
      .frame(height: shown)
    }
    .background(colors.bgSurface.color, in: shape)
    .clipShape(shape)
    .overlay { shape.strokeBorder(colors.borderSubtle.color, lineWidth: PMGeometry.hairline) }
  }

  private static let opens = "event-calendar-opens"

  private func grid(day: CGFloat) -> some View {
    let colors = theme.colors
    return HStack(alignment: .top, spacing: 0) {
      EventCalendarGutter(hours: model.layout.hours)
      ForEach(model.layout.days) { each in
        EventCalendarBody(model: model, day: each)
          .frame(maxWidth: .infinity)
          .overlay(alignment: .leading) { PMRule(colors.borderSubtle, axis: .vertical) }
      }
    }
    .frame(height: day, alignment: .top)
  }
}

/// A day's head: its heading, the button that opens the day in the week, and
/// its whole-day events. The week draws them for reading in the lanes the
/// view's whole-day events take. The day view draws each as a row the hit
/// target tall, which takes its press.
private struct EventCalendarHead: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let day: EventCalendarDay

  var body: some View {
    let space = theme.defaultDensity.space
    VStack(spacing: space.s2) {
      EventCalendarHeading(model: model, day: day, opens: model.layout.view == .week)
      if day.lanes > 0, model.layout.view == .week {
        VStack(spacing: space.s1) {
          ForEach(0..<day.lanes, id: \.self) { lane in
            if let item = day.items.first(where: { $0.lane == lane }) {
              EventCalendarEvent(model: model, item: item, form: .lane, reads: true)
            } else {
              EventCalendarLanePlaceholder()
            }
          }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(model.words.messages.allDay))
      } else if !day.items.isEmpty {
        VStack(spacing: space.s1) {
          ForEach(day.items) { item in
            EventCalendarEvent(model: model, item: item, form: .row)
          }
        }
        .padding(.horizontal, space.s1)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(model.words.messages.allDay))
      }
    }
    .accessibilityElement(children: .contain)
    .modifier(EventCalendarDayName(name: model.words.name(day), today: day.today, word: model.words.messages.today))
  }
}

/// The hour labels, each centred on its hour's line, midnight unlabelled.
private struct EventCalendarGutter: View {
  @Environment(\.pmTheme) private var theme
  let hours: [String]

  var body: some View {
    let space = theme.defaultDensity.space
    let half = theme.text.xs.size * theme.text.xs.lineHeight / 2
    VStack(alignment: .trailing, spacing: 0) {
      ForEach(Array(hours.enumerated()), id: \.offset) { at, label in
        ZStack(alignment: .topTrailing) {
          Color.clear
          if at > 0 {
            Text(label)
              .pmTextStyle(theme.text.xs)
              .pmTabularFigures(true)
              .foregroundStyle(theme.colors.textMuted.color)
              .lineLimit(1)
              .fixedSize()
              .offset(y: -half)
          }
        }
        .frame(height: space.s8)
      }
    }
    .padding(.trailing, space.s2)
    .frame(width: space.s8)
    .accessibilityHidden(true)
  }
}

/// A day's hours: a line at each hour, its timed events at their times, and
/// on today the current minute's line above them.
private struct EventCalendarBody: View {
  @Environment(\.pmTheme) private var theme
  let model: EventCalendarModel
  let day: EventCalendarDay

  var body: some View {
    let colors = theme.colors
    let space = theme.defaultDensity.space
    let lane = theme.text.xs.size * theme.text.xs.lineHeight + space.s2
    ZStack(alignment: .topLeading) {
      EventCalendarHourLines(count: EventCalendarDays.hoursPerDay)
        .stroke(colors.borderSubtle.color, lineWidth: PMGeometry.hairline)
        .accessibilityHidden(true)
      EventCalendarSlots(least: lane, gap: space.s1, line: PMGeometry.hairline) {
        ForEach(day.timed) { item in
          // A week's column shares its width between the events that overlap, so its events are read.
          EventCalendarEvent(model: model, item: item, form: .hours, reads: model.layout.view == .week)
            .layoutValue(key: EventCalendarPlace.self, value: item)
        }
      }
      if day.today {
        EventCalendarNow()
      }
    }
    .accessibilityElement(children: .contain)
    .modifier(EventCalendarDayName(name: model.words.name(day), today: day.today, word: model.words.messages.today))
  }
}

/// A line at the top of each hour.
private struct EventCalendarHourLines: Shape {
  let count: Int

  func path(in rect: CGRect) -> Path {
    var path = Path()
    for hour in 0..<count {
      let y = rect.minY + rect.height * CGFloat(hour) / CGFloat(count)
      path.move(to: CGPoint(x: rect.minX, y: y))
      path.addLine(to: CGPoint(x: rect.maxX, y: y))
    }
    return path
  }
}

/// The current minute, across today's hours, moved each minute.
private struct EventCalendarNow: View {
  @Environment(\.pmTheme) private var theme

  var body: some View {
    TimelineView(.everyMinute) { context in
      GeometryReader { proxy in
        let parts = Calendar.current.dateComponents([.hour, .minute], from: context.date)
        let minute = (parts.hour ?? 0) * EventCalendarDays.minutesPerHour + (parts.minute ?? 0)
        theme.colors.accentBg.color
          .frame(height: PMRecipe.eventCalendarNowLine)
          .offset(y: proxy.size.height * CGFloat(minute) / CGFloat(EventCalendarDays.minutesPerDay))
      }
    }
    .allowsHitTesting(false)
    .accessibilityHidden(true)
  }
}

/// Where an event on the hours is placed.
private struct EventCalendarPlace: LayoutValueKey {
  static let defaultValue: EventCalendarItem? = nil
}

/// The timed events of a day, each at its start and as long as it is, at
/// least one lane, in its share of the width, `space.1` clear of the next
/// column. A layout places them, so a right-to-left page mirrors them.
private struct EventCalendarSlots: Layout {
  let least: CGFloat
  let gap: CGFloat
  let line: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    proposal.replacingUnspecifiedDimensions()
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    for subview in subviews {
      guard let item = subview[EventCalendarPlace.self] else { continue }
      let share = bounds.width / CGFloat(item.columns)
      let tall = max(item.height * bounds.height, least)
      subview.place(
        at: CGPoint(
          x: bounds.minX + share * CGFloat(item.column) + gap,
          y: bounds.minY + item.top * bounds.height + line),
        anchor: .topLeading,
        proposal: ProposedViewSize(width: max(0, share - gap - gap), height: max(0, tall - line - line)))
    }
  }
}

// MARK: Events

/// How an event is drawn: a month's or a head's lane, one line, the time
/// before the title; a row of the phone's week, the time at the line's end;
/// a slot on the hours, the title over the time.
private enum EventCalendarEventForm {
  case lane
  case row
  case hours
}

/// One event: a link with an `href`, a button with `onSelect`, or text. An
/// event that `reads` is text whatever the calendar was given, because its
/// form is smaller than the hit target.
private struct EventCalendarEvent: View {
  let model: EventCalendarModel
  let item: EventCalendarItem
  let form: EventCalendarEventForm
  var reads = false

  var body: some View {
    let event = item.event
    let name = item.time.isEmpty ? event.title : "\(event.title), \(item.time)"
    if reads {
      EventCalendarChip(item: item, form: form, interactive: false, pressed: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(name))
    } else if let href = event.href, let url = URL(string: href) {
      Link(destination: url) {
        EventCalendarChip(item: item, form: form, interactive: true, pressed: false)
      }
      .buttonStyle(EventCalendarEventStyle(item: item, form: form))
      .pmRoutes(href, to: model.onNavigate)
      .accessibilityLabel(Text(name))
      .modifier(EventCalendarEventTarget(form: form))
      .pmMember("EventCalendar", ["part": "event", "kind": "link"])
    } else if let onSelect = model.onSelect {
      Button {
        onSelect(event.id)
      } label: {
        EventCalendarChip(item: item, form: form, interactive: true, pressed: false)
      }
      .buttonStyle(EventCalendarEventStyle(item: item, form: form))
      .accessibilityLabel(Text(name))
      .modifier(EventCalendarEventTarget(form: form))
      .pmMember("EventCalendar", ["part": "event", "kind": "button"])
    } else {
      EventCalendarChip(item: item, form: form, interactive: false, pressed: false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(name))
    }
  }
}

/// The hit area of an event a person presses: a row is the hit target tall
/// in its layout, as a list's row is; a slot on the day's hours keeps its
/// drawn box and takes its touches over the hit target around it. A lane
/// takes no press.
private struct EventCalendarEventTarget: ViewModifier {
  let form: EventCalendarEventForm

  func body(content: Content) -> some View {
    switch form {
    case .row, .lane: content
    case .hours: content.pmHitRegion()
    }
  }
}

private struct EventCalendarEventStyle: ButtonStyle {
  let item: EventCalendarItem
  let form: EventCalendarEventForm

  func makeBody(configuration: Configuration) -> some View {
    EventCalendarChip(item: item, form: form, interactive: true, pressed: configuration.isPressed)
  }
}

/// An event as it is drawn: its tone's subtle fill, the rule of its solid
/// colour on its start edge, and its words. Neutral, which has no hover step,
/// takes the accent wash under the pointer and its third step pressed; a tone
/// takes its hover step for both.
private struct EventCalendarChip: View {
  @Environment(\.pmTheme) private var theme
  @State private var hovering = false
  let item: EventCalendarItem
  let form: EventCalendarEventForm
  let interactive: Bool
  let pressed: Bool

  var body: some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let motion = theme.defaultMotion
    let tone = EventCalendarTone(item.event.tone ?? .neutral, colors: colors)
    let active = interactive && (hovering || pressed)
    let neutral = (item.event.tone ?? .neutral) == .neutral
    let fill =
      !active ? tone.fill : neutral ? (pressed ? colors.accentSubtleActive : colors.accentSubtle) : tone.hover
    let title = active && neutral ? colors.accentText : tone.title
    // Each day of the phone's week is its own list, so an event is drawn whole on each.
    let before = form != .row && item.before
    let after = form != .row && item.after
    let radius = theme.radius.sm
    let shape = UnevenRoundedRectangle(
      topLeadingRadius: before ? 0 : radius, bottomLeadingRadius: before ? 0 : radius,
      bottomTrailingRadius: after ? 0 : radius, topTrailingRadius: after ? 0 : radius)

    words(title: title, time: tone.time)
      .pmTextStyle(theme.text.xs)
      .padding(.horizontal, space.s2)
      .padding(.vertical, space.s1)
      .frame(
        maxWidth: .infinity,
        minHeight: form == .row ? theme.defaultDensity.hitTarget : nil,
        maxHeight: form == .hours ? .infinity : nil,
        alignment: form == .hours ? .topLeading : .leading
      )
      .background(fill.color)
      .overlay(alignment: .leading) {
        if !before {
          tone.rule.color.frame(width: PMRecipe.eventCalendarRule)
        }
      }
      .clipShape(shape)
      .padding(.leading, before || form == .row ? 0 : space.s1)
      .padding(.trailing, after || form != .lane ? 0 : space.s1)
      .contentShape(.rect)
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: active)
      .onHover { hovering = $0 }
  }

  @ViewBuilder
  private func words(title: PMDynamicColor, time: PMDynamicColor) -> some View {
    let event = item.event
    switch form {
    case .lane:
      HStack(spacing: theme.defaultDensity.space.s2) {
        if !item.time.isEmpty {
          // Whole while the lane holds it, and cut in a lane narrower than it, so
          // a day with a timed event is as wide as its neighbours.
          Text(item.time).foregroundStyle(time.color).pmTabularFigures(true)
            .lineLimit(1).layoutPriority(1)
        }
        Text(event.title).foregroundStyle(title.color).lineLimit(1)
      }
    case .row:
      // The time at the line's end while the row holds it beside a title of
      // any length, which is cut. At a text size where it does not, the time
      // goes under the title and both wrap, so the row stays inside its list.
      ViewThatFits(in: .horizontal) {
        HStack(spacing: theme.defaultDensity.space.s2) {
          Text(event.title).foregroundStyle(title.color).lineLimit(1)
            .frame(idealWidth: theme.defaultDensity.space.s9, alignment: .leading)
          Spacer(minLength: 0)
          if !item.time.isEmpty {
            Text(item.time).foregroundStyle(time.color).pmTabularFigures(true).fixedSize()
          }
        }
        VStack(alignment: .leading, spacing: 0) {
          Text(event.title).foregroundStyle(title.color).fixedSize(horizontal: false, vertical: true)
          if !item.time.isEmpty {
            Text(item.time).foregroundStyle(time.color).pmTabularFigures(true)
              .fixedSize(horizontal: false, vertical: true)
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    case .hours:
      // The title stays whole and the time is cut first.
      VStack(alignment: .leading, spacing: 0) {
        Text(event.title).foregroundStyle(title.color).lineLimit(1)
        if !item.time.isEmpty {
          Text(item.time).foregroundStyle(time.color).pmTabularFigures(true).lineLimit(1)
        }
      }
    }
  }
}

/// A tone's colours: its subtle fill and that fill's hover step, its text for
/// the title and the time, and its solid rule. Neutral is the rest tone: the
/// neutral wash, the primary title, the secondary time and the strong border.
private struct EventCalendarTone {
  let fill: PMDynamicColor
  let hover: PMDynamicColor
  let title: PMDynamicColor
  let time: PMDynamicColor
  let rule: PMDynamicColor

  init(_ tone: PMEventCalendarTone, colors c: PMColors) {
    switch tone {
    case .neutral:
      (fill, hover, title, time, rule) = (c.neutralSubtle, c.accentSubtle, c.textPrimary, c.textSecondary, c.borderStrong)
    case .accent:
      (fill, hover, title, time, rule) = (c.accentSubtle, c.accentSubtleHover, c.accentText, c.accentText, c.accentBg)
    case .info:
      (fill, hover, title, time, rule) = (c.infoSubtle, c.infoSubtleHover, c.infoText, c.infoText, c.infoSolid)
    case .success:
      (fill, hover, title, time, rule) = (c.successSubtle, c.successSubtleHover, c.successText, c.successText, c.successSolid)
    case .warning:
      (fill, hover, title, time, rule) = (c.warningSubtle, c.warningSubtleHover, c.warningText, c.warningText, c.warningSolid)
    case .danger:
      (fill, hover, title, time, rule) = (c.dangerSubtle, c.dangerSubtleHover, c.dangerText, c.dangerText, c.dangerSolid)
    }
  }
}

// MARK: - States

/// EventCalendar's states, from the spec's States table, on July 2026 around
/// Wednesday the 15th, so the renders do not change with the day they are
/// drawn on; the "today" entry shows the reader's own month. Two entries more
/// draw the full layout at a narrow iPad's width, scaled to the canvas.
public struct EventCalendarStates: PMStates {
  public let member = "EventCalendar"

  public init() {}

  private static let label = "Team schedule"
  private static let july = PMCalendarDate(year: 2026, month: 7, day: 15)

  private static func at(_ day: Double, _ hour: Double, _ minute: Double = 0) -> PMCalendarDate {
    PMCalendarDate(year: 2026, month: 7, day: day, hour: hour, minute: minute)
  }

  /// A team's July: an offsite over three days, meetings, a deadline and a launch.
  static let schedule = [
    PMEventCalendarEvent(id: "planning", title: "Sprint planning", start: at(6, 10), end: at(6, 11, 30)),
    PMEventCalendarEvent(
      id: "offsite", title: "Team offsite", start: at(13, 0), end: at(15, 0), allDay: true,
      tone: .accent),
    PMEventCalendarEvent(id: "standup", title: "Standup", start: at(14, 9, 30), end: at(14, 9, 45)),
    PMEventCalendarEvent(
      id: "review", title: "Design review", start: at(15, 10), end: at(15, 11, 30), tone: .info),
    PMEventCalendarEvent(
      id: "interview", title: "Interview: Ada Okonkwo", start: at(15, 11), end: at(15, 12)),
    PMEventCalendarEvent(id: "launch", title: "Launch", start: at(16, 14), end: at(16, 15), tone: .success),
    PMEventCalendarEvent(
      id: "report", title: "Quarter report due", start: at(17, 0), end: at(17, 0), allDay: true,
      tone: .warning),
    PMEventCalendarEvent(
      id: "incident", title: "Incident review", start: at(17, 15), end: at(17, 16), tone: .danger),
    PMEventCalendarEvent(id: "retro", title: "Retrospective", start: at(24, 16), end: at(24, 17)),
  ]

  /// Five events on the 22nd, more than a day of the month draws.
  private static var busy: [PMEventCalendarEvent] {
    schedule
      + ["Standup", "Pairing", "Customer call", "Lunch with Sam", "Release check"].enumerated()
      .map { index, title in
        PMEventCalendarEvent(
          id: "busy-\(index)", title: title, start: at(22, Double(9 + index * 2)),
          end: at(22, Double(10 + index * 2)))
      }
  }

  /// The schedule with every event opening its own page.
  private static var linked: [PMEventCalendarEvent] {
    schedule.map { event in
      var next = event
      next.href = "#events/\(event.id)"
      return next
    }
  }

  private static let german = PMEventCalendarMessages(
    today: "Heute", previousMonth: "Vorheriger Monat", nextMonth: "Nächster Monat",
    previousWeek: "Vorherige Woche", nextWeek: "Nächste Woche", previousDay: "Vorheriger Tag",
    nextDay: "Nächster Tag", view: "Ansicht", month: "Monat", week: "Woche", day: "Tag",
    allDay: "Ganztägig",
    events: { count in count == 1 ? "1 Termin" : "\(Int(count)) Termine" },
    more: { count in "\(Int(count)) weitere" },
    loading: "Termine werden geladen")

  public var entries: [PMStateEntry] {
    let label = Self.label
    let july = Self.july
    return [
      PMStateEntry(
        "a month of events",
        expect: ["view": "month", "label": label, "contains": "EventCalendar[part=day]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultDate: july, onSelect: { _ in }))
      },
      PMStateEntry(
        "a day with more events than fit",
        expect: ["view": "month", "contains": "EventCalendar[part=day]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.busy, label: label,
            defaultDate: PMCalendarDate(year: 2026, month: 7, day: 22), onSelect: { _ in })
        )
        .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
      PMStateEntry(
        "a week of events",
        expect: ["view": "week", "contains": "EventCalendar[part=event kind=button]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultView: .week, defaultDate: july,
            onSelect: { _ in }))
      },
      PMStateEntry(
        "a day of events",
        expect: ["view": "day", "contains": "EventCalendar[part=event kind=button]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultView: .day, defaultDate: july,
            onSelect: { _ in }))
      },
      PMStateEntry(
        "events that open their detail",
        expect: ["view": "week", "contains": "EventCalendar[part=event kind=link]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.linked, label: label, defaultView: .week, defaultDate: july))
      },
      PMStateEntry("events that are only read", expect: ["view": "week"]) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultView: .week, defaultDate: july))
      },
      PMStateEntry(
        "today — the reader’s own month",
        expect: ["view": "month", "contains": "EventCalendar[part=day today=true]"]
      ) {
        PMEventCalendar(props: PMEventCalendarProps(events: [], label: label))
      },
      PMStateEntry("loading", expect: ["loading": "true", "contains": "Spinner"]) {
        PMEventCalendar(
          props: PMEventCalendarProps(events: [], label: label, defaultDate: july, loading: true))
      },
      PMStateEntry(
        "empty — a week with no events",
        expect: ["view": "week", "start": "2026-07-12", "end": "2026-07-18"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: [], label: label, defaultView: .week, defaultDate: july))
      },
      PMStateEntry(
        "another locale",
        expect: ["view": "week", "label": "Teamkalender", "start": "2026-07-13"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: "Teamkalender", defaultView: .week, defaultDate: july,
            onSelect: { _ in }, locale: "de-DE", messages: Self.german))
      },
      PMStateEntry(
        "the full layout — a month at a tablet’s width",
        expect: ["view": "month", "contains": "EventCalendar[part=day]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultDate: july, onSelect: { _ in }))
        .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
      PMStateEntry(
        "the full layout — a week at a tablet’s width",
        expect: ["view": "week", "contains": "EventCalendar[part=heading]"]
      ) {
        PMEventCalendar(
          props: PMEventCalendarProps(
            events: Self.schedule, label: label, defaultView: .week, defaultDate: july,
            onSelect: { _ in }))
        .pmFixtureWidth(PMFixtureWindow.narrowIPad)
      },
    ]
  }
}
