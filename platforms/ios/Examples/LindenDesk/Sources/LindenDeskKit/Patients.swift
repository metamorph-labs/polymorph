// The patients list's rules and a record's visits
// (`apps/scheduler/src/screens/PatientsPage.tsx`, `PatientPage.tsx`). The list
// finds a person by whatever a caller says: a name, a patient number, a phone
// number or a postcode. It filters by home clinic and by one of four things the
// desk looks for, sorts, and pages.

import Foundation

/// What the list's "Show" filter keeps.
enum PatientShow: String, CaseIterable, Sendable {
  case booked, allergies, recent, missed
}

/// The columns the list sorts by.
enum PatientSortKey: String, CaseIterable, Sendable {
  case name, born, next
}

/// One patient with the visits the list reads.
struct PatientEntry: Hashable, Sendable {
  var patient: Patient
  /// The next visit that holds its time and has not started.
  var next: Appointment?
  /// The latest visit that holds its time and has started or gone.
  var last: Appointment?
  /// Whether they missed a visit in the last sixty days.
  var missed: Bool
}

/// The search and the filters.
struct PatientFilter: Hashable, Sendable {
  var query = ""
  var clinicId: String?
  var show: PatientShow?

  var isFiltered: Bool {
    !query.trimmingCharacters(in: .whitespaces).isEmpty || clinicId != nil || show != nil
  }
}

enum PatientList {
  static let perPage = 25
  /// How far back a no-show counts as missing a visit lately.
  static let missedDays = 60
  /// How far back a registration counts as recent.
  static let recentDays = 90

  /// Every patient, with their next and last visit.
  static func entries(_ patients: [Patient], _ appointments: [Appointment], now: Now)
    -> [PatientEntry]
  {
    var visits: [String: [Appointment]] = [:]
    for visit in appointments where visit.holdsTime {
      visits[visit.patientId, default: []].append(visit)
    }
    let since = Days.add(now.day, -missedDays)
    return patients.map { patient in
      let own = (visits[patient.id] ?? []).sorted(by: Schedule.byTime)
      let upcoming = { (visit: Appointment) in
        visit.day > now.day || (visit.day == now.day && visit.start >= now.minute)
      }
      return PatientEntry(
        patient: patient, next: own.first(where: upcoming),
        last: own.last { !upcoming($0) },
        missed: own.contains { $0.status == .noShow && $0.day >= since })
    }
  }

  /// The entries the search and the filters keep, in the order given.
  static func matching(_ entries: [PatientEntry], _ filter: PatientFilter, today: String)
    -> [PatientEntry]
  {
    let needle = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let recentFrom = Days.add(today, -recentDays)
    return entries.filter { entry in
      let patient = entry.patient
      if let clinicId = filter.clinicId, patient.clinicId != clinicId { return false }
      switch filter.show {
      case .booked: if entry.next == nil { return false }
      case .allergies: if patient.allergies.isEmpty { return false }
      case .recent: if patient.registered < recentFrom { return false }
      case .missed: if !entry.missed { return false }
      case nil: break
      }
      guard !needle.isEmpty else { return true }
      return [patient.name, patient.preferred, patient.phone, patient.postcode, patient.id]
        .joined(separator: " ").lowercased().contains(needle)
    }
  }

  /// The entries in the order a column gives. A patient with no next visit
  /// sorts last in either direction; equal entries keep the order of their ids.
  static func sorted(_ entries: [PatientEntry], by key: PatientSortKey, ascending: Bool)
    -> [PatientEntry]
  {
    func value(_ entry: PatientEntry) -> String? {
      switch key {
      case .name: "\(entry.patient.last) \(entry.patient.first)"
      case .born: entry.patient.dob
      case .next: entry.next.map { "\($0.day)\(String(format: "%04d", $0.start))" }
      }
    }
    return entries.sorted { a, b in
      switch (value(a), value(b)) {
      case (nil, nil): return a.patient.id < b.patient.id
      case (nil, _): return false
      case (_, nil): return true
      case (let left?, let right?):
        let order =
          key == .name ? left.localizedStandardCompare(right) : left.compare(right)
        if order == .orderedSame { return a.patient.id < b.patient.id }
        return ascending ? order == .orderedAscending : order == .orderedDescending
      }
    }
  }

  static func pageCount(_ count: Int) -> Int {
    max(1, (count + perPage - 1) / perPage)
  }

  /// The page shown: the one asked for, held to the pages there are.
  static func page(_ page: Int, of count: Int) -> Int {
    min(max(1, page), pageCount(count))
  }

  /// The entries on a page, counted from 1.
  static func slice(_ entries: [PatientEntry], page: Int) -> [PatientEntry] {
    let shown = self.page(page, of: entries.count)
    let start = (shown - 1) * perPage
    return Array(entries[start..<min(entries.count, start + perPage)])
  }
}

/// A record's visits, as its Visits tab shows them.
struct PatientVisits: Sendable {
  /// Booked visits that have not ended, earliest first.
  var upcoming: [Appointment]
  /// Every other visit, newest first: kept, missed, cancelled.
  var past: [Appointment]

  init(_ patientId: String, _ appointments: [Appointment], now: Now) {
    let own = appointments.filter { $0.patientId == patientId }.sorted(by: Schedule.byTime)
    let coming = { (visit: Appointment) in
      visit.status == .booked
        && (visit.day > now.day || (visit.day == now.day && visit.end > now.minute))
    }
    upcoming = own.filter(coming)
    past = own.filter { !coming($0) }.reversed()
  }

  /// The visits that were due: kept or missed, never cancelled.
  var due: Int {
    past.filter { $0.status == .completed || $0.status == .arrived || $0.status == .noShow }.count
  }
  var missed: Int { past.filter { $0.status == .noShow }.count }

  static let perPage = 8
}
