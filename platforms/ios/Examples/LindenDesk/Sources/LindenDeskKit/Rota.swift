// The rota: a month of shifts and leave, a week to a section of an Accordion
// (`apps/scheduler/src/screens/RotaPage.tsx`). Written by hand, because a week's section lists
// each day with its own shifts, a list in a list a spec cannot repeat. The web draws a week as a
// table of people by day; a phone lists each day under its name, with a line for each shift.
//
// The manager edits a draft beside the published rota, in the shift sheet, and publishes the
// month as one step, or throws the draft away. Everyone else reads what is published: the desk
// every clinic's, a practitioner their own shifts at every clinic.

import PolymorphUI
import SwiftUI

/// One shift or day of leave as a day of the rota lists it.
struct RotaLine: Hashable, Identifiable, Sendable {
  var shift: Shift
  var person: Staff
  /// The clinic the shift is at, when it is not the clinic shown.
  var elsewhere: String?

  var id: String { shift.id }
}

/// What the rota shows of a month: its weeks, the days each week lists, and each day's lines.
struct RotaRows {
  let month: String
  /// The clinic shown; `nil` for a practitioner's own rota, which is every clinic's.
  let clinicId: String?
  /// The people listed: the clinic's, or the practitioner alone.
  let people: [Staff]
  let weeks: [[String]]
  /// The shifts the reader may read in the month.
  let shifts: [Shift]
  private let clinic: Clinic?

  /// `own` is the practitioner reading their own rota; `personId` narrows the clinic's to one person.
  init(
    shifts: [Shift], staff: [Staff], clinics: [Clinic], month: String, clinicId: String?,
    own: Staff?, personId: String?, firstDay: Int
  ) {
    self.month = month
    self.shifts = shifts.filter { Days.month(of: $0.day) == month }
    weeks = Days.monthWeeks(month, first: firstDay)
    if let own {
      self.clinicId = nil
      clinic = nil
      people = [own]
    } else {
      self.clinicId = clinicId
      clinic = clinics.first { $0.id == clinicId }
      let inMonth = self.shifts
      let here = staff.filter { person in
        clinicId.map { person.clinicIds.contains($0) } == true
          || inMonth.contains { $0.staffId == person.id && $0.clinicId == clinicId }
      }
      people = here.filter { personId == nil || $0.id == personId }
    }
  }

  /// The people a clinic's rota can be narrowed to.
  static func people(_ staff: [Staff], _ shifts: [Shift], month: String, clinicId: String) -> [Staff] {
    staff.filter { person in
      person.clinicIds.contains(clinicId)
        || shifts.contains {
          $0.staffId == person.id && $0.clinicId == clinicId && Days.month(of: $0.day) == month
        }
    }
  }

  /// Whether the clinic shown opens on a day. A practitioner's own rota has no clinic, and every day is open to it.
  func opens(_ day: String) -> Bool {
    guard clinicId != nil else { return true }
    return clinic.map { Schedule.hours($0, on: day) != nil } ?? false
  }

  /// A day's lines: each listed person's shifts and leave, in the order the people are listed.
  func lines(on day: String) -> [RotaLine] {
    people.flatMap { person in
      shifts.filter { $0.staffId == person.id && $0.day == day }
        .sorted { $0.start < $1.start }
        .map { shift in
          RotaLine(
            shift: shift, person: person,
            elsewhere: shift.kind == .shift && shift.clinicId != clinicId ? shift.clinicId : nil)
        }
    }
  }

  /// The days of a week a section lists: the month's days the clinic opens on, and any other
  /// day a listed person has a shift. A practitioner's own rota lists the days they work.
  func days(of week: [String]) -> [String] {
    week.filter { day in
      Days.month(of: day) == month
        && ((clinicId != nil && opens(day)) || !lines(on: day).isEmpty)
    }
  }

  /// The week that holds a day, as the Accordion's value; the first week when the day is in no week.
  func week(holding day: String) -> String {
    String(max(0, weeks.firstIndex { $0.contains(day) } ?? 0))
  }

  /// Hours planned in the month for a person, and their contracted hours for its length.
  func hours(of person: Staff) -> (planned: Double, contract: Int) {
    let days = Days.monthDays(month)
    let contract = Int((Double(person.hours * days.count) / 7).rounded())
    return (RotaRules.hours(shifts, staffId: person.id, days: Set(days)), contract)
  }
}

struct RotaScreen: View {
  @Environment(Desk.self) private var desk
  /// The month shown; `nil` is this month.
  @State private var chosenMonth: String?
  /// The clinic shown; `nil` is the desk's.
  @State private var chosenClinic: String?
  @State private var personId: String?
  @State private var discarding = false

  var body: some View {
    let month = chosenMonth ?? Days.month(of: desk.today)
    let clinicId = chosenClinic ?? desk.clinicId
    let manage = desk.can.manage
    let own = desk.me.flatMap { $0.role == .practitioner ? $0 : nil }
    let shifts = desk.readableShifts
    let rows = RotaRows(
      shifts: shifts, staff: desk.staff, clinics: desk.clinics, month: month, clinicId: clinicId,
      own: own, personId: personId, firstDay: desk.format.firstDay)
    let status = RotaRules.status(shifts, month: month, clinicId: clinicId)
    let monthName = desk.format.month(month)
    let empty = own == nil ? status.state == .empty : rows.shifts.allSatisfy { $0.staffId != own?.id }
    let natural: PMLoadStatus = !desk.isLoaded("rota") ? .loading : empty ? .empty : .ready

    PMListPage(
      loadStatus: desk.shown(natural),
      onRetry: { desk.retry() },
      title: Words.rota.title,
      emptyState: emptyState(month: month, clinicId: clinicId, own: own != nil),
      description: own == nil
        ? Words.rota.description(monthName, desk.clinic(clinicId)?.name ?? Words.common.clinic)
        : Words.rota.ownDescription(monthName),
      actions: {
        if manage { managerActions(month: month, changes: status.changes) }
      },
      summary: {
        if own == nil {
          PMInline(gap: .s3, align: .center, wrap: true) {
            PMBadge(Words.rota.state(status.state), tone: Self.tone(status.state))
            PMText(Words.rota.stateHelp(status.state, status.changes), size: .sm, tone: .secondary)
          }
        }
      },
      filters: {
        monthControls(month)
        if own == nil {
          PMSelect(
            options: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
            value: clinicId,
            onChange: { id in
              guard let id else { return }
              chosenClinic = id
              if let personId, desk.person(personId)?.clinicIds.contains(id) != true {
                self.personId = nil
              }
            },
            ariaLabel: Words.rota.clinic)
          PMSelect(
            options: RotaRows.people(desk.staff, shifts, month: month, clinicId: clinicId).map {
              .option(PMSelectOption(value: $0.id, label: $0.name))
            },
            emptyOption: Words.rota.everyone, value: personId, onChange: { personId = $0 },
            ariaLabel: Words.rota.person)
        }
      },
      body: .bare
    ) {
      PMStack(gap: .s6) {
        if let person = own ?? desk.person(personId) {
          hours(rows, person: person, own: own != nil)
        }
        PMAccordion(
          items: rows.weeks.enumerated().map { index, week in
            let inMonth = week.filter { Days.month(of: $0) == month }
            return PMAccordionItem(
              value: String(index),
              label: Words.rota.week(
                desk.format.day(inMonth.first ?? week[0], today: desk.today),
                desk.format.day(inMonth.last ?? week[6], today: desk.today)),
              content: AnyView(self.week(week, rows: rows, manage: manage)))
          },
          defaultValue: [rows.week(holding: desk.today)])
        .id(month)
      }
    }
    .task { await desk.load("rota") }
    .onChange(of: desk.rotaMonth, initial: true) {
      if let month = desk.rotaMonth {
        chosenMonth = month
        desk.rotaMonth = nil
      }
    }
  }

  // MARK: The page's controls

  private func monthControls(_ month: String) -> some View {
    PMInline(gap: .s2, align: .center) {
      PMButton(
        label: Words.rota.previous, appearance: .outlineNeutral, icon: .previous, iconOnly: true,
        onClick: { chosenMonth = Days.addMonths(month, -1) })
      PMMonthInput(
        value: month, onChange: { value in if let value { chosenMonth = value } },
        locale: desk.prefs.region.rawValue, ariaLabel: Words.rota.month)
      PMButton(
        label: Words.rota.next, appearance: .outlineNeutral, icon: .next, iconOnly: true,
        onClick: { chosenMonth = Days.addMonths(month, 1) })
      if month != Days.month(of: desk.today) {
        PMButton(
          label: Words.rota.thisMonth, appearance: .ghostNeutral, onClick: { chosenMonth = nil })
      }
    }
  }

  @ViewBuilder
  private func managerActions(month: String, changes: Int) -> some View {
    let monthName = desk.format.month(month)
    if changes > 0 {
      PMMenu(
        trigger: {
          PMButton(
            label: Words.rota.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: Words.rota.discard, icon: .delete, tone: .danger,
              onSelect: { discarding = true }))
        ],
        align: .end)
    }
    PMConfirmDialog(
      title: Words.rota.publishTitle(monthName), confirmLabel: Words.rota.publishConfirm,
      onConfirm: { desk.publish(month: month) }, description: Words.rota.publishBody(changes),
      tone: .accent, cancelLabel: Words.rota.publishCancel,
      trigger: { PMButton(label: Words.rota.publish, icon: .confirm, disabled: changes == 0) })
    PMConfirmDialog(
      title: Words.rota.discardTitle(monthName), confirmLabel: Words.rota.discardConfirm,
      onConfirm: { desk.discard(month: month) }, description: Words.rota.discardBody(changes),
      tone: .danger, cancelLabel: Words.rota.discardCancel, open: discarding,
      onOpenChange: { discarding = $0 })
  }

  private func emptyState(month: String, clinicId: String, own: Bool) -> PMEmptyStateProps {
    let monthName = desk.format.month(month)
    if own {
      return PMEmptyStateProps(
        title: Words.rota.ownEmptyTitle(monthName), icon: .calendar,
        description: Words.rota.ownEmptyBody)
    }
    let previous = Days.addMonths(month, -1)
    return PMEmptyStateProps(
      title: Words.rota.emptyTitle(monthName), icon: .calendar,
      description: desk.can.manage ? Words.rota.emptyBody : Words.rota.emptyBodyStaff,
      action: desk.can.manage
        ? AnyView(
          PMButton(
            label: Words.rota.copy(desk.format.month(previous)), appearance: .softAccent,
            onClick: { desk.copyMonth(into: month, clinicId: clinicId) }))
        : nil)
  }

  // MARK: The hours

  private func hours(_ rows: RotaRows, person: Staff, own: Bool) -> some View {
    let figures = rows.hours(of: person)
    let contract = Double(figures.contract)
    return PMCard(title: Words.rota.hoursTitle(desk.format.month(rows.month)), headingLevel: .headingLevel2) {
      PMStack(gap: .s4) {
        PMText(own ? Words.rota.ownHoursHelp : Words.rota.hoursHelp, size: .sm, tone: .secondary)
        PMMeter(
          label: Words.rota.hoursLabel(person.name), value: figures.planned,
          max: (contract * 1.25).rounded(), warning: (contract * 1.05).rounded(),
          danger: (contract * 1.15).rounded(),
          valueText: Words.rota.hoursText(person.name, figures.planned, figures.contract),
          messages: PMMeterMessages(warning: Words.rota.hoursOver, danger: Words.rota.hoursFar))
      }
    }
  }

  // MARK: A week

  @ViewBuilder
  private func week(_ week: [String], rows: RotaRows, manage: Bool) -> some View {
    let days = rows.days(of: week)
    if days.isEmpty {
      PMText(Words.rota.noShifts, size: .sm, tone: .secondary)
    } else {
      PMStack(gap: .s5) {
        ForEach(days, id: \.self) { day in
          self.day(day, rows: rows, manage: manage)
        }
      }
    }
  }

  private func day(_ day: String, rows: RotaRows, manage: Bool) -> some View {
    let name = desk.format.day(day, today: desk.today)
    let lines = rows.lines(on: day)
    let opens = rows.opens(day)
    return PMStack(gap: .s2) {
      PMInline(gap: .s3, align: .center, justify: .between) {
        PMHeading(name, level: .level4)
        if manage && opens {
          PMButton(
            label: Words.rota.add(name), appearance: .ghostNeutral, size: .sm, icon: .add,
            iconOnly: true,
            onClick: { desk.router.present(.shift(id: nil, day: day, staffId: personId, clinicId: rows.clinicId)) })
        }
      }
      if lines.isEmpty {
        PMText(
          !opens ? Words.rota.closed : personId == nil ? Words.rota.nobody : Words.rota.off,
          size: .sm, tone: .secondary)
      } else {
        PMList(label: Words.rota.dayShifts(name)) {
          ForEach(lines) { line in
            self.line(line, own: rows.clinicId == nil, manage: manage)
          }
        }
      }
    }
  }

  private func line(_ line: RotaLine, own: Bool, manage: Bool) -> some View {
    let shift = line.shift
    let what =
      shift.kind == .leave ? Words.rota.leave : desk.format.span(shift.start, shift.end - shift.start)
    let place = line.elsewhere.map { Words.rota.at(desk.clinic($0)?.name ?? Words.common.clinic) }
    return PMList.Item(
      title: own ? what : line.person.name,
      description: own ? nil : what,
      meta: place,
      onSelect: opener(shift, manage: manage),
      trailing: {
        PMInline(gap: .s1, align: .center) {
          if shift.kind == .leave { PMBadge(Words.rota.leave, tone: .warning) }
          if manage && shift.removed == true {
            PMBadge(Words.rota.going, variant: .outline, tone: .danger)
          } else if manage && shift.state == .draft {
            PMBadge(Words.rota.draft, variant: .outline, tone: .warning)
          }
        }
      }
    )
  }

  /// What pressing a line does: the manager opens a shift that is not going; anyone else only
  /// reads it.
  private func opener(_ shift: Shift, manage: Bool) -> (@MainActor () -> Void)? {
    guard manage, shift.removed != true else { return nil }
    let router = desk.router
    return { router.present(.shift(id: shift.id, day: shift.day, staffId: shift.staffId, clinicId: shift.clinicId)) }
  }

  static func tone(_ state: MonthState) -> PMBadgeTone {
    switch state {
    case .empty: .neutral
    case .draft, .changed: .warning
    case .published: .success
    }
  }
}
