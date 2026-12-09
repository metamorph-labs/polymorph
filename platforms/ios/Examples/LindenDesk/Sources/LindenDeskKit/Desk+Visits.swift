// What the desk does to a visit: book it, check it in, mark it seen or missed,
// cancel it, move it, and say why a time is refused. Every change but a note
// can be undone from its notice.

import Foundation

extension Desk {
  /// A new visit for a found or typed time, in the room the rules give it.
  /// `nil` when the time is refused or no room is free.
  func newVisit(
    patientId: String, serviceId: String, clinicId: String, staffId: String, day: String,
    start: Int, minutes: Int, note: String = "", reminder: Bool = true
  ) -> Appointment? {
    let ask = SlotAsk(
      clinicId: clinicId, staffId: staffId, day: day, start: start, minutes: minutes,
      patientId: patientId)
    guard Schedule.check(diary, ask, now: now) == nil, let room = Schedule.room(diary, ask) else {
      return nil
    }
    return Appointment(
      id: freshId("a"), patientId: patientId, staffId: staffId, clinicId: clinicId, roomId: room,
      serviceId: serviceId, day: day, start: start, minutes: minutes, status: .booked,
      cancelReason: nil, cancelNote: nil, note: note, reminder: reminder,
      history: [event(.booked)])
  }

  /// Books a visit, and takes the waiting-list entry it answers off the list.
  func book(_ visit: Appointment, answering waitlistId: String? = nil, label: String) {
    run(label) {
      add(visit: visit)
      if let waitlistId { remove(entry: waitlistId) }
    }
  }

  /// Checks a visit in, marks it seen or missed, or puts it back to booked.
  func setStatus(_ id: String, _ status: VisitStatus) {
    guard let visit = visit(id), status != .cancelled else { return }
    let kind: VisitEvent.Kind =
      switch status {
      case .arrived: .arrived
      case .completed: .completed
      case .noShow: .noShow
      case .booked, .cancelled: .restored
      }
    run(Words.visit.said(status, patientName(visit.patientId))) {
      edit(visit: id) {
        $0.status = status
        $0.history.append(event(kind))
      }
    }
  }

  func cancel(_ id: String, reason: CancelReason, note: String) {
    guard let visit = visit(id) else { return }
    run(Words.cancelVisit.said(patientName(visit.patientId))) {
      edit(visit: id) {
        $0.status = .cancelled
        $0.cancelReason = reason
        $0.cancelNote = note
        $0.history.append(event(.cancelled, detail: Words.cancelReason(reason)))
      }
    }
  }

  /// Puts a cancelled visit back, when its time is still free. Returns whether it could.
  @discardableResult
  func restore(_ id: String) -> Bool {
    guard let visit = visit(id) else { return false }
    let ask = SlotAsk(
      clinicId: visit.clinicId, staffId: visit.staffId, day: visit.day, start: visit.start,
      minutes: visit.minutes, patientId: visit.patientId, ignoreId: visit.id)
    guard Schedule.check(diary, ask, now: now) == nil else { return false }
    run(Words.visit.restored(patientName(visit.patientId))) {
      edit(visit: id) {
        $0.status = .booked
        $0.cancelReason = nil
        $0.cancelNote = nil
        $0.history.append(event(.restored))
      }
    }
    return true
  }

  /// Moves a visit to a new day, time and practitioner, in the room the rules give it.
  func move(_ id: String, day: String, start: Int, staffId: String) {
    guard let visit = visit(id) else { return }
    let ask = SlotAsk(
      clinicId: visit.clinicId, staffId: staffId, day: day, start: start, minutes: visit.minutes,
      patientId: visit.patientId, ignoreId: visit.id)
    let room = Schedule.room(diary, ask) ?? visit.roomId
    let from = Words.move.detail(format.day(visit.day, today: today), format.time(visit.start))
    run(Words.move.said(patientName(visit.patientId), format.day(day, today: today), format.time(start)))
    {
      edit(visit: id) {
        $0.day = day
        $0.start = start
        $0.staffId = staffId
        $0.roomId = room
        $0.status = .booked
        $0.history.append(event(.moved, detail: from))
      }
    }
  }

  /// Keeps a visit's note. A note is not a change that is undone.
  func setNote(_ id: String, _ note: String) {
    update { edit(visit: id) { $0.note = note } }
    announce(Words.visit.noteSaved)
  }

  /// Why a time is refused, in the words a form shows at the top and at the field.
  func refusal(_ problem: Problem, clinicId: String, staffId: String, day: String) -> String {
    let clinicName = clinic(clinicId)?.name ?? Words.common.clinic
    let who = personName(staffId)
    switch problem {
    case .past: return Words.refusal.past
    case .closed:
      return Words.refusal.closed(clinicName, format.weekday(Days.weekday(day), long: true))
    case .beforeOpen(let open): return Words.refusal.beforeOpen(clinicName, format.time(open))
    case .afterClose(let close): return Words.refusal.afterClose(clinicName, format.time(close))
    case .leave: return Words.refusal.leave(who)
    case .elsewhere(let other):
      return Words.refusal.elsewhere(who, clinic(other)?.name ?? Words.common.clinic)
    case .offRota: return Words.refusal.offRota(who)
    case .outsideShift(let start, let end): return Words.refusal.outsideShift(who, format.brief(start, end))
    case .clash(let with):
      return Words.refusal.clash(
        who, format.span(with.start, with.minutes), patientName(with.patientId))
    case .patientClash(let with):
      return Words.refusal.patientClash(
        patientName(with.patientId), format.span(with.start, with.minutes), serviceName(with.serviceId))
    case .noRoom: return Words.refusal.noRoom
    }
  }
}
