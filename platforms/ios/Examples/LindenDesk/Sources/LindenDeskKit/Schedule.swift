// The rules of the diary, as the web app has them (`apps/scheduler/src/logic/schedule.ts`):
// when a clinic is open, who is on the rota, which times are free, and why a
// time is refused. Every function reads the lists it is given and changes nothing.

import Foundation

/// The lists the rules read.
struct Diary: Sendable {
  var clinics: [Clinic]
  var services: [Service]
  var staff: [Staff]
  var appointments: [Appointment]
  var shifts: [Shift]
  /// The visits of each day, which every check on a day reads.
  let byDay: [String: [Appointment]]

  init(
    clinics: [Clinic], services: [Service], staff: [Staff], appointments: [Appointment],
    shifts: [Shift]
  ) {
    self.clinics = clinics
    self.services = services
    self.staff = staff
    self.appointments = appointments
    self.shifts = shifts
    byDay = Dictionary(grouping: appointments, by: \.day)
  }

  func on(_ day: String) -> [Appointment] { byDay[day] ?? [] }
}

/// The clinics' day and minute now.
struct Now: Hashable, Codable, Sendable {
  var day: String
  var minute: Int
}

/// Why a time cannot be booked.
enum Problem: Hashable, Sendable {
  case past
  case closed
  case beforeOpen(open: Int)
  case afterClose(close: Int)
  case leave
  case elsewhere(clinicId: String)
  case offRota
  case outsideShift(start: Int, end: Int)
  case clash(Appointment)
  case patientClash(Appointment)
  case noRoom
}

struct SlotAsk: Sendable {
  var clinicId: String
  var staffId: String
  var day: String
  var start: Int
  var minutes: Int
  var patientId: String?
  /// The visit being moved, which does not clash with itself.
  var ignoreId: String?
}

/// A free time found for a service.
struct Slot: Hashable, Sendable {
  var day: String
  var start: Int
  var minutes: Int
  var staffId: String
  var clinicId: String

  var key: String { "\(day)|\(start)|\(staffId)" }
}

/// One item of a practitioner's or a room's day: a visit, or free time between visits.
enum DayItem: Hashable, Sendable {
  case visit(Appointment)
  case gap(start: Int, end: Int)
}

/// A practitioner's or a room's day.
struct DayColumn: Hashable, Sendable {
  var key: String
  var staff: Staff?
  var roomId: String?
  var shift: Shift?
  var items: [DayItem]
  /// The visits that hold their time.
  var held: Int
  /// The visits that are over: seen or missed.
  var done: Int
}

enum Schedule {
  static func hours(_ clinic: Clinic, on day: String) -> DayHours? {
    let index = Days.weekday(day)
    return clinic.hours.indices.contains(index) ? clinic.hours[index] : nil
  }

  /// The rota staff see and booking reads: what has been published.
  static func published(_ shifts: [Shift]) -> [Shift] {
    shifts.filter { $0.state == .published }
  }

  /// The rota as a manager edits it: drafts in, and the published shifts they take away out.
  static func drafted(_ shifts: [Shift]) -> [Shift] {
    shifts.filter { $0.removed != true }
  }

  static func byTime(_ a: Appointment, _ b: Appointment) -> Bool {
    a.day == b.day ? a.start < b.start : a.day < b.day
  }

  /// A day's visits at a clinic, earliest first. A `nil` clinic is every clinic.
  static func visits(_ appointments: [Appointment], on day: String, at clinicId: String?)
    -> [Appointment]
  {
    appointments.filter { $0.day == day && (clinicId == nil || $0.clinicId == clinicId) }
      .sorted(by: byTime)
  }

  /// The practitioners who offer a service at a clinic.
  static func offering(_ diary: Diary, _ service: Service, at clinicId: String) -> [Staff] {
    diary.staff.filter {
      $0.role == .practitioner && $0.groups.contains(service.group) && $0.clinicIds.contains(clinicId)
    }
  }

  /// Why a time cannot be booked, or `nil` when it can. The first reason found
  /// is the one a person can act on soonest: the clinic's hours before the
  /// rota, the rota before another visit.
  static func check(_ diary: Diary, _ ask: SlotAsk, now: Now) -> Problem? {
    let end = ask.start + ask.minutes
    if ask.day < now.day || (ask.day == now.day && ask.start < now.minute) { return .past }
    guard let clinic = diary.clinics.first(where: { $0.id == ask.clinicId }),
      let hours = hours(clinic, on: ask.day)
    else { return .closed }
    if ask.start < hours.open { return .beforeOpen(open: hours.open) }
    if end > hours.close { return .afterClose(close: hours.close) }

    let days = published(diary.shifts).filter { $0.staffId == ask.staffId && $0.day == ask.day }
    if days.contains(where: { $0.kind == .leave }) { return .leave }
    let here = days.filter { $0.clinicId == ask.clinicId }
    if here.isEmpty {
      if let other = days.first(where: { $0.clinicId != ask.clinicId }) {
        return .elsewhere(clinicId: other.clinicId)
      }
      return .offRota
    }
    if !here.contains(where: { ask.start >= $0.start && end <= $0.end }), let first = here.first {
      return .outsideShift(start: first.start, end: first.end)
    }
    let sameDay = diary.on(ask.day).filter { $0.holdsTime && $0.id != ask.ignoreId }
    if let clash = sameDay.first(where: {
      $0.staffId == ask.staffId && Days.overlaps(ask.start, end, $0.start, $0.end)
    }) {
      return .clash(clash)
    }
    if let patientId = ask.patientId,
      let own = sameDay.first(where: {
        $0.patientId == patientId && Days.overlaps(ask.start, end, $0.start, $0.end)
      })
    {
      return .patientClash(own)
    }
    if room(diary, ask) == nil { return .noRoom }
    return nil
  }

  /// The room a visit takes: the one the practitioner already uses that day
  /// when it is free, and otherwise the first free room. `nil` when every room is taken.
  static func room(_ diary: Diary, _ ask: SlotAsk) -> String? {
    guard let clinic = diary.clinics.first(where: { $0.id == ask.clinicId }) else { return nil }
    let end = ask.start + ask.minutes
    let sameDay = diary.on(ask.day).filter {
      $0.clinicId == ask.clinicId && $0.holdsTime && $0.id != ask.ignoreId
    }
    let taken = Set(
      sameDay.filter {
        $0.staffId != ask.staffId && Days.overlaps(ask.start, end, $0.start, $0.end)
      }.map(\.roomId))
    if let usual = sameDay.first(where: { $0.staffId == ask.staffId })?.roomId,
      !taken.contains(usual), clinic.rooms.contains(where: { $0.id == usual })
    {
      return usual
    }
    // A room another practitioner uses that day stays theirs while any other is free.
    let theirs = Set(sameDay.filter { $0.staffId != ask.staffId }.map(\.roomId))
    let free = clinic.rooms.filter { !taken.contains($0.id) }
    return (free.first { !theirs.contains($0.id) } ?? free.first)?.id
  }

  /// The first free times for a service: for each day and practitioner, the
  /// earliest time in each part of the day, so the choices spread over mornings
  /// and afternoons instead of listing one morning five minutes apart.
  static func freeSlots(
    _ diary: Diary, clinicId: String, service: Service, staffId: String?, from: String,
    patientId: String? = nil, parts: [DayPart] = [], limit: Int = 6, horizon: Int = 42,
    ignoreId: String? = nil, now: Now
  ) -> [Slot] {
    let people =
      staffId == nil
      ? offering(diary, service, at: clinicId) : diary.staff.filter { $0.id == staffId }
    let shifts = published(diary.shifts).filter { $0.clinicId == clinicId && $0.kind == .shift }
    var found: [Slot] = []
    let first = from < now.day ? now.day : from
    var offset = 0
    while offset < horizon && found.count < limit {
      let day = Days.add(first, offset)
      var today: [Slot] = []
      for person in people {
        var seen = Set<DayPart>()
        for shift in shifts where shift.staffId == person.id && shift.day == day {
          var start = shift.start
          while start + service.minutes <= shift.end {
            defer { start += 5 }
            let part = DayPart.of(start)
            if seen.contains(part) || (!parts.isEmpty && !parts.contains(part)) { continue }
            let ask = SlotAsk(
              clinicId: clinicId, staffId: person.id, day: day, start: start,
              minutes: service.minutes, patientId: patientId, ignoreId: ignoreId)
            if check(diary, ask, now: now) != nil { continue }
            seen.insert(part)
            today.append(
              Slot(
                day: day, start: start, minutes: service.minutes, staffId: person.id,
                clinicId: clinicId))
          }
        }
      }
      found += today.sorted { $0.start < $1.start }
      offset += 1
    }
    return Array(found.prefix(limit))
  }

  private static let shortestGap = 10

  private static func withGaps(_ visits: [Appointment], _ start: Int, _ end: Int) -> [DayItem] {
    var items: [DayItem] = []
    var cursor = start
    for visit in visits {
      if visit.start - cursor >= shortestGap { items.append(.gap(start: cursor, end: visit.start)) }
      items.append(.visit(visit))
      cursor = max(cursor, visit.end)
    }
    if end - cursor >= shortestGap { items.append(.gap(start: cursor, end: end)) }
    return items
  }

  /// A clinic's day as one column for each practitioner on the rota, with the free time between visits.
  static func dayByStaff(_ diary: Diary, clinicId: String, day: String) -> [DayColumn] {
    let visits = visits(diary.on(day), on: day, at: clinicId).filter(\.holdsTime)
    let shifts = published(diary.shifts).filter {
      $0.day == day && $0.clinicId == clinicId && $0.kind == .shift
    }.sorted { $0.start < $1.start }
    return shifts.compactMap { shift in
      guard let staff = diary.staff.first(where: { $0.id == shift.staffId }),
        staff.role == .practitioner
      else { return nil }
      let own = visits.filter { $0.staffId == staff.id }
      return DayColumn(
        key: staff.id, staff: staff, roomId: own.first?.roomId, shift: shift,
        items: withGaps(own, shift.start, shift.end), held: own.count,
        done: own.filter(\.isDone).count)
    }
  }

  /// A clinic's day as one column for each room, with the free time inside opening hours.
  static func dayByRoom(_ diary: Diary, clinicId: String, day: String) -> [DayColumn] {
    guard let clinic = diary.clinics.first(where: { $0.id == clinicId }),
      let hours = hours(clinic, on: day)
    else { return [] }
    let visits = visits(diary.on(day), on: day, at: clinicId).filter(\.holdsTime)
    return clinic.rooms.map { room in
      let own = visits.filter { $0.roomId == room.id }
      return DayColumn(
        key: room.id, staff: diary.staff.first { $0.id == own.first?.staffId }, roomId: room.id,
        shift: nil, items: withGaps(own, hours.open, hours.close), held: own.count,
        done: own.filter(\.isDone).count)
    }
  }

  /// The waiting-list entries a freed time fits: the same clinic and kind of
  /// visit, no longer than the time, and the practitioner asked for.
  static func waiters(_ diary: Diary, _ waitlist: [WaitlistEntry], for freed: Appointment)
    -> [WaitlistEntry]
  {
    guard let freedService = diary.services.first(where: { $0.id == freed.serviceId }) else {
      return []
    }
    return waitlist.filter { entry in
      guard let service = diary.services.first(where: { $0.id == entry.serviceId }) else {
        return false
      }
      return entry.clinicId == freed.clinicId && entry.patientId != freed.patientId
        && service.group == freedService.group && service.minutes <= freed.minutes
        && (entry.staffId == nil || entry.staffId == freed.staffId)
        && (entry.parts.isEmpty || entry.parts.contains(DayPart.of(freed.start)))
    }
  }

  /// How late a booked visit is at a minute of its day, in minutes. Zero when it is not.
  static func lateBy(_ visit: Appointment, now: Now) -> Int {
    guard visit.status == .booked, visit.day == now.day else { return 0 }
    return max(0, now.minute - visit.start)
  }
}
