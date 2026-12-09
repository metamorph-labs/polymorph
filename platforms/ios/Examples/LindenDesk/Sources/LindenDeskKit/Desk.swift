// The app's state: who is signed in, what they chose in Settings, and the
// clinics' lists, which every screen reads and the person's work changes. It
// starts from the seed and is kept in a file in Application Support, so a
// relaunch finds the day as it was left (`DeskFile`). The visits are thousands
// of records, so the file holds only how they differ from the seed, which is
// built again from the moment the state was first built against.
//
// A change with a label can be undone: the lists as they were go in `undoPoint`,
// and the notice that reports the change offers Undo, as the web app's toast does.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

enum Density: String, Codable, Sendable, CaseIterable {
  case compact, standard, comfortable
}

/// The person's preferences, kept with the state.
struct Prefs: Codable, Hashable, Sendable {
  /// `nil` leaves the density to the theme.
  var density: Density?
  var region: Region = .gb
  var clock: ClockChoice = .region
  var weekStart: WeekStartChoice = .region
  /// The clinic Today and the calendar show. `nil` is the person's own.
  var clinicId: String?
  /// The accounts that have taken or skipped the tour.
  var toured: [String] = []
}

/// The mode the person chose.
enum Mode: String, Codable, CaseIterable, Sendable {
  case system, light, dark
}

/// What a role may do.
struct Rights: Hashable, Sendable {
  /// The front desk's work: the waiting list, booking for anyone, registering patients.
  var desk: Bool
  /// The manager's work: editing the rota and the clinics, and Insights.
  var manage: Bool
}

/// A notice the app is showing. A new `id` shows the card again.
struct Notice: Hashable, Sendable {
  var id: Int
  var title: String
  var tone: PMToastTone
  /// Whether the notice offers to undo the change it reports.
  var undoable: Bool
}

/// The lists as they were before the last change that can be undone.
struct UndoPoint: Sendable {
  var label: String
  var patients: [Patient]
  var appointments: [Appointment]
  var shifts: [Shift]
  var waitlist: [WaitlistEntry]
  var clinics: [Clinic]
  var services: [Service]
}

@MainActor @Observable
public final class Desk {
  let lists: SeedLists
  let router = Router()
  /// The moment the seed was built against, which builds the same seed again.
  private(set) var base: Now
  private(set) var accountId: String?
  var prefs = Prefs()
  private(set) var pins: [String: String] = [:]
  private(set) var locked = false
  /// The pairing worn, as its theme's `system_palette`.
  var pairing = Desk.key(.dew_verdigris)
  var mode: Mode = .system

  private(set) var clinics: [Clinic]
  private(set) var services: [Service]
  private(set) var staff: [Staff]
  private(set) var patients: [Patient]
  private(set) var appointments: [Appointment]
  private(set) var shifts: [Shift]
  private(set) var waitlist: [WaitlistEntry]
  /// The lists the rules read, rebuilt after every change.
  private(set) var diary: Diary
  /// The visits as the seed built them, which the file is written against.
  private var seeded: [String: Appointment]

  var patientDraft: PatientDraft? { didSet { save() } }
  var bookingDraft: BookingDraft? { didSet { save() } }

  private(set) var undoPoint: UndoPoint?
  private(set) var notice: Notice?

  /// The clinics' day and minute now. The root moves it on while the app runs.
  private(set) var now: Now
  let clock: @Sendable () -> Date

  /// A load state every data screen shows in place of its own, so each
  /// archetype's loading, empty and failed drawing can be seen. A launch sets it;
  /// a failed screen's retry clears it.
  var forced: PMLoadStatus?
  /// The month the rota opens on next, when a notice sends the person to it.
  var rotaMonth: String?
  /// The pages that have loaded once this session. A page's first visit waits a
  /// moment, as a request would, so its loading state is seen.
  private var loadedPages = Set<String>()
  /// The records that have failed their first load this session.
  private var failedOnce = Set<String>()
  /// How long a page's first load takes. A test passes zero.
  let loadDelay: Duration

  private let file: DeskFile?
  private var saving: Task<Void, Never>?

  static let seededPin = "2468"

  init(
    lists: SeedLists = .bundled(), file: DeskFile? = DeskFile(),
    clock: @escaping @Sendable () -> Date = { Date() }, loadDelay: Duration = .milliseconds(600)
  ) {
    self.lists = lists
    self.file = file
    self.clock = clock
    self.loadDelay = loadDelay
    let at = Days.clinicTime(clock())
    let now = Now(day: at.day, minute: at.minute)
    let stored = file?.read()
    let base = stored?.base ?? now
    let world = Seed.build(today: base.day, minute: base.minute, lists: lists)
    let seeded = Dictionary(uniqueKeysWithValues: world.appointments.map { ($0.id, $0) })
    var appointments = world.appointments
    if let stored {
      let removed = Set(stored.removed)
      let changed = Dictionary(stored.changed.map { ($0.id, $0) }, uniquingKeysWith: { $1 })
      appointments =
        world.appointments.filter { !removed.contains($0.id) }.map { changed[$0.id] ?? $0 }
        + stored.changed.filter { seeded[$0.id] == nil }
    }
    let clinics = stored?.clinics ?? world.clinics
    let services = stored?.services ?? world.services
    let staff = stored?.staff ?? world.staff
    let shifts = stored?.shifts ?? world.shifts
    self.now = now
    self.base = base
    self.seeded = seeded
    self.clinics = clinics
    self.services = services
    self.staff = staff
    self.patients = stored?.patients ?? world.patients
    self.shifts = shifts
    self.waitlist = stored?.waitlist ?? world.waitlist
    self.appointments = appointments
    self.diary = Diary(
      clinics: clinics, services: services, staff: staff, appointments: appointments,
      shifts: shifts)
    if let stored {
      accountId = stored.accountId
      prefs = stored.prefs
      pins = stored.pins
      locked = stored.locked
      pairing = stored.pairing
      mode = stored.mode
      patientDraft = stored.patientDraft
      bookingDraft = stored.bookingDraft
    } else {
      pins = Dictionary(uniqueKeysWithValues: world.staff.map { ($0.id, Self.seededPin) })
    }
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  /// The pairing the app wears.
  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == pairing } ?? .dew_verdigris
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Who is signed in

  var me: Staff? { staff.first { $0.id == accountId } }

  var can: Rights {
    switch me?.role {
    case .receptionist: Rights(desk: true, manage: false)
    case .manager: Rights(desk: true, manage: true)
    case .practitioner, nil: Rights(desk: false, manage: false)
    }
  }

  var format: Format { Format(region: prefs.region, clock: prefs.clock, weekStart: prefs.weekStart) }
  var today: String { now.day }

  /// The clinic Today and the calendar show: the one chosen, else the person's
  /// own, unless it is closed today and another is open.
  var clinicId: String {
    let own = clinic(prefs.clinicId) ?? clinic(me?.clinicIds.first) ?? clinics.first
    if prefs.clinicId != nil { return own?.id ?? "" }
    let open = { (entry: Clinic?) in entry.map { Schedule.hours($0, on: self.now.day) != nil } ?? false }
    return (open(own) ? own : clinics.first(where: open) ?? own)?.id ?? ""
  }

  // MARK: Lookups

  func patient(_ id: String?) -> Patient? { patients.first { $0.id == id } }
  func person(_ id: String?) -> Staff? { staff.first { $0.id == id } }
  func clinic(_ id: String?) -> Clinic? { clinics.first { $0.id == id } }
  func service(_ id: String?) -> Service? { services.first { $0.id == id } }
  func visit(_ id: String?) -> Appointment? { appointments.first { $0.id == id } }
  func entry(_ id: String?) -> WaitlistEntry? { waitlist.first { $0.id == id } }

  func roomName(_ clinicId: String, _ roomId: String?) -> String {
    clinic(clinicId)?.rooms.first { $0.id == roomId }?.name ?? Words.common.noRoom
  }

  func patientName(_ id: String?) -> String { patient(id)?.name ?? Words.common.unknownPatient }
  func personName(_ id: String?) -> String { person(id)?.name ?? Words.common.unknownPerson }
  func serviceName(_ id: String?) -> String { service(id)?.name ?? Words.common.unknownService }

  /// An event on a visit's history, by the person signed in, now.
  func event(_ kind: VisitEvent.Kind, detail: String? = nil) -> VisitEvent {
    VisitEvent(at: Days.iso(clock()), actorId: accountId ?? "", kind: kind, detail: detail)
  }

  // MARK: Time

  /// Moves `now` on to the clock's minute.
  func tick() {
    let at = Days.clinicTime(clock())
    let next = Now(day: at.day, minute: at.minute)
    if next != now { now = next }
  }

  // MARK: Loading

  /// The state a data screen shows: the forced one while one is set.
  func shown(_ natural: PMLoadStatus) -> PMLoadStatus {
    forced ?? natural
  }

  func isLoaded(_ page: String) -> Bool {
    loadDelay == .zero || loadedPages.contains(page)
  }

  /// A page's first load in the session: a moment's wait, then it is loaded.
  func load(_ page: String) async {
    guard !isLoaded(page) else { return }
    try? await Task.sleep(for: loadDelay)
    loadedPages.insert(page)
  }

  /// Whether a record fails this load: the seeded flaky record fails its first one.
  func failsFirstLoad(_ patientId: String) -> Bool {
    guard patient(patientId)?.flaky == true, !failedOnce.contains(patientId) else { return false }
    return true
  }

  func markFailed(_ patientId: String) {
    failedOnce.insert(patientId)
  }

  /// What a failed screen's retry does.
  func retry() {
    forced = nil
  }

  // MARK: Notices and undo

  func announce(_ title: String, tone: PMToastTone = .success, undoable: Bool = false) {
    notice = Notice(id: (notice?.id ?? 0) + 1, title: title, tone: tone, undoable: undoable)
  }

  func dismissNotice() {
    notice = nil
  }

  /// Makes a change that can be undone, and says so with Undo on the notice.
  func run(_ label: String, _ change: () -> Void) {
    let point = UndoPoint(
      label: label, patients: patients, appointments: appointments, shifts: shifts,
      waitlist: waitlist, clinics: clinics, services: services)
    change()
    undoPoint = point
    changed()
    announce(label, undoable: true)
  }

  /// Puts the lists back as they were before the last change that can be undone.
  func undo() {
    guard let point = undoPoint else { return }
    patients = point.patients
    appointments = point.appointments
    shifts = point.shifts
    waitlist = point.waitlist
    clinics = point.clinics
    services = point.services
    undoPoint = nil
    changed()
    announce(Words.undo.undone(point.label), tone: .info)
  }

  /// Makes a change that is not undone, and keeps it.
  func update(_ change: () -> Void) {
    change()
    changed()
  }

  private func changed() {
    diary = Diary(
      clinics: clinics, services: services, staff: staff, appointments: appointments,
      shifts: shifts)
    save()
  }

  // MARK: Signing in

  func signIn(_ id: String) {
    accountId = id
    locked = false
    undoPoint = nil
    save()
  }

  func signOut() {
    accountId = nil
    locked = false
    undoPoint = nil
    notice = nil
    router.reset()
    save()
  }

  func lock() {
    locked = true
    undoPoint = nil
    notice = nil
    save()
  }

  /// Unlocks the desk when the PIN is the person's.
  func unlock(_ pin: String) -> Bool {
    guard let accountId, pins[accountId] == pin else { return false }
    locked = false
    save()
    return true
  }

  func pin(of id: String) -> String { pins[id] ?? Self.seededPin }

  func setPin(_ pin: String) {
    guard let accountId else { return }
    pins[accountId] = pin
    save()
  }

  var hasToured: Bool { accountId.map { prefs.toured.contains($0) } ?? true }

  func toured(_ seen: Bool) {
    guard let accountId else { return }
    prefs.toured.removeAll { $0 == accountId }
    if seen { prefs.toured.append(accountId) }
    save()
  }

  func setPrefs(_ change: (inout Prefs) -> Void) {
    change(&prefs)
    save()
  }

  /// Builds the seed again against now. Settings and PINs stay.
  func reset() {
    let world = Seed.build(today: now.day, minute: now.minute, lists: lists)
    base = now
    seeded = Dictionary(uniqueKeysWithValues: world.appointments.map { ($0.id, $0) })
    clinics = world.clinics
    services = world.services
    staff = world.staff
    patients = world.patients
    appointments = world.appointments
    shifts = world.shifts
    waitlist = world.waitlist
    patientDraft = nil
    bookingDraft = nil
    undoPoint = nil
    loadedPages = []
    failedOnce = []
    router.reset()
    changed()
  }

  // MARK: Changing the lists
  //
  // Each of these changes a list and nothing else. Call them inside `run` or
  // `update`, which rebuild the diary and keep the change.

  /// Changes one visit in place.
  func edit(visit id: String, _ change: (inout Appointment) -> Void) {
    guard let index = appointments.firstIndex(where: { $0.id == id }) else { return }
    change(&appointments[index])
  }

  func add(visit: Appointment) { appointments.append(visit) }
  func remove(visitsOf patientId: String) { appointments.removeAll { $0.patientId == patientId } }

  func edit(patient id: String, _ change: (inout Patient) -> Void) {
    guard let index = patients.firstIndex(where: { $0.id == id }) else { return }
    change(&patients[index])
  }

  func put(patient: Patient) {
    if let index = patients.firstIndex(where: { $0.id == patient.id }) {
      patients[index] = patient
    } else {
      patients.append(patient)
    }
  }

  func remove(patient id: String) { patients.removeAll { $0.id == id } }

  func put(entry: WaitlistEntry) {
    if let index = waitlist.firstIndex(where: { $0.id == entry.id }) {
      waitlist[index] = entry
    } else {
      waitlist.append(entry)
    }
  }

  func remove(entry id: String) { waitlist.removeAll { $0.id == id } }
  func remove(entriesOf patientId: String) { waitlist.removeAll { $0.patientId == patientId } }

  func setShifts(_ shifts: [Shift]) { self.shifts = shifts }

  func edit(clinic id: String, _ change: (inout Clinic) -> Void) {
    guard let index = clinics.firstIndex(where: { $0.id == id }) else { return }
    change(&clinics[index])
  }

  func put(service: Service) {
    if let index = services.firstIndex(where: { $0.id == service.id }) {
      services[index] = service
    } else {
      services.append(service)
    }
  }

  func remove(service id: String) { services.removeAll { $0.id == id } }

  /// A fresh id with a prefix, unused by any record.
  func freshId(_ prefix: String) -> String {
    "\(prefix)-\(UUID().uuidString.prefix(8).lowercased())"
  }

  // MARK: Keeping it

  /// Writes the state a moment after the last change, so a run of edits is one write.
  func save() {
    guard let file else { return }
    saving?.cancel()
    let stored = storedState()
    saving = Task {
      try? await Task.sleep(for: .milliseconds(300))
      guard !Task.isCancelled else { return }
      file.write(stored)
    }
  }

  /// Writes at once, as the app goes to the background.
  func flush() {
    saving?.cancel()
    file?.write(storedState())
  }

  func storedState() -> DeskFile.Stored {
    let now = Set(appointments.map(\.id))
    return DeskFile.Stored(
      base: base, accountId: accountId, prefs: prefs, pins: pins, locked: locked,
      pairing: pairing, mode: mode, clinics: clinics, services: services, staff: staff,
      patients: patients, shifts: shifts, waitlist: waitlist,
      changed: appointments.filter { seeded[$0.id] != $0 },
      removed: seeded.keys.filter { !now.contains($0) }.sorted(),
      patientDraft: patientDraft, bookingDraft: bookingDraft)
  }
}

/// The file the state is kept in, in Application Support.
public struct DeskFile: Sendable {
  struct Stored: Codable, Sendable {
    var base: Now
    var accountId: String?
    var prefs: Prefs
    var pins: [String: String]
    var locked: Bool
    var pairing: String
    var mode: Mode
    var clinics: [Clinic]
    var services: [Service]
    var staff: [Staff]
    var patients: [Patient]
    var shifts: [Shift]
    var waitlist: [WaitlistEntry]
    var changed: [Appointment]
    var removed: [String]
    var patientDraft: PatientDraft?
    var bookingDraft: BookingDraft?
  }

  let url: URL

  public init(url: URL? = nil) {
    let folder =
      FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    self.url = url ?? folder.appendingPathComponent("LindenDesk/state.json")
  }

  func read() -> Stored? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(Stored.self, from: data)
  }

  func write(_ stored: Stored) {
    guard let data = try? JSONEncoder().encode(stored) else { return }
    try? FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try? data.write(to: url, options: .atomic)
  }

  func remove() {
    try? FileManager.default.removeItem(at: url)
  }
}

