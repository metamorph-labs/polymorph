// Insights: the emitted dashboard's model and actions (`Screens/insights.json`), from the
// manager's figures (`InsightsFigures`) over the last four or eight weeks, at one clinic or all
// (`apps/scheduler/src/screens/InsightsPage.tsx`). A row of the patients who miss most opens
// their record. The page is the practice manager's; anyone else is told whose it is.

import PolymorphUI
import SwiftUI

/// The Insights page's words.
struct InsightsWords {
  var title = Words.insights.title
  var range = Words.insights.range
  var clinic = Words.insights.clinic
  var allClinics = Words.common.allClinics
  var heatTitle = Words.insights.heatTitle
  var heatLabel = Words.insights.heatLabel
  var heatHour = Words.insights.heatHour
  var heatWeekday = Words.insights.heatWeekday
  var heatHelp = Words.insights.heatHelp
  var heatEmpty = Words.insights.heatEmpty
  var weeksTitle = Words.insights.weeksTitle
  var weeksLabel = Words.insights.weeksLabel
  var weeksSeries = Words.insights.weeksSeries
  var weeksWeek = Words.insights.weeksWeek
  var weeksAxis = Words.insights.weeksAxis
  var weeksTarget = Words.insights.weeksTarget
  var peopleChart = Words.insights.peopleChart
  var peopleKept = Words.insights.peopleKept
  var peopleMissed = Words.insights.peopleMissed
  var peopleName = Words.insights.peopleName
  var peopleAxis = Words.insights.peopleAxis
  var peopleTitle = Words.insights.peopleTitle
  var peopleHelp = Words.insights.peopleHelp
  var peopleNone = Words.insights.peopleNone
  var missedTitle = Words.insights.missedTitle
  var missedTable = Words.insights.missedTable
  var missedNone = Words.insights.missedNone
}

/// One practitioner's share of rota time booked, as a Meter shows it.
struct PractitionerLine: Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  /// Out of 100.
  var value: Double
  var text: String
}

/// One patient who missed visits, every cell as text.
struct MissRow: Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var missed: String
  var phone: String
}

/// The figures of a range at a clinic, and the same figures for the range before it, which the stats compare against.
struct InsightsBoard {
  let range: DayRange
  let now: Summary
  let before: Summary
  let grid: [HeatCell]
  let people: [StaffLine]
  let weeks: [WeekLine]
  let missed: [MissLine]

  init(diary: Diary, patients: [Patient], today: String, days: Int, clinicId: String?, firstDay: Int) {
    range = .before(today, days: days)
    let earlier = DayRange(from: Days.add(range.from, -days), to: Days.add(range.from, -1))
    now = InsightsFigures.summary(diary, range, clinicId: clinicId)
    before = InsightsFigures.summary(diary, earlier, clinicId: clinicId)
    let order = (0..<7).map { (firstDay + $0) % 7 }
    grid = InsightsFigures.grid(diary, range, clinicId: clinicId).filter { $0.percent != nil }
      .sorted {
        let a = order.firstIndex(of: $0.weekday) ?? 0
        let b = order.firstIndex(of: $1.weekday) ?? 0
        return a != b ? a < b : $0.hour < $1.hour
      }
    people = InsightsFigures.byPractitioner(diary, range, clinicId: clinicId)
      .sorted { $0.utilisation > $1.utilisation }
    weeks = InsightsFigures.byWeek(diary, range, clinicId: clinicId, firstDay: firstDay)
    missed = InsightsFigures.mostMissed(diary, patients: patients, range, clinicId: clinicId, limit: 8)
  }

  /// A change between two shares, in whole points, as a Stat's delta; `nil` when it is under one point.
  static func delta(_ now: Double, _ before: Double, goodWhenUp: Bool) -> PMStatDelta? {
    let points = Int(((now - before) * 100).rounded())
    guard points != 0 else { return nil }
    return PMStatDelta(
      value: Words.insights.points(abs(points)), direction: points > 0 ? .up : .down,
      positive: (points > 0) == goodWhenUp)
  }
}

struct InsightsRoute: View {
  @Environment(Desk.self) private var desk
  /// Four weeks or eight.
  @State private var days = 28
  /// The clinic counted; `nil` is every clinic.
  @State private var clinicId: String?

  private static let ranges = [28, 56]

  var body: some View {
    if desk.can.manage {
      InsightsView(
        model: model,
        actions: InsightsActions(
          onRetry: { desk.retry() },
          onRangeChange: { value in days = Int(value) ?? 28 },
          onClinicChange: { clinicId = $0 },
          getRowId: { $0.id },
          onRowClick: { row in desk.router.open(.patient(row.id)) }))
      .task { await desk.load("insights") }
    } else {
      NotYoursScreen(page: Words.nav.insights)
    }
  }

  private var model: InsightsModel {
    let format = desk.format
    let words = Words.insights.self
    let board = InsightsBoard(
      diary: desk.shownDiary, patients: desk.patients, today: desk.today, days: days,
      clinicId: clinicId, firstDay: format.firstDay)
    let now = board.now
    let before = board.before
    return InsightsModel(
      // A dashboard has no empty state of its own: held empty, it draws a period with nothing in it.
      loadStatus: desk.forced == .empty
        ? .ready : desk.shown(desk.isLoaded("insights") ? .ready : .loading),
      words: InsightsWords(),
      description: words.description(
        words.rangeText(format.date(board.range.from), format.date(board.range.to)),
        desk.clinic(clinicId)?.name ?? Words.common.allClinics),
      stats: [
        PMStatProps(
          label: words.utilisation, value: format.percent(now.utilisation), numeric: true,
          icon: .time, delta: InsightsBoard.delta(now.utilisation, before.utilisation, goodWhenUp: true),
          description: words.utilisationHelp),
        PMStatProps(
          label: words.visits, value: String(now.visits), numeric: true, icon: .calendar,
          description: words.visitsHelp),
        PMStatProps(
          label: words.noShows, value: format.percent(now.noShowRate), numeric: true,
          icon: .warning,
          delta: InsightsBoard.delta(now.noShowRate, before.noShowRate, goodWhenUp: false),
          description: words.noShowsHelp(now.missed)),
        PMStatProps(
          label: words.cancelled, value: format.percent(now.cancelRate), numeric: true,
          icon: .denied,
          delta: InsightsBoard.delta(now.cancelRate, before.cancelRate, goodWhenUp: false),
          description: words.cancelledHelp(now.cancelled)),
      ],
      ranges: Self.ranges.map {
        PMSegmentedControlOption(value: String($0), label: words.rangeName($0))
      },
      range: String(days),
      clinic: clinicId,
      clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      hasHeat: !board.grid.isEmpty,
      heat: board.grid.map { cell in
        [
          "weekday": .text(format.weekday(cell.weekday)),
          "hour": .text(format.time(cell.hour * 60)),
          "used": .number(Double(cell.percent ?? 0) / 100),
        ]
      },
      weeks: board.weeks.map { line in
        ["week": .text(line.week), "rate": .number(line.rate / 100)]
      },
      visitsByPerson: board.people.map { line in
        [
          "name": .text(line.staff.name), "kept": .number(Double(line.visits - line.missed)),
          "missed": .number(Double(line.missed)),
        ]
      },
      hasPeople: !board.people.isEmpty,
      people: board.people.map { line in
        PractitionerLine(
          id: line.staff.id, name: line.staff.name, value: (line.utilisation * 100).rounded(),
          text: words.peopleText(format.percent(line.utilisation), line.visits, line.missed))
      },
      hasMissed: !board.missed.isEmpty,
      missed: board.missed.map { line in
        MissRow(
          id: line.patient.id, name: line.patient.name,
          missed: words.missedOf(line.missed, line.visits), phone: Format.phone(line.patient.phone))
      },
      columns: [
        PMDataTableColumn(
          key: "patient", header: words.missedPatient, value: { $0.name }, width: .fill),
        PMDataTableColumn(key: "missed", header: words.missedCount, value: { $0.missed }),
        PMDataTableColumn(key: "phone", header: words.missedPhone, value: { $0.phone }, hideOrder: 1),
      ])
  }
}
