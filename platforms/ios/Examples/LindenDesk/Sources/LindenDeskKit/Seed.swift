// The seeded clinics, built against a day and a minute of it: the web app's
// `buildData` (`apps/scheduler/src/data/seed.ts`), ported line for line. The
// lists it draws from are `Resources/data.json`, which `scripts/seed.mjs`
// writes from the web module. The same day and minute always build the same
// world as the web app does, because every choice comes from one seeded
// generator and is drawn in the same order; `SeedTests` holds the two to each
// other on a fixed day.

import Foundation

/// The lists the seed draws from.
struct SeedLists: Codable, Sendable {
  struct Usual: Codable, Sendable {
    var weekday: Int
    var clinicId: String
    var start: Int
    var end: Int
  }

  struct Leave: Codable, Sendable {
    var staffId: String
    var from: Int
    var days: Int
  }

  struct Want: Codable, Sendable {
    var patient: Int
    var clinicId: String
    var serviceId: String
    var staffId: String?
    var parts: [DayPart]
    var note: String
    var daysAgo: Int
  }

  var clinics: [Clinic]
  var services: [Service]
  var staff: [Staff]
  var weeks: [String: [Usual]]
  var leave: [Leave]
  var firstNames: [String]
  var lastNames: [String]
  var streets: [String]
  var conditions: [String]
  var medications: [String]
  var allergies: [String]
  var relations: [String]
  var notes: [String]
  var visitNotes: [String]
  var waitlist: [Want]

  /// The lists the app bundles.
  static func bundled() -> SeedLists {
    guard let url = Bundle.module.url(forResource: "data", withExtension: "json"),
      let data = try? Data(contentsOf: url),
      let lists = try? JSONDecoder().decode(SeedLists.self, from: data)
    else { fatalError("The app bundles no data.json that decodes.") }
    return lists
  }
}

/// The web seed's generator: the same seed gives the same run of numbers.
struct SeedRandom {
  private var state: UInt32

  init(_ seed: UInt32) {
    state = seed
  }

  mutating func next() -> Double {
    state = state &+ 0x6d2b_79f5
    var mixed = state
    mixed = (mixed ^ (mixed >> 15)) &* (mixed | 1)
    mixed ^= mixed &+ ((mixed ^ (mixed >> 7)) &* (mixed | 61))
    return Double(mixed ^ (mixed >> 14)) / 4_294_967_296
  }

  mutating func pick<Item>(_ items: [Item]) -> Item {
    items[Int(next() * Double(items.count))]
  }

  mutating func some<Item>(_ items: [Item], _ chance: Double) -> [Item] {
    items.filter { _ in next() < chance }
  }
}

enum Seed {
  static let number: UInt32 = 20_261_203

  private static func h(_ hour: Int, _ minute: Int = 0) -> Int { hour * 60 + minute }

  private static func pad(_ value: Int, _ width: Int) -> String {
    let text = String(value)
    return String(repeating: "0", count: max(0, width - text.count)) + text
  }

  private static func iso(_ day: String, _ minute: Int) -> String {
    Days.iso(Days.instant(day, minute))
  }

  /// The seeded world on a day, with the day's visits marked as they stand at a minute of it.
  static func build(today: String, minute now: Int, lists: SeedLists) -> World {
    var random = SeedRandom(number)
    let patients = patients(today: today, lists: lists, random: &random)
    let shifts = shifts(today: today, lists: lists)
    let appointments = appointments(
      today: today, now: now, shifts: shifts, patients: patients, lists: lists, random: &random)
    return World(
      today: today, minute: now, clinics: lists.clinics, services: lists.services,
      staff: lists.staff, patients: patients, appointments: appointments, shifts: shifts,
      waitlist: waitlist(today: today, patients: patients, lists: lists))
  }

  // MARK: Patients

  private static func patients(today: String, lists: SeedLists, random: inout SeedRandom)
    -> [Patient]
  {
    var seen = Set<String>()
    var patients: [Patient] = []
    while patients.count < 320 {
      let first = random.pick(lists.firstNames)
      let last = random.pick(lists.lastNames)
      let name = "\(first) \(last)"
      if seen.contains(name) { continue }
      seen.insert(name)
      let index = patients.count
      let a = random.next()
      let b = random.next()
      let c = random.next()
      let age = Int((a * b * 60 + c * 34).rounded(.down))
      let dob = Days.add(today, -(age * 365 + Int(random.next() * 364) + 40))
      let adult = age >= 18
      let conditions = random.some(lists.conditions, age > 50 ? 0.16 : 0.05)
      let consents: [Consent] =
        [.privacy, .treatment] + random.some([Consent.reminders, .sharing, .research], 0.6)
      let noteCount = random.next() < 0.28 ? 1 + Int(random.next() * 3) : 0
      let registered = Days.add(today, -Int(random.next() * 1400 + 20))

      // The object's fields in the order the web module writes them, which is the order they draw.
      let preferred = random.next() < 0.12 ? String(first.prefix(3)) : ""
      let sex: Sex = random.next() < 0.5 ? .female : random.next() < 0.94 ? .male : .unsaid
      let phone = "+447700900\(pad(Int(random.next() * 1000), 3))"
      let email =
        random.next() < 0.86 ? "\(first.lowercased()).\(last.lowercased())@example.org" : ""
      let house = 1 + Int(random.next() * 88)
      let address = "\(house) \(random.pick(lists.streets)), Lindenbury"
      let district = 1 + Int(random.next() * 6)
      let sector = 1 + Int(random.next() * 9)
      let postcode = "LR\(district) \(sector)\(random.pick(["AB", "DN", "HQ", "JT", "PX", "RW"]))"
      let emergencyFirst = random.pick(lists.firstNames)
      let emergencyLast = random.next() < 0.6 ? last : random.pick(lists.lastNames)
      let relation = adult ? random.pick(lists.relations) : random.pick(["Mother", "Father"])
      let emergencyPhone = "+447700900\(pad(Int(random.next() * 1000), 3))"
      let allergies = random.next() < 0.14 ? random.pick(lists.allergies) : ""
      let medications = conditions.isEmpty ? [] : random.some(lists.medications, 0.22)
      let smoking: Smoking = random.next() < 0.72 ? .never : random.next() < 0.6 ? .former : .current
      let clinicId = random.pick(["harbour", "harbour", "mill", "northgate"])
      var notes: [PatientNote] = []
      for note in 0..<noteCount {
        let day = Days.add(today, -Int(random.next() * 200 + 2))
        let at = iso(day, h(9) + Int(random.next() * 480))
        let author = random.pick(["priya", "owen", "helen", "maeve"])
        notes.append(
          PatientNote(id: "n-\(index)-\(note)", at: at, authorId: author, text: random.pick(lists.notes)))
      }
      // The web sorts newest first with a comparison that never answers "equal".
      notes = stableSortedNewestFirst(notes)
      patients.append(
        Patient(
          id: "p-\(pad(index + 1, 4))", first: first, last: last, preferred: preferred, dob: dob,
          sex: sex, phone: phone, email: email, address: address, postcode: postcode,
          emergencyName: "\(emergencyFirst) \(emergencyLast)", emergencyRelation: relation,
          emergencyPhone: emergencyPhone, conditions: conditions, allergies: allergies,
          medications: medications, smoking: smoking, consents: consents, clinicId: clinicId,
          registered: registered, notes: notes, flaky: nil))
    }
    // One record fails its first load, so the failed state has a way in.
    patients[11].flaky = true
    return patients
  }

  private static func stableSortedNewestFirst(_ notes: [PatientNote]) -> [PatientNote] {
    notes.enumerated().sorted { a, b in
      a.element.at == b.element.at ? a.offset < b.offset : a.element.at > b.element.at
    }.map(\.element)
  }

  // MARK: Shifts

  private static func shifts(today: String, lists: SeedLists) -> [Shift] {
    var shifts: [Shift] = []
    let thisMonth = Days.month(of: today)
    var leave = Set<String>()
    for entry in lists.leave {
      for offset in 0..<entry.days {
        leave.insert("\(entry.staffId):\(Days.add(today, entry.from + offset))")
      }
    }
    for offset in -2...2 {
      let month = Days.addMonths(thisMonth, offset)
      // The furthest month is still being planned: it is a draft.
      let state: ShiftState = offset == 2 ? .draft : .published
      for day in Days.monthDays(month) {
        let weekday = Days.weekday(day)
        for person in lists.staff {
          guard let usual = lists.weeks[person.id]?.first(where: { $0.weekday == weekday }) else {
            continue
          }
          let onLeave = leave.contains("\(person.id):\(day)")
          shifts.append(
            Shift(
              id: "s-\(person.id)-\(day)", staffId: person.id, clinicId: usual.clinicId, day: day,
              start: usual.start, end: usual.end, kind: onLeave ? .leave : .shift, state: state))
        }
      }
    }
    return shifts
  }

  /// Whether a room's name suits a group of service.
  private static func suits(_ name: String, _ group: ServiceGroup) -> Bool {
    switch group {
    case .general: name.contains("Room") || name.contains("Consulting")
    case .nursing: name.contains("Treatment") || name.contains("Nurse")
    case .physio: name.contains("Physio") || name.contains("gym")
    case .wellbeing:
      name.contains("Room 3") || name.contains("Consulting 2") || name.contains("Room C")
    }
  }

  /// The room each practitioner uses on a day at a clinic: the kind they need first, then any free.
  private static func rooms(for shifts: [Shift], lists: SeedLists) -> [String: String] {
    var rooms: [String: String] = [:]
    var taken: [String: Set<String>] = [:]
    for shift in shifts where shift.kind == .shift {
      guard let person = lists.staff.first(where: { $0.id == shift.staffId }),
        let clinic = lists.clinics.first(where: { $0.id == shift.clinicId }),
        let group = person.groups.first
      else { continue }
      let key = "\(shift.clinicId):\(shift.day)"
      let used = taken[key] ?? []
      let free = clinic.rooms.filter { !used.contains($0.id) }
      guard let room = free.first(where: { suits($0.name, group) }) ?? free.first ?? clinic.rooms.first
      else { continue }
      taken[key] = used.union([room.id])
      rooms[shift.id] = room.id
    }
    return rooms
  }

  private static func fillChance(_ distance: Int) -> Double {
    if distance < 0 { return 0.82 }
    if distance == 0 { return 0.9 }
    if distance <= 3 { return 0.74 }
    if distance <= 7 { return 0.58 }
    if distance <= 14 { return 0.4 }
    if distance <= 30 { return 0.22 }
    return 0.08
  }

  // MARK: Visits

  private static func appointments(
    today: String, now: Int, shifts: [Shift], patients: [Patient], lists: SeedLists,
    random: inout SeedRandom
  ) -> [Appointment] {
    var appointments: [Appointment] = []
    let rooms = rooms(for: shifts, lists: lists)
    let from = Days.add(today, -61)
    let until = Days.add(today, 61)
    var busy = Set<String>()
    // A few patients miss far more visits than the rest, so the manager's table has something to say.
    let unreliable = Set(patients.enumerated().filter { $0.offset % 37 == 5 }.map(\.element.id))
    var byClinic: [String: [Patient]] = [:]
    for patient in patients { byClinic[patient.clinicId, default: []].append(patient) }
    var count = 0

    for shift in shifts {
      guard shift.kind == .shift, shift.state == .published, shift.day >= from, shift.day <= until,
        let person = lists.staff.first(where: { $0.id == shift.staffId }),
        let roomId = rooms[shift.id], !person.groups.isEmpty
      else { continue }
      let offered = lists.services.filter { person.groups.contains($0.group) }
      let distance = Days.between(today, shift.day)
      let chance = fillChance(distance)
      let lunch = shift.end - shift.start > 360 ? h(12, 30) : -1
      var minute = shift.start

      while minute < shift.end {
        if lunch != -1 && minute >= lunch && minute < lunch + 45 {
          minute = lunch + 45
          continue
        }
        let service = random.pick(offered)
        let end = minute + service.minutes
        let intoLunch = lunch != -1 && minute < lunch && end > lunch
        if end > shift.end || intoLunch {
          minute += 5
          continue
        }
        if random.next() > chance {
          minute += 15
          continue
        }
        let local = byClinic[shift.clinicId] ?? patients
        var patient = random.next() < 0.75 ? random.pick(local) : random.pick(patients)
        var tries = 0
        while tries < 6 && busy.contains("\(patient.id):\(shift.day)") {
          patient = random.pick(patients)
          tries += 1
        }
        busy.insert("\(patient.id):\(shift.day)")

        var status = VisitStatus.booked
        let roll = random.next()
        let miss = unreliable.contains(patient.id) ? 0.42 : 0.045
        if distance < 0 {
          status = roll < miss ? .noShow : roll < miss + 0.07 ? .cancelled : .completed
        } else if distance == 0 {
          if end <= now {
            status = roll < miss ? .noShow : .completed
          } else if minute <= now {
            status = .arrived
          } else if minute - now <= 25 {
            status = roll < 0.55 ? .arrived : .booked
          } else {
            status = roll < 0.03 ? .cancelled : .booked
          }
        } else {
          status = roll < 0.04 ? .cancelled : .booked
        }

        let bookedDay = Days.add(shift.day, -(1 + Int(random.next() * 18)))
        let bookedAt = iso(bookedDay, h(9) + Int(random.next() * 480))
        let desk = shift.clinicId == "harbour" ? "priya" : "owen"
        var history = [VisitEvent(at: bookedAt, actorId: desk, kind: .booked)]
        let startAt = iso(shift.day, minute)
        if status == .arrived || status == .completed {
          history.append(
            VisitEvent(at: iso(shift.day, max(0, minute - 6)), actorId: desk, kind: .arrived))
        }
        if status == .completed {
          history.append(VisitEvent(at: iso(shift.day, end), actorId: person.id, kind: .completed))
        }
        if status == .noShow { history.append(VisitEvent(at: startAt, actorId: desk, kind: .noShow)) }
        var cancelReason: CancelReason?
        if status == .cancelled {
          cancelReason = random.pick([CancelReason.patient, .patient, .unwell, .clinic, .other])
          let cancelDay = Days.add(shift.day, -Int(random.next() * 3))
          history.append(
            VisitEvent(
              at: iso(cancelDay, h(8, 30) + Int(random.next() * 60)), actorId: desk,
              kind: .cancelled))
        }

        count += 1
        appointments.append(
          Appointment(
            id: "a-\(String(count, radix: 36))", patientId: patient.id, staffId: person.id,
            clinicId: shift.clinicId, roomId: roomId, serviceId: service.id, day: shift.day,
            start: minute, minutes: service.minutes, status: status, cancelReason: cancelReason,
            cancelNote: nil, note: random.pick(lists.visitNotes),
            reminder: patient.consents.contains(.reminders), history: history))
        // A cancelled visit gave its time back, so the next one may take it.
        if status != .cancelled {
          minute = end
        } else {
          busy.remove("\(patient.id):\(shift.day)")
        }
      }
    }
    return appointments
  }

  // MARK: The waiting list

  private static func waitlist(today: String, patients: [Patient], lists: SeedLists)
    -> [WaitlistEntry]
  {
    lists.waitlist.compactMap { want in
      guard patients.indices.contains(want.patient) else { return nil }
      return WaitlistEntry(
        id: "w-\(want.patient)", patientId: patients[want.patient].id, clinicId: want.clinicId,
        serviceId: want.serviceId, staffId: want.staffId, parts: want.parts, note: want.note,
        added: Days.add(today, -want.daysAgo))
    }
  }
}
