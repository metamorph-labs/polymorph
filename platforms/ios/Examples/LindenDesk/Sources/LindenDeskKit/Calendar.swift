// The calendar: the diary by day, week or month (`apps/scheduler/src/screens/CalendarPage.tsx`).
// Written by hand, because its body changes member with the view: the week and the month are
// EventCalendar, which on iPhone marks the month's days that hold visits and lists the week's days
// one under another, and the day is a List of its visits with the cancelled ones in a
// Collapsible. EventCalendar draws its own header (the period, today, previous, next and the
// view switch), so the day view draws the same header from the same members, and the period's
// controls stay at one place in every view.
//
// An empty day is an EmptyState under that header, not the page's empty state, because the
// page's empty state takes the place of the whole body and with it the way to the next day.

import PolymorphUI
import SwiftUI

/// The calendar's views, in the order EventCalendar's own switch lists them.
enum CalendarView: String, CaseIterable, Codable, Hashable, Sendable {
  case month, week, day

  var member: PMEventCalendarView {
    switch self {
    case .month: .month
    case .week: .week
    case .day: .day
    }
  }

  init(_ member: PMEventCalendarView) {
    switch member {
    case .month: self = .month
    case .week: self = .week
    case .day: self = .day
    }
  }
}

/// What the calendar shows: the view, the day it is shown around, and the clinic and
/// practitioner it is narrowed to. `nil` is every clinic, or everyone.
struct CalendarScope: Codable, Hashable, Sendable {
  var view: CalendarView
  var day: String
  var clinicId: String?
  var staffId: String?

  /// Where a person starts: today's day at the desk's clinic, and a practitioner's own visits at every clinic.
  static func start(today: String, clinicId: String, me: Staff?) -> CalendarScope {
    if let me, me.role == .practitioner {
      return CalendarScope(view: .day, day: today, clinicId: nil, staffId: me.id)
    }
    return CalendarScope(view: .day, day: today, clinicId: clinicId, staffId: nil)
  }

  /// The day a step to the next (`1`) or previous (`-1`) period moves to. A month keeps the day
  /// of the month where the next month has it, and takes the month's last day where it does not.
  func stepped(_ by: Int) -> String {
    switch view {
    case .day: return Days.add(day, by)
    case .week: return Days.add(day, by * 7)
    case .month:
      let month = Days.addMonths(Days.month(of: day), by)
      let date = min(Int(day.suffix(2)) ?? 1, Days.daysInMonth(month))
      return "\(month)-\(date < 10 ? "0" : "")\(date)"
    }
  }

  /// The scope as the scene keeps it, with the account it belongs to, so the next person to sign
  /// in starts from their own.
  func kept(by account: String?) -> String {
    let data = try? JSONEncoder().encode(Kept(account: account, scope: self))
    return data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
  }

  /// The scope the scene kept for an account, or `nil` when it kept none for them.
  static func kept(_ text: String, by account: String?) -> CalendarScope? {
    guard let kept = try? JSONDecoder().decode(Kept.self, from: Data(text.utf8)),
      kept.account == account
    else { return nil }
    return kept.scope
  }

  private struct Kept: Codable {
    var account: String?
    var scope: CalendarScope
  }

  /// Chooses a clinic, and lets go of a practitioner who does not work there.
  func choosing(clinic id: String?, staff: [Staff]) -> CalendarScope {
    var next = self
    next.clinicId = id
    if let id, let staffId, staff.first(where: { $0.id == staffId })?.clinicIds.contains(id) != true {
      next.staffId = nil
    }
    return next
  }
}

/// Why a day has nothing to list.
enum CalendarEmpty: Hashable, Sendable {
  /// The clinic chosen is closed that day.
  case closed
  /// Other practitioners have visits that day; the one chosen has none.
  case filtered
  case nothing
}

/// The calendar's rows: the period's days, its visits and shifts in scope, and what the day
/// view lists. Every value is worked out from the lists it is given.
struct CalendarRows {
  let scope: CalendarScope
  /// The days the period holds: the day, its week, or its month's days.
  let days: [String]
  /// The visits of the period in scope, earliest first, cancelled ones included.
  let visits: [Appointment]
  /// The published shifts of the period in scope.
  let shifts: [Shift]
  private let diary: Diary

  init(_ scope: CalendarScope, diary: Diary, firstDay: Int) {
    self.scope = scope
    self.diary = diary
    switch scope.view {
    case .day: days = [scope.day]
    case .week: days = Days.week(scope.day, first: firstDay)
    case .month: days = Days.monthDays(Days.month(of: scope.day))
    }
    let inScope = { (clinicId: String, staffId: String) in
      (scope.clinicId == nil || clinicId == scope.clinicId)
        && (scope.staffId == nil || staffId == scope.staffId)
    }
    visits = days.flatMap { day in
      diary.on(day).filter { inScope($0.clinicId, $0.staffId) }.sorted(by: Schedule.byTime)
    }
    let shown = Set(days)
    shifts = Schedule.published(diary.shifts).filter {
      shown.contains($0.day) && inScope($0.clinicId, $0.staffId)
    }
  }

  /// The visits that hold their time.
  var held: [Appointment] { visits.filter(\.holdsTime) }

  /// The day view's visits that hold their time, earliest first.
  var dayHeld: [Appointment] { held.filter { $0.day == scope.day } }

  /// The day view's cancelled visits.
  var dayCancelled: [Appointment] { visits.filter { $0.day == scope.day && !$0.holdsTime } }

  /// How many visits the period holds: the number the page's description gives.
  var count: Int { scope.view == .day ? dayHeld.count : held.count }

  /// Why the day view has nothing to list, or `nil` when it has a visit, a cancelled one included.
  var dayEmpty: CalendarEmpty? {
    guard dayHeld.isEmpty, dayCancelled.isEmpty else { return nil }
    if let clinicId = scope.clinicId, let clinic = diary.clinics.first(where: { $0.id == clinicId }),
      Schedule.hours(clinic, on: scope.day) == nil
    {
      return .closed
    }
    if scope.staffId != nil,
      diary.on(scope.day).contains(where: {
        $0.holdsTime && (scope.clinicId == nil || $0.clinicId == scope.clinicId)
      })
    {
      return .filtered
    }
    return .nothing
  }

  /// A week with nobody on the rota and nothing booked.
  var weekEmpty: Bool { scope.view == .week && held.isEmpty && shifts.isEmpty }

  /// The first clock change in the period: in the month's own days for a month.
  var clockChange: (day: String, back: Bool, at: Int)? {
    for day in days {
      if let change = Days.clockChange(day) { return (day, change.back, change.at) }
    }
    return nil
  }

  /// The practitioners the practitioner filter offers: those of the clinic chosen, or everyone's.
  static func practitioners(_ staff: [Staff], clinicId: String?) -> [Staff] {
    staff.filter { person in
      person.role == .practitioner && clinicId.map { person.clinicIds.contains($0) } != false
    }
  }

  /// A day and a minute as the calendar's date.
  static func date(_ day: String, _ minute: Int? = nil) -> PMCalendarDate {
    let parts = day.split(separator: "-").compactMap { Double($0) }
    guard parts.count == 3 else { return PMCalendarDate(year: 1970, month: 1, day: 1) }
    return PMCalendarDate(
      year: parts[0], month: parts[1], day: parts[2], hour: minute.map { Double($0 / 60) },
      minute: minute.map { Double($0 % 60) })
  }

  /// The calendar's date as a day.
  static func day(_ date: PMCalendarDate) -> String {
    String(format: "%04d-%02d-%02d", Int(date.year), Int(date.month), Int(date.day))
  }

  static func tone(_ status: VisitStatus) -> PMEventCalendarTone {
    switch status {
    case .booked: .accent
    case .arrived: .info
    case .completed: .success
    case .noShow: .danger
    case .cancelled: .neutral
    }
  }
}

struct CalendarScreen: View {
  @Environment(Desk.self) private var desk
  /// The scope the person chose, kept for the scene so leaving the tab and coming back finds the
  /// calendar as it was left; empty until they change it, which is where they start.
  @SceneStorage("calendar.scope") private var kept = ""

  private var scope: CalendarScope {
    CalendarScope.kept(kept, by: desk.accountId)
      ?? .start(today: desk.today, clinicId: desk.clinicId, me: desk.me)
  }

  private var chosen: CalendarScope {
    get { scope }
    nonmutating set { kept = newValue.kept(by: desk.accountId) }
  }

  var body: some View {
    let scope = scope
    let rows = CalendarRows(scope, diary: desk.diary, firstDay: desk.format.firstDay)
    let clinicName = desk.clinic(scope.clinicId)?.name ?? Words.common.allClinics
    PMListPage(
      loadStatus: desk.shown(desk.isLoaded("calendar") ? .ready : .loading),
      onRetry: { desk.retry() },
      title: Words.calendar.title,
      emptyState: emptyState(.nothing, clinicName: clinicName),
      description: Words.calendar.description(clinicName, rows.count),
      actions: {
        if desk.can.desk {
          PMButton(
            label: scope.view == .day && scope.day >= desk.today ? Words.calendar.book : Words.shell.book,
            icon: .add, onClick: { book(scope) })
        }
      },
      filters: { filterRow(scope) },
      body: .bare
    ) {
      PMStack(gap: .s5) {
        if let change = rows.clockChange {
          PMAlert(
            Words.calendar.clockBody(
              change.back, desk.format.time(change.at), Format.duration(Days.length(change.day))),
            tone: .info, title: Words.calendar.clockTitle(change.back, desk.format.longDay(change.day)))
        }
        switch scope.view {
        case .day:
          header(scope)
          day(rows, clinicName: clinicName)
        case .week, .month:
          calendar(rows)
          if rows.weekEmpty {
            PMEmptyState(
              title: Words.calendar.emptyWeekTitle, icon: .calendar,
              description: Words.calendar.emptyWeekBody,
              action: {
                PMButton(
                  label: Words.calendar.rotaLink, appearance: .softAccent,
                  onClick: { desk.router.open(.rota) })
              })
          }
        }
      }
    }
    .task { await desk.load("calendar") }
  }

  private func choose(_ change: (inout CalendarScope) -> Void) {
    var next = scope
    change(&next)
    chosen = next
  }

  // MARK: The filters

  @ViewBuilder
  private func filterRow(_ scope: CalendarScope) -> some View {
    PMSelect(
      options: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      emptyOption: Words.common.allClinics, value: scope.clinicId,
      onChange: { id in chosen = scope.choosing(clinic: id, staff: desk.staff) },
      ariaLabel: Words.calendar.clinic)
    PMSelect(
      options: CalendarRows.practitioners(desk.staff, clinicId: scope.clinicId).map {
        .option(PMSelectOption(value: $0.id, label: $0.name))
      },
      emptyOption: Words.calendar.everyone, value: scope.staffId,
      onChange: { id in choose { $0.staffId = id } },
      ariaLabel: Words.calendar.staff)
  }

  // MARK: The week and the month

  private func calendar(_ rows: CalendarRows) -> some View {
    PMEventCalendar(
      events: rows.held.map(event),
      label: Words.calendar.label,
      view: rows.scope.view.member,
      onViewChange: { next in choose { $0.view = CalendarView(next) } },
      date: CalendarRows.date(rows.scope.day),
      onDateChange: { next in choose { $0.day = CalendarRows.day(next) } },
      onSelect: { id in desk.router.open(.visit(id)) },
      locale: desk.prefs.region.rawValue,
      firstDayOfWeek: PMFirstDayOfWeek(rawValue: desk.format.firstDay),
      messages: messages)
  }

  private func event(_ visit: Appointment) -> PMEventCalendarEvent {
    PMEventCalendarEvent(
      id: visit.id,
      title: Words.calendar.event(desk.patientName(visit.patientId), desk.serviceName(visit.serviceId)),
      start: CalendarRows.date(visit.day, visit.start),
      end: CalendarRows.date(visit.day, visit.end),
      tone: CalendarRows.tone(visit.status))
  }

  private var messages: PMEventCalendarMessages {
    let words = Words.calendar.self
    return PMEventCalendarMessages(
      today: words.today,
      previousMonth: words.previous(.month), nextMonth: words.next(.month),
      previousWeek: words.previous(.week), nextWeek: words.next(.week),
      previousDay: words.previous(.day), nextDay: words.next(.day),
      view: words.view, month: words.viewName(.month), week: words.viewName(.week),
      day: words.viewName(.day), allDay: words.allDay,
      events: { words.events(Int($0)) }, more: { words.more(Int($0)) }, loading: words.loading)
  }

  // MARK: The day

  /// The day's name and the period's controls, as EventCalendar draws its own header on a phone.
  private func header(_ scope: CalendarScope) -> some View {
    let words = Words.calendar.self
    return PMStack(gap: .s3) {
      PMHeading(desk.format.longDay(scope.day), level: .level2, size: .lg)
      PMInline(gap: .s3, align: .center, wrap: true) {
        PMInline(gap: .s1, align: .center) {
          PMButton(
            label: words.today, appearance: .outlineNeutral, size: .sm,
            onClick: { choose { $0.day = desk.today } })
          PMButton(
            label: words.previous(.day), appearance: .ghostNeutral, size: .sm, icon: .previous,
            iconOnly: true, onClick: { choose { $0.day = scope.stepped(-1) } })
          PMButton(
            label: words.next(.day), appearance: .ghostNeutral, size: .sm, icon: .next,
            iconOnly: true, onClick: { choose { $0.day = scope.stepped(1) } })
        }
        PMSegmentedControl(
          options: CalendarView.allCases.map {
            PMSegmentedControlOption(value: $0.rawValue, label: words.viewName($0))
          },
          label: words.view, value: scope.view.rawValue,
          onChange: { value in choose { $0.view = CalendarView(rawValue: value) ?? .day } },
          size: .sm)
      }
    }
  }

  @ViewBuilder
  private func day(_ rows: CalendarRows, clinicName: String) -> some View {
    let held = rows.dayHeld
    let cancelled = rows.dayCancelled
    if let empty = rows.dayEmpty {
      let props = emptyState(empty, clinicName: clinicName)
      PMEmptyState(title: props.title, icon: props.icon, description: props.description)
    } else {
      PMStack(gap: .s5) {
        if held.isEmpty {
          PMText(Words.calendar.onlyCancelled, tone: .secondary)
        } else {
          PMList(label: Words.calendar.dayList(desk.format.longDay(rows.scope.day))) {
            ForEach(held) { visit in
              PMList.Item(
                title: Words.calendar.visit(desk.format.time(visit.start), desk.patientName(visit.patientId)),
                description: Words.calendar.visitDetail(
                  desk.serviceName(visit.serviceId), Format.duration(visit.minutes)),
                meta: place(of: visit, scope: rows.scope),
                onSelect: { desk.router.open(.visit(visit.id)) },
                trailing: { CalendarStatus(visit: visit, now: desk.now) })
            }
          }
        }
        if !cancelled.isEmpty {
          PMCollapsible(label: Words.calendar.cancelled(cancelled.count)) {
            PMList(label: Words.calendar.cancelledList) {
              ForEach(cancelled) { visit in
                PMList.Item(
                  title: Words.calendar.visit(
                    desk.format.time(visit.start), desk.patientName(visit.patientId)),
                  description: visit.cancelReason.map(Words.cancelReason),
                  meta: desk.personName(visit.staffId),
                  onSelect: { desk.router.open(.visit(visit.id)) })
              }
            }
          }
        }
      }
    }
  }

  /// Who the visit is with when the day shows everyone; otherwise its room, with its clinic when the day shows every clinic.
  private func place(of visit: Appointment, scope: CalendarScope) -> String {
    if scope.staffId == nil { return desk.personName(visit.staffId) }
    let room = desk.roomName(visit.clinicId, visit.roomId)
    guard scope.clinicId == nil else { return room }
    return Words.calendar.roomAt(room, desk.clinic(visit.clinicId)?.name ?? Words.common.clinic)
  }

  private func emptyState(_ empty: CalendarEmpty, clinicName: String) -> PMEmptyStateProps {
    let words = Words.calendar.self
    switch empty {
    case .closed:
      return PMEmptyStateProps(
        title: words.closedTitle(clinicName), icon: .calendar, description: words.closedBody)
    case .filtered:
      return PMEmptyStateProps(
        title: words.emptyFilterTitle, icon: .filter, description: words.emptyFilterBody)
    case .nothing:
      return PMEmptyStateProps(
        title: words.emptyDayTitle, icon: .calendar, description: words.emptyDayBody)
    }
  }

  // MARK: Booking

  /// The booking flow, started on the day shown when it is still to come, at the clinic and with the practitioner chosen.
  private func book(_ scope: CalendarScope) {
    desk.startBooking { draft in
      draft.clinicId = scope.clinicId ?? desk.clinicId
      if let staffId = scope.staffId { draft.staffId = staffId }
      if scope.view == .day && scope.day >= desk.today { draft.day = scope.day }
    }
  }
}

/// A visit's status as a word. A booked visit that is late says how late instead.
struct CalendarStatus: View {
  let visit: Appointment
  let now: Now

  var body: some View {
    let late = Schedule.lateBy(visit, now: now)
    if visit.status == .booked && late >= 5 {
      PMBadge(Words.late(late), tone: .warning, icon: .time)
    } else {
      PMBadge(
        Words.status(visit.status), variant: visit.status == .booked ? .outline : .soft,
        tone: CalendarStatus.tone(visit.status))
    }
  }

  static func tone(_ status: VisitStatus) -> PMBadgeTone {
    switch status {
    case .booked, .cancelled: .neutral
    case .arrived: .info
    case .completed: .success
    case .noShow: .danger
    }
  }
}
