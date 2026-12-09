// Today: the emitted dashboard's model and actions (`Screens/today.json`),
// and the tour over it. The day is one clinic's for the desk and the manager,
// shown by practitioner or by room, and a practitioner's own across the
// clinics they are on. A free gap's row books it; a visit's row opens it.

import PolymorphUI
import SwiftUI

/// Today's fixed words.
struct TodayWords {
  var book = Words.shell.book
  var clinic = Words.today.clinic
  var groupBy = Words.today.groupBy
  var bookGap = Words.today.bookGap
  var closedBody = Words.today.closedBody
  var closedAction = Words.today.closedAction
  var noStaffTitle = Words.today.noStaffTitle
  var noStaffBody = Words.today.noStaffBody
  var noVisitsTitle = Words.today.noVisitsTitle
  var noVisitsBody = Words.today.noVisitsBody
  var noVisitsAction = Words.today.noVisitsAction
  var progress = Words.today.progress
  var arrivals = Words.today.arrivals
  var arrivalsList = Words.today.arrivalsList
  var arrivalsEmpty = Words.today.arrivalsEmpty
  var checkIn = Words.today.checkIn
  var next = Words.today.next
  var nextEmpty = Words.today.nextEmpty
  var waitlist = Words.today.waitlist
  var waitlistList = Words.today.waitlistList
  var waitlistEmpty = Words.today.waitlistEmpty
  var waitlistAll = Words.today.waitlistAll
}

/// One practitioner's or one room's day, as its card shows it.
struct TodayColumn: Hashable {
  var id: String
  var title: String
  var detail: String
  var hasStaff: Bool
  var avatarName: String
  var hasProgress: Bool
  var progress: Double
  var progressLabel: String
  var doneText: String
  var listLabel: String
  var rows: [TodayRow]
}

/// A visit, or the free time between two, in a card.
struct TodayRow: Hashable {
  /// A visit's id, or `gap|<staff id>|<first bookable minute>` for free time.
  var id: String
  var title: String
  var description: String
  var isVisit: Bool
  var bookable: Bool
  var bookLabel: String
  var status: String
  var variant: PMBadgeVariant
  var tone: PMBadgeTone

  static let none = TodayRow(
    id: "", title: "", description: "", isVisit: false, bookable: false, bookLabel: "",
    status: "", variant: .soft, tone: .neutral)
}

/// A visit due next, with its Check in.
struct TodayArrival: Hashable {
  var id: String
  var name: String
  var detail: String
  var checkInLabel: String
}

/// How the desk's day is grouped.
enum TodayGroup: String {
  case staff, room
}

extension Desk {
  /// The diary a dashboard reads: the desk's, or one with no visits and no
  /// shifts while every data screen is held empty.
  var shownDiary: Diary {
    guard forced == .empty else { return diary }
    return Diary(clinics: clinics, services: services, staff: staff, appointments: [], shifts: [])
  }

  /// Everything Today shows, for the person signed in.
  func todayModel(groupBy: TodayGroup) -> TodayModel {
    let words = Words.today.self
    let diary = shownDiary
    let practitioner = me?.role == .practitioner
    let clinic = clinic(clinicId)
    let open = clinic.map { Schedule.hours($0, on: today) != nil } ?? false

    let columns: [(clinicId: String, column: DayColumn)]
    if practitioner, let me {
      let ownClinics = Schedule.published(diary.shifts)
        .filter { $0.staffId == me.id && $0.day == today && $0.kind == .shift }
        .map(\.clinicId)
      columns = ownClinics.flatMap { id in
        Schedule.dayByStaff(diary, clinicId: id, day: today)
          .filter { $0.key == me.id }
          .map { (id, $0) }
      }
    } else {
      let day =
        groupBy == .staff
        ? Schedule.dayByStaff(diary, clinicId: clinicId, day: today)
        : Schedule.dayByRoom(diary, clinicId: clinicId, day: today)
      columns = day.map { (clinicId, $0) }
    }

    let visits =
      practitioner
      ? diary.on(today).filter { $0.staffId == me?.id }.sorted(by: Schedule.byTime)
      : Schedule.visits(diary.on(today), on: today, at: clinicId)
    let held = visits.filter(\.holdsTime)
    let count = { (status: VisitStatus) in held.filter { $0.status == status }.count }
    let lateNow = held.filter { Schedule.lateBy($0, now: now) >= 5 }.count
    let staffColumns =
      practitioner ? columns.map(\.column) : Schedule.dayByStaff(diary, clinicId: clinicId, day: today)
    let freeMinutes = staffColumns.flatMap(\.items).reduce(0) { sum, item in
      guard case .gap(let start, let end) = item else { return sum }
      return sum + max(0, end - max(start, now.minute))
    }
    let done = count(.completed) + count(.noShow)

    let stats = [
      PMStatProps(
        label: words.booked, value: String(held.count), numeric: true, icon: .calendar,
        description: words.bookedHelp(count(.booked))),
      PMStatProps(
        label: words.waiting, value: String(count(.arrived)), numeric: true, icon: .user,
        description: words.waitingHelp),
      PMStatProps(
        label: words.missed, value: String(count(.noShow)), numeric: true, icon: .denied,
        description: words.missedHelp(lateNow)),
      PMStatProps(
        label: words.free, value: Format.duration(freeMinutes), icon: .time,
        description: words.freeHelp),
    ]

    let due = held.filter { $0.status == .booked && $0.start >= now.minute - 45 }.prefix(6)
    let next = held.first { $0.status == .arrived } ?? due.first
    let change = Days.clockChange(today)
    let part: DayPart = now.minute < 720 ? .morning : now.minute < 1020 ? .afternoon : .evening
    let dayShows: TodayModel.DayShows =
      practitioner
      ? (columns.isEmpty ? .noVisits : .columns)
      : !open ? .closed : columns.isEmpty ? .noStaff : .columns
    let waiters = can.desk && forced != .empty ? Array(waitRows(at: clinicId).prefix(4)) : []

    return TodayModel(
      // A dashboard has no empty state of its own: held empty, it draws a day with nothing in it.
      loadStatus: forced == .empty ? .ready : shown(isLoaded("today") ? .ready : .loading),
      words: TodayWords(),
      title: words.greeting(part, Format.firstName(me?.name ?? "")),
      description: practitioner
        ? words.yourDescription(format.longDay(today))
        : words.description(format.longDay(today), clinic?.name ?? Words.common.clinic),
      stats: stats,
      canBook: can.desk,
      showClinic: !practitioner,
      clinicOptions: clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      clinicId: clinicId,
      hasClock: change != nil,
      clockTitle: change.map { words.clockTitle($0.back) } ?? "",
      clockBody: change.map {
        words.clockBody($0.back, format.time($0.at), Format.duration(60))
      } ?? "",
      groupOptions: [
        PMSegmentedControlOption(value: TodayGroup.staff.rawValue, label: words.byStaff),
        PMSegmentedControlOption(value: TodayGroup.room.rawValue, label: words.byRoom),
      ],
      groupBy: groupBy.rawValue,
      dayShows: dayShows,
      closedTitle: words.closedTitle(clinic?.name ?? Words.common.clinic),
      columns: columns.map { todayColumn($0.column, clinicId: $0.clinicId) },
      progress: held.isEmpty ? 0 : (Double(done) / Double(held.count) * 100).rounded(),
      progressLabel: words.progressLabel(done, held.count),
      forDesk: !practitioner,
      hasArrivals: !due.isEmpty,
      arrivals: due.map { visit in
        let name = patientName(visit.patientId)
        return TodayArrival(
          id: visit.id, name: name,
          detail: words.arrivalDetail(format.time(visit.start), roomName(visit.clinicId, visit.roomId)),
          checkInLabel: words.checkInLabel(name))
      },
      hasNext: next != nil,
      next: next.map { visitRow($0, noteFirst: true) } ?? .none,
      hasWaiters: !waiters.isEmpty,
      waiters: waiters)
  }

  private func todayColumn(_ column: DayColumn, clinicId: String) -> TodayColumn {
    let words = Words.today.self
    let room = roomName(clinicId, column.roomId)
    let byRoom = column.shift == nil
    let title = byRoom ? room : (column.staff?.name ?? Words.common.unknownPerson)
    let detail =
      byRoom
      ? (column.staff?.name ?? words.roomEmpty)
      : [
        column.staff?.title,
        column.roomId == nil ? nil : room,
        column.shift.map { words.shift(format.span($0.start, $0.end - $0.start)) },
      ].compactMap { $0 }.joined(separator: " · ")
    let rows = column.items.map { item -> TodayRow in
      switch item {
      case .visit(let visit):
        return visitRow(visit, noteFirst: false)
      case .gap(let start, let end):
        let from = max(start, Int((Double(now.minute) / 5).rounded(.up)) * 5)
        let bookable = can.desk && column.staff != nil && !byRoom && end > now.minute + 5
        return TodayRow(
          id: "gap|\(column.staff?.id ?? "")|\(from)|\(clinicId)",
          title: words.freeTitle,
          description: words.freeDetail(format.span(start, end - start), Format.duration(end - start)),
          isVisit: false, bookable: bookable,
          bookLabel: words.bookGapLabel(column.staff?.name ?? "", format.time(from)),
          status: "", variant: .soft, tone: .neutral)
      }
    }
    return TodayColumn(
      id: "\(clinicId):\(column.key)", title: title, detail: detail,
      hasStaff: column.staff != nil,
      avatarName: (column.staff?.name ?? "").replacingOccurrences(of: "Dr ", with: ""),
      hasProgress: column.held > 0,
      progress: column.held == 0 ? 0 : (Double(column.done) / Double(column.held) * 100).rounded(),
      progressLabel: words.columnProgress(title),
      doneText: words.column(column.done, column.held),
      listLabel: byRoom ? words.roomList(title) : words.visitList(title),
      rows: rows)
  }

  /// A visit as a row: its time and patient, its service, and its status or how late it is.
  private func visitRow(_ visit: Appointment, noteFirst: Bool) -> TodayRow {
    let words = Words.today.self
    let late = Schedule.lateBy(visit, now: now)
    let detail = words.visitDetail(serviceName(visit.serviceId), Format.duration(visit.minutes))
    return TodayRow(
      id: visit.id,
      title: words.visit(format.time(visit.start), patientName(visit.patientId)),
      description: noteFirst && !visit.note.isEmpty ? visit.note : detail,
      isVisit: true, bookable: false, bookLabel: "",
      status: visit.status == .booked && late >= 5 ? Words.late(late) : Words.status(visit.status),
      variant: visit.status == .booked && late < 5 ? .outline : .soft,
      tone: visit.status == .booked && late >= 5 ? .warning : CalendarStatus.tone(visit.status))
  }

  /// Books the free time a row stands for, from its first bookable minute.
  func bookGap(_ rowId: String) {
    let parts = rowId.split(separator: "|", omittingEmptySubsequences: false).map(String.init)
    guard parts.count == 4, parts[0] == "gap", !parts[1].isEmpty, let start = Int(parts[2]) else {
      return
    }
    startBooking { draft in
      draft.clinicId = parts[3]
      draft.staffId = parts[1]
      draft.day = self.today
      draft.own = true
      draft.ownStart = start
      draft.step = BookingStep.patient.rawValue
    }
  }
}

struct TodayRoute: View {
  @Environment(Desk.self) private var desk
  @State private var groupBy: TodayGroup = .staff
  @State private var tourStep: Double = 0

  var body: some View {
    let model = desk.todayModel(groupBy: groupBy)
    TodayView(
      model: model,
      actions: TodayActions(
        onRetry: { desk.retry() },
        onBook: { desk.startBooking() },
        onClinicChange: { id in if let id { desk.setPrefs { $0.clinicId = id } } },
        onGroupBy: { groupBy = TodayGroup(rawValue: $0) ?? .staff },
        onOpenCalendar: { desk.router.show(.calendar) },
        onOpenRota: { desk.router.open(.rota) },
        onOpenVisit: { desk.router.open(.visit($0)) },
        onOpenRow: { id in
          if id.hasPrefix("gap|") { desk.bookGap(id) } else { desk.router.open(.visit(id)) }
        },
        onCheckIn: { desk.setStatus($0, .arrived) },
        onOpenNext: { if model.hasNext { desk.router.open(.visit(model.next.id)) } },
        onOpenEntry: { desk.router.show(.waitlist, [.entry($0)]) },
        onOpenWaitlist: { desk.router.show(.waitlist) }))
    .background {
      if desk.isLoaded("today") && desk.forced == nil && !desk.hasToured {
        PMTour(
          steps: steps, open: true,
          onEnd: { _ in desk.toured(true) },
          step: tourStep, onStepChange: { tourStep = $0 },
          messages: PMTourMessages(
            next: Words.tour.next, previous: Words.tour.previous, done: Words.tour.done,
            close: Words.tour.close,
            position: { Words.tour.position(Int($0), Int($1)) }))
      }
    }
    .task { await desk.load("today") }
  }

  /// The tour's steps: the arrivals and booking steps are the desk's.
  private var steps: [PMTourStep] {
    let tour = Words.tour.self
    var steps = [
      PMTourStep(id: "welcome", title: tour.welcomeTitle, body: tour.welcomeBody),
      PMTourStep(id: "day", title: tour.dayTitle, body: tour.dayBody),
    ]
    if desk.can.desk {
      steps.append(PMTourStep(id: "arrivals", title: tour.arrivalsTitle, body: tour.arrivalsBody))
      steps.append(PMTourStep(id: "book", title: tour.bookTitle, body: tour.bookBody))
    }
    steps.append(PMTourStep(id: "help", title: tour.helpTitle, body: tour.helpBody))
    return steps
  }
}
