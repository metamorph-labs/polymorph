// The rota's rules, as the web app has them (`apps/scheduler/src/logic/rota.ts`):
// whether a month is published or holds a draft, why a shift is refused, the
// visits a change would leave without cover, copying a month, and hours worked.

import Foundation

enum MonthState: String, Sendable {
  case empty, draft, published, changed
}

enum ShiftProblem: Hashable, Sendable {
  case order
  case closed
  case outsideHours(open: Int, close: Int)
  case overlap(Shift)
}

enum RotaRules {
  /// A month's state, and how many of its shifts a draft adds, changes or takes away.
  static func status(_ shifts: [Shift], month: String, clinicId: String? = nil)
    -> (state: MonthState, changes: Int)
  {
    let inMonth = shifts.filter {
      Days.month(of: $0.day) == month && (clinicId == nil || $0.clinicId == clinicId)
    }
    let published = inMonth.filter { $0.state == .published }
    let changes = inMonth.filter { $0.state == .draft || $0.removed == true }.count
    if inMonth.isEmpty { return (.empty, 0) }
    if changes == 0 { return (.published, 0) }
    return (published.isEmpty ? .draft : .changed, changes)
  }

  /// The months that hold unpublished changes, earliest first.
  static func monthsWithChanges(_ shifts: [Shift]) -> [String] {
    Set(shifts.filter { $0.state == .draft || $0.removed == true }.map { Days.month(of: $0.day) })
      .sorted()
  }

  /// Why a shift cannot go on the rota, or `nil` when it can.
  static func problem(_ diary: Diary, _ shift: Shift) -> ShiftProblem? {
    if shift.kind == .shift {
      if shift.end <= shift.start { return .order }
      guard let clinic = diary.clinics.first(where: { $0.id == shift.clinicId }),
        let hours = Schedule.hours(clinic, on: shift.day)
      else { return .closed }
      if shift.start < hours.open || shift.end > hours.close {
        return .outsideHours(open: hours.open, close: hours.close)
      }
    }
    // A draft that replaces a published shift carries its id with a mark, and does not overlap it.
    let replaced = shift.id.hasSuffix("~") ? String(shift.id.dropLast()) : shift.id
    let other = Schedule.drafted(diary.shifts).first {
      $0.id != shift.id && $0.id != replaced && $0.staffId == shift.staffId && $0.day == shift.day
        && (shift.kind == .leave || $0.kind == .leave
          || Days.overlaps(shift.start, shift.end, $0.start, $0.end))
    }
    return other.map { .overlap($0) }
  }

  /// The booked visits a person's day would leave without cover.
  static func uncovered(
    _ appointments: [Appointment], staffId: String, day: String,
    cover: (start: Int, end: Int, clinicId: String)?
  ) -> [Appointment] {
    appointments.filter {
      $0.staffId == staffId && $0.day == day && $0.status == .booked
        && (cover == nil || $0.clinicId != cover!.clinicId || $0.start < cover!.start
          || $0.end > cover!.end)
    }
  }

  /// A month's published shifts as a draft of another month, weekday by weekday.
  static func copy(_ shifts: [Shift], from: String, to: String, clinicId: String? = nil) -> [Shift] {
    let source = Schedule.published(shifts).filter {
      Days.month(of: $0.day) == from && (clinicId == nil || $0.clinicId == clinicId)
        && $0.removed != true
    }
    var pattern: [Int: [Shift]] = [:]
    for day in Days.monthDays(from) {
      let weekday = Days.weekday(day)
      if pattern[weekday] != nil { continue }
      let worked = source.filter { $0.day == day }
      if !worked.isEmpty { pattern[weekday] = worked }
    }
    return Days.monthDays(to).flatMap { day in
      (pattern[Days.weekday(day)] ?? []).map {
        Shift(
          id: "s-\($0.staffId)-\($0.clinicId)-\(day)", staffId: $0.staffId, clinicId: $0.clinicId,
          day: day, start: $0.start, end: $0.end, kind: .shift, state: .draft)
      }
    }
  }

  /// The hours a person works over some days, a shift of six hours or more less its unpaid hour.
  static func hours(_ shifts: [Shift], staffId: String, days: Set<String>) -> Double {
    let minutes = Schedule.drafted(shifts).filter {
      $0.staffId == staffId && $0.kind == .shift && days.contains($0.day)
    }.reduce(0) { sum, shift in
      let length = shift.end - shift.start
      return sum + (length >= 360 ? length - 60 : length)
    }
    return (Double(minutes) / 60 * 10).rounded() / 10
  }
}
