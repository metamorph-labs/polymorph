// What the manager does to the rota (`apps/scheduler/src/state/reduce.ts`: `saveShift`,
// `removeShift`, `publishMonth`, `discardMonth`, `copyMonth`). A change is a draft beside the
// published rota until the month is published, so staff and booking keep reading what was
// published. Every change can be undone from its notice.

import Foundation

/// The rota's changes as functions of the shifts, which the desk applies.
enum RotaChanges {
  /// A shift saved as a draft. A new one is added; a draft is replaced; a published one stays,
  /// marked as going, beside a draft that replaces it under its id with a `~`.
  static func save(_ shifts: [Shift], _ shift: Shift) -> [Shift] {
    var shift = shift
    shift.state = .draft
    shift.removed = nil
    guard let old = shifts.first(where: { $0.id == shift.id }) else { return shifts + [shift] }
    if old.state == .draft {
      return shifts.map { $0.id == old.id ? shift : $0 }
    }
    shift.id = "\(old.id)~"
    return shifts.map { entry in
      guard entry.id == old.id else { return entry }
      var going = entry
      going.removed = true
      return going
    } + [shift]
  }

  /// A shift taken away in the draft. A draft goes at once, which leaves a published shift it
  /// replaced going; a published one is marked as going.
  static func remove(_ shifts: [Shift], _ id: String) -> [Shift] {
    guard let old = shifts.first(where: { $0.id == id }) else { return shifts }
    if old.state == .draft { return shifts.filter { $0.id != id } }
    return shifts.map { entry in
      guard entry.id == id else { return entry }
      var going = entry
      going.removed = true
      return going
    }
  }

  /// A month's drafts published: each draft is published and each going shift is gone.
  static func publish(_ shifts: [Shift], month: String) -> [Shift] {
    shifts.compactMap { entry in
      guard Days.month(of: entry.day) == month else { return entry }
      if entry.removed == true { return nil }
      var kept = entry
      kept.state = .published
      return kept
    }
  }

  /// A month's drafts thrown away: each draft is gone and each going shift stays.
  static func discard(_ shifts: [Shift], month: String) -> [Shift] {
    shifts.compactMap { entry in
      guard Days.month(of: entry.day) == month else { return entry }
      if entry.state == .draft { return nil }
      var kept = entry
      kept.removed = nil
      return kept
    }
  }
}

extension Desk {
  /// Saves a shift or a day of leave as a draft.
  func saveShift(_ shift: Shift) {
    run(Words.rota.dialog.saved) { setShifts(RotaChanges.save(shifts, shift)) }
  }

  /// Takes a shift away in the draft.
  func removeShift(_ id: String) {
    run(Words.rota.dialog.removed) { setShifts(RotaChanges.remove(shifts, id)) }
  }

  /// Publishes every change to a month, at every clinic.
  func publish(month: String) {
    run(Words.rota.published(format.month(month))) {
      setShifts(RotaChanges.publish(shifts, month: month))
    }
  }

  /// Throws away every unpublished change to a month, at every clinic.
  func discard(month: String) {
    run(Words.rota.discarded(format.month(month))) {
      setShifts(RotaChanges.discard(shifts, month: month))
    }
  }

  /// Copies the month before's published pattern at a clinic into a month as drafts, and says
  /// so. Returns how many shifts it copied; none when the month before has nothing published.
  @discardableResult
  func copyMonth(into month: String, clinicId: String?) -> Int {
    let previous = Days.addMonths(month, -1)
    let taken = Set(shifts.map(\.id))
    let drafts = RotaRules.copy(shifts, from: previous, to: month, clinicId: clinicId)
      .filter { !taken.contains($0.id) }
    guard !drafts.isEmpty else {
      announce(Words.rota.nothingToCopy(format.month(previous)), tone: .warning)
      return 0
    }
    run(Words.rota.copied(drafts.count, format.month(previous))) { setShifts(shifts + drafts) }
    return drafts.count
  }

  /// The rota a person may read: the manager's drafts beside what is published, or what is
  /// published, as it stands until the drafts that change it are published.
  var readableShifts: [Shift] {
    guard !can.manage else { return shifts }
    return Schedule.published(shifts).map { entry in
      var published = entry
      published.removed = nil
      return published
    }
  }
}

/// The shift sheet as it is being filled in. A field the person has not filled is `nil`.
struct ShiftForm: Hashable, Sendable {
  var id: String
  var kind: ShiftKind
  var staffId: String?
  var clinicId: String?
  var day: String?
  var start: Int?
  var end: Int?

  init(_ shift: Shift) {
    id = shift.id
    kind = shift.kind
    staffId = shift.staffId
    clinicId = shift.clinicId
    day = shift.day
    start = shift.kind == .shift ? shift.start : nil
    end = shift.kind == .shift ? shift.end : nil
  }

  /// A new shift on a day: at the clinic shown where the person works there, else at their
  /// first clinic, for the hours the clinic opens that day.
  init(id: String, day: String, staffId: String?, clinicId: String, staff: [Staff], clinics: [Clinic]) {
    let person = staff.first { $0.id == staffId }
    let clinicId = person.map { $0.clinicIds.contains(clinicId) ? clinicId : $0.clinicIds.first ?? clinicId } ?? clinicId
    let hours = clinics.first { $0.id == clinicId }.flatMap { Schedule.hours($0, on: day) }
    self.id = id
    kind = .shift
    self.staffId = person?.id
    self.clinicId = clinicId
    self.day = day
    start = hours?.open ?? 540
    end = hours?.close ?? 1020
  }

  /// Chooses a person, and a clinic they work at when the one chosen is not.
  mutating func choose(person: Staff?) {
    staffId = person?.id
    if let person, let clinicId, !person.clinicIds.contains(clinicId) {
      self.clinicId = person.clinicIds.first
    }
  }

  /// The shift the form describes, as a draft, or `nil` while a field it needs is empty.
  var shift: Shift? {
    guard let staffId, let clinicId, let day else { return nil }
    if kind == .leave {
      return Shift(
        id: id, staffId: staffId, clinicId: clinicId, day: day, start: 0, end: 0, kind: .leave,
        state: .draft)
    }
    guard let start, let end else { return nil }
    return Shift(
      id: id, staffId: staffId, clinicId: clinicId, day: day, start: start, end: end, kind: .shift,
      state: .draft)
  }
}

/// Why the shift sheet cannot save yet, field by field, in the words the sheet shows.
struct ShiftErrors: Hashable, Sendable {
  var person: String?
  var day: String?
  var time: String?

  var isEmpty: Bool { person == nil && day == nil && time == nil }
}

extension Desk {
  /// Why a shift cannot go on the rota as the form has it, field by field.
  func shiftErrors(_ form: ShiftForm) -> ShiftErrors {
    let words = Words.rota.dialog.self
    var errors = ShiftErrors()
    if form.staffId == nil { errors.person = words.personRequired }
    if form.day == nil { errors.day = words.dayRequired }
    if form.kind == .shift && (form.start == nil || form.end == nil) {
      errors.time = words.timeRequired
    }
    guard let shift = form.shift, let problem = RotaRules.problem(diary, shift) else {
      return errors
    }
    let clinicName = clinic(shift.clinicId)?.name ?? Words.common.clinic
    switch problem {
    case .order: errors.time = words.order
    case .closed: errors.day = words.closed(clinicName)
    case .outsideHours(let open, let close):
      errors.time = words.outside(clinicName, format.time(open), format.time(close))
    case .overlap(let other):
      errors.day = words.overlap(
        other.kind == .leave
          ? words.overlapLeave : words.overlapShift(format.span(other.start, other.end - other.start)))
    }
    return errors
  }

  /// How many booked visits the form's shift would leave without its person.
  func uncoveredVisits(_ form: ShiftForm) -> Int {
    guard let shift = form.shift else { return 0 }
    return RotaRules.uncovered(
      appointments, staffId: shift.staffId, day: shift.day,
      cover: shift.kind == .leave ? nil : (shift.start, shift.end, shift.clinicId)
    ).count
  }
}
