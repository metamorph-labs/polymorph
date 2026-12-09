// The manager's figures, as the web app works them out
// (`apps/scheduler/src/logic/insights.ts`): utilisation, no-shows and
// cancellations over a range of days, by weekday and hour, by practitioner,
// by week, and the patients who miss most.

import Foundation

struct DayRange: Hashable, Sendable {
  var from: String
  var to: String

  /// The `days` days before today, today left out.
  static func before(_ today: String, days: Int) -> DayRange {
    DayRange(from: Days.add(today, -days), to: Days.add(today, -1))
  }

  func holds(_ day: String) -> Bool { day >= from && day <= to }
}

struct Summary: Hashable, Sendable {
  var visits: Int
  var utilisation: Double
  var noShowRate: Double
  var cancelRate: Double
  var missed: Int
  var cancelled: Int
}

struct HeatCell: Hashable, Sendable {
  var weekday: Int
  var hour: Int
  var percent: Int?
}

struct StaffLine: Hashable, Sendable {
  var staff: Staff
  var visits: Int
  var missed: Int
  var utilisation: Double
}

struct WeekLine: Hashable, Sendable {
  var week: String
  var visits: Int
  var missed: Int
  var rate: Double
}

struct MissLine: Hashable, Sendable {
  var patient: Patient
  var missed: Int
  var visits: Int
}

enum InsightsFigures {
  private static func share(_ part: Int, _ whole: Int) -> Double {
    whole == 0 ? 0 : Double(part) / Double(whole)
  }

  private static func practitioners(_ diary: Diary) -> Set<String> {
    Set(diary.staff.filter { $0.role == .practitioner }.map(\.id))
  }

  static func summary(_ diary: Diary, _ range: DayRange, clinicId: String?) -> Summary {
    let people = practitioners(diary)
    let visits = diary.appointments.filter {
      range.holds($0.day) && (clinicId == nil || $0.clinicId == clinicId)
    }
    let rota = Schedule.published(diary.shifts).filter {
      $0.kind == .shift && people.contains($0.staffId) && range.holds($0.day)
        && (clinicId == nil || $0.clinicId == clinicId)
    }.reduce(0) { $0 + $1.end - $1.start }
    let booked = visits.filter(\.holdsTime).reduce(0) { $0 + $1.minutes }
    let missed = visits.filter { $0.status == .noShow }.count
    let cancelled = visits.filter { $0.status == .cancelled }.count
    let due = visits.count - cancelled
    return Summary(
      visits: due, utilisation: share(booked, rota), noShowRate: share(missed, due),
      cancelRate: share(cancelled, visits.count), missed: missed, cancelled: cancelled)
  }

  /// How full each hour of each weekday was: booked minutes against rota minutes.
  static func grid(_ diary: Diary, _ range: DayRange, clinicId: String?) -> [HeatCell] {
    var rota: [String: Int] = [:]
    var booked: [String: Int] = [:]
    func spread(_ into: inout [String: Int], _ day: String, _ start: Int, _ end: Int) {
      let weekday = Days.weekday(day)
      var hour = start / 60
      while hour * 60 < end {
        into["\(weekday):\(hour)", default: 0] += min(end, (hour + 1) * 60) - max(start, hour * 60)
        hour += 1
      }
    }
    let people = practitioners(diary)
    for shift in Schedule.published(diary.shifts)
    where shift.kind == .shift && people.contains(shift.staffId) && range.holds(shift.day)
      && (clinicId == nil || shift.clinicId == clinicId)
    {
      spread(&rota, shift.day, shift.start, shift.end)
    }
    for visit in diary.appointments
    where visit.holdsTime && range.holds(visit.day) && (clinicId == nil || visit.clinicId == clinicId)
    {
      spread(&booked, visit.day, visit.start, visit.end)
    }
    let hours = rota.keys.compactMap { Int($0.split(separator: ":")[1]) }
    guard let first = hours.min(), let last = hours.max() else { return [] }
    var cells: [HeatCell] = []
    for weekday in 0..<7 {
      for hour in first...last {
        let on = rota["\(weekday):\(hour)"] ?? 0
        let percent =
          on == 0
          ? nil : min(100, Int((Double(booked["\(weekday):\(hour)"] ?? 0) / Double(on) * 100).rounded()))
        cells.append(HeatCell(weekday: weekday, hour: hour, percent: percent))
      }
    }
    return cells
  }

  static func byPractitioner(_ diary: Diary, _ range: DayRange, clinicId: String?) -> [StaffLine] {
    diary.staff.filter { $0.role == .practitioner }.map { staff in
      let own = Diary(
        clinics: diary.clinics, services: diary.services, staff: [staff],
        appointments: diary.appointments.filter { $0.staffId == staff.id },
        shifts: diary.shifts.filter { $0.staffId == staff.id })
      let summary = summary(own, range, clinicId: clinicId)
      return StaffLine(
        staff: staff, visits: summary.visits, missed: summary.missed,
        utilisation: summary.utilisation)
    }.filter { $0.visits > 0 }
  }

  static func byWeek(_ diary: Diary, _ range: DayRange, clinicId: String?, firstDay: Int)
    -> [WeekLine]
  {
    var weeks: [String: (visits: Int, missed: Int)] = [:]
    for visit in diary.appointments
    where range.holds(visit.day) && visit.status != .cancelled
      && (clinicId == nil || visit.clinicId == clinicId)
    {
      let week = Days.startOfWeek(visit.day, first: firstDay)
      var line = weeks[week] ?? (0, 0)
      line.visits += 1
      if visit.status == .noShow { line.missed += 1 }
      weeks[week] = line
    }
    return weeks.keys.sorted().map { week in
      let line = weeks[week]!
      return WeekLine(
        week: week, visits: line.visits, missed: line.missed,
        rate: (share(line.missed, line.visits) * 1000).rounded() / 10)
    }
  }

  static func mostMissed(
    _ diary: Diary, patients: [Patient], _ range: DayRange, clinicId: String?, limit: Int
  ) -> [MissLine] {
    var lines: [String: (missed: Int, visits: Int)] = [:]
    for visit in diary.appointments
    where range.holds(visit.day) && visit.status != .cancelled
      && (clinicId == nil || visit.clinicId == clinicId)
    {
      var line = lines[visit.patientId] ?? (0, 0)
      line.visits += 1
      if visit.status == .noShow { line.missed += 1 }
      lines[visit.patientId] = line
    }
    return lines.filter { $0.value.missed > 0 }
      .sorted {
        $0.value.missed != $1.value.missed
          ? $0.value.missed > $1.value.missed
          : $0.value.visits != $1.value.visits ? $0.value.visits < $1.value.visits : $0.key < $1.key
      }
      .prefix(limit)
      .compactMap { id, line in
        patients.first { $0.id == id }.map { MissLine(patient: $0, missed: line.missed, visits: line.visits) }
      }
  }
}
