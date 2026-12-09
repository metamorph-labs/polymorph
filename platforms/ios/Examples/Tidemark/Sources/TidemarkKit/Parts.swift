// What the app's screens share: the options lists the members take, the icon
// and tone each kind of report and annotation wears, the conversions between
// the engine's days and the members' dates, and a report worked out away from
// the main thread.

import PolymorphUI
import SwiftUI

/// Conversions between the engine's days (days since 1970) and the members' dates.
enum Days {
  static func calendarDate(_ day: Int) -> PMCalendarDate {
    let parts = Time.isoOfDay(day).split(separator: "-").compactMap { Double($0) }
    return PMCalendarDate(year: parts[0], month: parts[1], day: parts[2])
  }

  /// A member's date as a day of the engine's.
  static func day(_ date: PMCalendarDate) -> Int {
    Time.dayOfIso(iso(date)) ?? 0
  }

  /// A member's date as an ISO day, `2026-08-04`.
  static func iso(_ date: PMCalendarDate) -> String {
    String(format: "%04d-%02d-%02d", Int(date.year), Int(date.month), Int(date.day))
  }
}

/// Select options from value and label pairs.
func options(_ pairs: [(String, String)]) -> [PMSelectOptionEntry] {
  pairs.map { .option(PMSelectOption(value: $0.0, label: $0.1)) }
}

/// The icon each kind of report wears in a list, a menu and search.
func kindIcon(_ kind: ReportKind) -> PMIconRole {
  switch kind {
  case .trend: .ledger
  case .funnel: .filter
  case .retention: .table
  case .breakdown: .listBulleted
  case .distribution: .sort
  case .scatter: .location
  case .profile: .model
  }
}

func annotationTone(_ kind: AnnotationKind) -> PMTimelineTone {
  switch kind {
  case .launch: .accent
  case .incident: .danger
  case .campaign: .info
  case .note: .neutral
  }
}

func annotationIcon(_ kind: AnnotationKind) -> PMIconRole {
  switch kind {
  case .launch: .delivery
  case .incident: .warning
  case .campaign: .send
  case .note: .comment
  }
}

extension WeekStart {
  var firstDayOfWeek: PMFirstDayOfWeek {
    PMFirstDayOfWeek(rawValue: day) ?? .firstDayOfWeek1
  }
}

/// The person a report names, by id.
func personName(_ id: String) -> String { Catalog.person(id)?.name ?? id }

/// A report's result, or why it cannot run: what a pin and the report screen draw.
enum Run: Sendable {
  case done(ReportResult)
  case broken(String)

  var result: ReportResult? {
    if case .done(let result) = self { return result }
    return nil
  }
}

extension Session {
  /// What a report depends on besides its own definition: a change elsewhere in the state does not
  /// run it again.
  var runKey: RunKey {
    RunKey(
      seedDay: state.seedDay, segments: state.segments, annotations: state.annotations,
      preferences: state.settings.preferences)
  }

  /// A report worked out away from the main thread: tens of thousands of events take longer than a
  /// frame.
  func run(_ def: ReportDef) async -> Run {
    let context = self.context
    return await Task.detached(priority: .userInitiated) {
      if let fault = Reports.fault(def) { return Run.broken(fault) }
      return Run.done(Reports.run(def, context))
    }.value
  }
}

struct RunKey: Hashable, Sendable {
  var seedDay: Int
  var segments: [Segment]
  var annotations: [Annotation]
  var preferences: Preferences
}
