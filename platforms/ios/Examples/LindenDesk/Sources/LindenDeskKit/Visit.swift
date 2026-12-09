// A visit, pushed from any list: who, when and where, its history, and what
// can be done with it now, which depends on its status and on the role signed
// in. Written by hand: its header holds actions that change with the visit's
// status, and its body mixes a record, a note that is edited in place and a
// timeline. The web shows a visit in a drawer; a phone pushes it.

import PolymorphUI
import SwiftUI

/// What a person may do with a visit, from its status and their role.
struct VisitRights: Equatable {
  /// Changes its status and its note: the desk, or the practitioner it is with.
  var acts: Bool
  /// Moves, cancels and puts it back: the desk.
  var desk: Bool
  /// Whether its day has come, so someone can arrive for it or miss it.
  var dayCome: Bool

  init(_ visit: Appointment, me: Staff?, can: Rights, today: String) {
    desk = can.desk
    acts = can.desk || visit.staffId == me?.id
    dayCome = visit.day <= today
  }
}

struct VisitScreen: View {
  @Environment(Desk.self) private var desk
  let id: String
  @State private var note: String?

  var body: some View {
    Group {
      if let visit = desk.visit(id) {
        page(visit)
      } else {
        PMDetailPage(loadStatus: .ready, title: Words.visit.missingTitle) {
          PMEmptyState(
            title: Words.visit.missingTitle, icon: .calendar, description: Words.visit.missing,
            action: {
              PMButton(
                label: Words.visit.missingAction, appearance: .softAccent,
                onClick: { desk.router.show(.today) })
            })
        }
      }
    }
    .task { await desk.load("visit") }
  }

  private func page(_ visit: Appointment) -> some View {
    let words = Words.visit.self
    let rights = VisitRights(visit, me: desk.me, can: desk.can, today: desk.today)
    let late = Schedule.lateBy(visit, now: desk.now)
    let patient = desk.patient(visit.patientId)
    let restorable = desk.canRestore(visit)
    return PMDetailPage(
      loadStatus: desk.shown(desk.isLoaded("visit") ? .ready : .loading),
      onRetry: { desk.retry() },
      title: desk.patientName(visit.patientId),
      meta: {
        PMStack(gap: .s3) {
          PMText(
            words.description(
              desk.serviceName(visit.serviceId), desk.format.day(visit.day, today: desk.today),
              desk.format.span(visit.start, visit.minutes)),
            size: .sm, tone: .secondary)
          PMInline(gap: .s2) { CalendarStatus(visit: visit, now: desk.now) }
        }
      },
      actions: {
        // A visit that has not loaded offers nothing to do to it.
        if desk.forced == nil && desk.isLoaded("visit") {
          actions(visit, rights: rights, restorable: restorable)
        }
      }
    ) {
      PMStack(gap: .s6) {
        if late >= 5, let patient {
          PMAlert(words.lateAlert(late, Format.phone(patient.phone)), tone: .warning)
        }
        if visit.status == .cancelled && !restorable && rights.desk {
          PMAlert(words.restoreRefused, tone: .info)
        }
        PMInline(gap: .s3, align: .center, wrap: false) {
          PMAvatar(name: desk.personName(visit.staffId).replacingOccurrences(of: "Dr ", with: ""))
          PMStack(gap: .s1) {
            PMText(desk.personName(visit.staffId))
            PMText(
              words.whereDetail(
                desk.clinic(visit.clinicId)?.name ?? Words.common.clinic,
                desk.roomName(visit.clinicId, visit.roomId)),
              size: .sm, tone: .secondary)
          }
        }
        PMDescriptionList(items: terms(visit, patient: patient))
        if rights.acts {
          PMFormField(label: words.note) {
            PMStack(gap: .s3, align: .start) {
              PMTextarea(
                rows: 2, value: note ?? visit.note, onChange: { note = $0 },
                placeholder: words.notePlaceholder, autosize: true)
              if let note, note.trimmingCharacters(in: .whitespacesAndNewlines) != visit.note {
                PMButton(
                  label: words.noteSave, appearance: .outlineNeutral, size: .sm,
                  onClick: {
                    desk.setNote(visit.id, note.trimmingCharacters(in: .whitespacesAndNewlines))
                    self.note = nil
                  })
              }
            }
          }
        } else if !visit.note.isEmpty {
          PMDescriptionList(items: [PMDescriptionListItem(term: words.note, detail: text(visit.note))])
        }
        PMCard(title: words.history, headingLevel: .headingLevel2) {
          PMTimeline(
            events: visit.history.reversed().map { entry in
              PMTimelineEvent(
                title: words.event(entry.kind), time: desk.format.moment(entry.at),
                detail: entry.detail ?? words.eventBy(desk.personName(entry.actorId)))
            },
            label: words.historyLabel)
        }
        if let patient {
          PMButton(
            label: words.record, appearance: .ghostAccent, icon: .user,
            onClick: { desk.router.open(.patient(patient.id)) },
            ariaLabel: "\(words.record): \(patient.name)")
        }
      }
    }
  }

  /// The header's actions: what the visit's status allows the person to do next.
  @ViewBuilder
  private func actions(_ visit: Appointment, rights: VisitRights, restorable: Bool) -> some View {
    let words = Words.visit.self
    if rights.acts {
      switch visit.status {
      case .booked:
        if rights.dayCome {
          PMButton(label: words.checkIn, icon: .confirm, onClick: { desk.setStatus(visit.id, .arrived) })
        }
        if rights.desk {
          PMButton(
            label: words.move, appearance: .outlineNeutral, icon: .calendar,
            onClick: { desk.router.present(.move(visit.id)) })
        }
        if rights.dayCome || rights.desk {
          PMMenu(
            trigger: {
              PMButton(label: words.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
            },
            items: menu(visit, rights: rights), align: .end)
        }
      case .arrived:
        PMButton(label: words.complete, icon: .confirm, onClick: { desk.setStatus(visit.id, .completed) })
        PMButton(
          label: words.undoCheckIn, appearance: .outlineNeutral,
          onClick: { desk.setStatus(visit.id, .booked) })
      case .completed:
        PMButton(
          label: words.reopen, appearance: .outlineNeutral, onClick: { desk.setStatus(visit.id, .arrived) })
      case .noShow:
        PMButton(
          label: words.undoNoShow, appearance: .outlineNeutral,
          onClick: { desk.setStatus(visit.id, .arrived) })
      case .cancelled:
        if rights.desk {
          PMButton(
            label: words.restore, icon: .undo, disabled: !restorable,
            onClick: { desk.restore(visit.id) })
          PMButton(
            label: words.bookAgain, appearance: .outlineNeutral, onClick: { desk.rebook(visit) })
        }
      }
    }
  }

  private func menu(_ visit: Appointment, rights: VisitRights) -> [PMMenuEntry] {
    var items: [PMMenuEntry] = []
    if rights.dayCome {
      items.append(
        .item(
          PMMenuItemEntry(
            label: Words.visit.noShow, icon: .denied, onSelect: { desk.setStatus(visit.id, .noShow) })))
    }
    if rights.desk {
      if !items.isEmpty { items.append(.separator) }
      items.append(
        .item(
          PMMenuItemEntry(
            label: Words.visit.cancel, icon: .delete, tone: .danger,
            onSelect: { desk.router.present(.cancel(visit.id)) })))
    }
    return items
  }

  private func terms(_ visit: Appointment, patient: Patient?) -> [PMDescriptionListItem] {
    let words = Words.visit.self
    let format = desk.format
    var items = [
      PMDescriptionListItem(
        term: words.when,
        detail: text(
          words.whenDetail(
            format.longDay(visit.day), format.span(visit.start, visit.minutes),
            Format.duration(visit.minutes)))),
      PMDescriptionListItem(
        term: words.service,
        detail: text(
          desk.service(visit.serviceId).map { words.serviceDetail($0.name, format.money($0.price)) }
            ?? Words.common.unknownService)),
    ]
    if let patient {
      items.append(
        PMDescriptionListItem(
          term: words.patient,
          detail: text(
            words.patientDetail(
              Words.common.years(Days.age(born: patient.dob, on: desk.today)),
              Format.phone(patient.phone)))))
    }
    items.append(
      PMDescriptionListItem(
        term: words.reminder, detail: text(visit.reminder ? words.reminderOn : words.reminderOff)))
    if visit.status == .cancelled, let reason = visit.cancelReason {
      let said = Words.cancelReason(reason)
      let note = visit.cancelNote ?? ""
      items.append(
        PMDescriptionListItem(
          term: words.cancelled, detail: text(note.isEmpty ? said : "\(said). \(note)")))
    }
    return items
  }

  private func text(_ value: String) -> PMContent { AnyView(Text(verbatim: value)) }
}

extension Desk {
  /// Whether a cancelled visit's time is still free, so it can be put back.
  func canRestore(_ visit: Appointment) -> Bool {
    guard visit.status == .cancelled else { return false }
    let ask = SlotAsk(
      clinicId: visit.clinicId, staffId: visit.staffId, day: visit.day, start: visit.start,
      minutes: visit.minutes, patientId: visit.patientId, ignoreId: visit.id)
    return Schedule.check(diary, ask, now: now) == nil
  }

  /// Books a new time for a cancelled visit's patient and service, from the time step.
  func rebook(_ visit: Appointment) {
    startBooking { draft in
      draft.patientId = visit.patientId
      draft.clinicId = visit.clinicId
      draft.serviceId = self.service(visit.serviceId)?.id
      draft.staffId = visit.staffId
      draft.step = BookingStep.time.rawValue
    }
  }

  /// The people on the waiting list a freed visit's time fits.
  func waiters(for freed: Appointment) -> [WaitlistEntry] {
    Schedule.waiters(diary, waitlist, for: freed)
  }

  /// Offers a freed time to someone waiting: books it for them and takes them off the list.
  @discardableResult
  func offer(_ freed: Appointment, to entry: WaitlistEntry) -> Bool {
    let minutes = service(entry.serviceId)?.minutes ?? freed.minutes
    guard
      let visit = newVisit(
        patientId: entry.patientId, serviceId: entry.serviceId, clinicId: freed.clinicId,
        staffId: freed.staffId, day: freed.day, start: freed.start, minutes: minutes,
        note: entry.note)
    else { return false }
    book(
      visit, answering: entry.id,
      label: Words.offer.said(patientName(entry.patientId), format.time(freed.start)))
    return true
  }
}

/// The reasons a visit is cancelled for, checked before it is.
struct CancelForm: Equatable {
  var reason: CancelReason?
  var note = ""

  var reasonError: String? { reason == nil ? Words.cancelVisit.reasonRequired : nil }
  var noteError: String? {
    reason == .other && note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
      ? Words.cancelVisit.noteRequired : nil
  }
  var isValid: Bool { reasonError == nil && noteError == nil }
}

/// Asks why a visit is being cancelled and cancels it, then offers the freed
/// time to the people on the waiting list it fits.
struct CancelSheet: View {
  @Environment(Desk.self) private var desk
  let visitId: String
  @State private var form = CancelForm()
  @State private var tried = false
  /// The visit once it is cancelled: the sheet then offers its time.
  @State private var freed: Appointment?

  var body: some View {
    if let freed {
      offer(freed)
    } else {
      cancel
    }
  }

  private var cancel: some View {
    let words = Words.cancelVisit.self
    let visit = desk.visit(visitId)
    return PMFormPage(
      loadStatus: visit == nil ? .failed(message: Words.visit.missing) : .ready,
      title: words.title,
      actions: {
        PMButton(label: words.keep, appearance: .ghostNeutral, onClick: { desk.router.dismiss() })
        PMButton(label: words.confirm, appearance: .solidDanger, onClick: confirm)
      },
      description: visit.map {
        words.description(
          desk.patientName($0.patientId), desk.format.day($0.day, today: desk.today),
          desk.format.time($0.start))
      }
    ) {
      PMFormField(label: words.reason, error: tried ? form.reasonError : nil, required: true) {
        PMRadioGroup(
          options: CancelReason.allCases.map {
            PMRadioOption(value: $0.rawValue, label: Words.cancelReason($0))
          },
          value: form.reason?.rawValue ?? "",
          onChange: { form.reason = CancelReason(rawValue: $0) },
          invalid: tried && form.reasonError != nil)
      }
      PMFormField(
        label: words.note, description: words.noteHelp, error: tried ? form.noteError : nil,
        required: form.reason == .other
      ) {
        PMTextarea(
          rows: 2, invalid: tried && form.noteError != nil, value: form.note,
          onChange: { form.note = $0 })
      }
    }
  }

  private func confirm() {
    guard let visit = desk.visit(visitId), let reason = form.reason, form.isValid else {
      tried = true
      return
    }
    desk.cancel(visit.id, reason: reason, note: form.note.trimmingCharacters(in: .whitespacesAndNewlines))
    if desk.can.desk && !desk.waiters(for: visit).isEmpty {
      freed = visit
    } else {
      desk.router.dismiss()
    }
  }

  private func offer(_ freed: Appointment) -> some View {
    let words = Words.offer.self
    let waiters = desk.waiters(for: freed)
    return PMFormPage(
      loadStatus: .ready,
      title: words.title,
      actions: {
        PMButton(label: words.skip, appearance: .outlineNeutral, onClick: { desk.router.dismiss() })
      },
      description: words.description(
        desk.format.day(freed.day, today: desk.today), desk.format.span(freed.start, freed.minutes),
        desk.personName(freed.staffId))
    ) {
      if waiters.isEmpty {
        PMText(Words.today.waitlistEmpty, tone: .secondary)
      } else {
        PMList(label: words.list) {
          ForEach(waiters) { entry in
            let name = desk.patientName(entry.patientId)
            PMList.Item(
              title: name,
              description: words.detail(desk.serviceName(entry.serviceId), desk.waited(entry)),
              trailing: {
                PMButton(
                  label: words.give, appearance: .softAccent, size: .sm,
                  onClick: {
                    if desk.offer(freed, to: entry) { desk.router.dismiss() }
                  },
                  ariaLabel: words.giveLabel(name))
              })
          }
        }
      }
    }
  }
}

/// The new place a visit is moved to, checked by the same rules as a new booking.
struct MoveForm: Equatable {
  var day: String?
  var start: Int?
  var staffId: String

  init(_ visit: Appointment, today: String) {
    day = visit.day < today ? today : visit.day
    start = visit.start
    staffId = visit.staffId
  }

  func same(as visit: Appointment) -> Bool {
    day == visit.day && start == visit.start && staffId == visit.staffId
  }
}

extension Desk {
  /// Why a move is refused: at the day field, at the time field, or neither.
  func moveErrors(_ form: MoveForm, for visit: Appointment) -> (day: String?, time: String?) {
    guard let day = form.day else { return (Words.move.dayRequired, nil) }
    guard let start = form.start else { return (nil, Words.move.timeRequired) }
    if form.same(as: visit) { return (nil, Words.move.same) }
    let ask = SlotAsk(
      clinicId: visit.clinicId, staffId: form.staffId, day: day, start: start,
      minutes: visit.minutes, patientId: visit.patientId, ignoreId: visit.id)
    guard let problem = Schedule.check(diary, ask, now: now) else { return (nil, nil) }
    let said = refusal(problem, clinicId: visit.clinicId, staffId: form.staffId, day: day)
    switch problem {
    case .closed, .leave, .elsewhere, .offRota: return (said, nil)
    default: return (nil, said)
    }
  }

  /// The next free times for a visit, from the day chosen, leaving out where it already is.
  func moveSuggestions(_ form: MoveForm, for visit: Appointment) -> [Slot] {
    guard var service = service(visit.serviceId) else { return [] }
    service.minutes = visit.minutes
    return Schedule.freeSlots(
      diary, clinicId: visit.clinicId, service: service, staffId: form.staffId,
      from: form.day ?? today, patientId: visit.patientId, limit: 4, ignoreId: visit.id, now: now
    ).filter { !($0.day == visit.day && $0.start == visit.start) }
  }
}

/// Moves a visit to another day, time or practitioner.
struct MoveSheet: View {
  @Environment(Desk.self) private var desk
  let visitId: String
  @State private var edited: MoveForm?
  @State private var tried = false

  var body: some View {
    if let visit = desk.visit(visitId) {
      sheet(visit)
    } else {
      PMFormPage(
        loadStatus: .failed(message: Words.visit.missing), title: Words.move.title,
        actions: { PMButton(label: Words.common.close, onClick: { desk.router.dismiss() }) }
      ) { EmptyView() }
    }
  }

  private func sheet(_ visit: Appointment) -> some View {
    let words = Words.move.self
    let format = desk.format
    let form = edited ?? MoveForm(visit, today: desk.today)
    let errors = desk.moveErrors(form, for: visit)
    let clinic = desk.clinic(visit.clinicId)
    let hours = clinic.flatMap { clinic in form.day.flatMap { Schedule.hours(clinic, on: $0) } }
    let people = desk.service(visit.serviceId).map { Schedule.offering(desk.diary, $0, at: visit.clinicId) } ?? []
    let suggestions = desk.moveSuggestions(form, for: visit)
    return PMFormPage(
      loadStatus: .ready,
      title: words.title,
      actions: {
        PMButton(label: words.keep, appearance: .ghostNeutral, onClick: { desk.router.dismiss() })
        PMButton(
          label: words.confirm,
          onClick: {
            guard errors.day == nil, errors.time == nil, let day = form.day, let start = form.start
            else {
              tried = true
              return
            }
            desk.move(visit.id, day: day, start: start, staffId: form.staffId)
            desk.router.dismiss()
          })
      },
      description: words.description(
        desk.patientName(visit.patientId), desk.serviceName(visit.serviceId),
        Format.duration(visit.minutes))
    ) {
      PMFormField(label: words.day, error: tried ? errors.day : nil, required: true) {
        PMDatePicker(
          value: form.day.map(CalendarDays.date),
          onChange: { value in update { $0.day = value.map(CalendarDays.day) } },
          minValue: CalendarDays.date(desk.today),
          isDateUnavailable: { date in
            clinic.map { Schedule.hours($0, on: CalendarDays.day(date)) == nil } ?? false
          },
          locale: format.region.rawValue,
          firstDayOfWeek: PMFirstDayOfWeek(rawValue: format.firstDay),
          invalid: tried && errors.day != nil)
      }
      PMFormField(
        label: words.time,
        description: clinic.flatMap { clinic in
          form.day.map { _ in
            hours.map { words.timeHelp(clinic.name, format.span($0.open, $0.close - $0.open)) }
              ?? words.timeClosed(clinic.name)
          }
        },
        error: tried ? errors.time : nil, required: true
      ) {
        PMTimeInput(
          value: form.start.map(CalendarDays.time),
          onChange: { value in update { $0.start = value.map(CalendarDays.minute) } },
          hourCycle: PMTimeInputHourCycle(rawValue: format.hourCycle), locale: format.region.rawValue,
          invalid: tried && errors.time != nil)
      }
      if people.count > 1 {
        PMFormField(label: words.staff) {
          PMSelect(
            options: people.map { .option(PMSelectOption(value: $0.id, label: $0.name, description: $0.title)) },
            value: form.staffId,
            onChange: { value in if let value { update { $0.staffId = value } } })
        }
      }
      PMStack(gap: .s2) {
        PMText(suggestions.isEmpty ? words.freeNone : words.free, size: .sm, tone: .secondary)
        if !suggestions.isEmpty {
          PMList(label: words.freeList) {
            ForEach(suggestions, id: \.key) { slot in
              PMList.Item(
                title: words.freePick(
                  format.day(slot.day, today: desk.today), format.time(slot.start),
                  desk.personName(slot.staffId)),
                onSelect: {
                  update {
                    $0.day = slot.day
                    $0.start = slot.start
                    $0.staffId = slot.staffId
                  }
                },
                current: slot.day == form.day && slot.start == form.start
                  && slot.staffId == form.staffId)
            }
          }
        }
      }
    }
  }

  private func update(_ change: (inout MoveForm) -> Void) {
    guard let visit = desk.visit(visitId) else { return }
    var form = edited ?? MoveForm(visit, today: desk.today)
    change(&form)
    edited = form
  }
}
