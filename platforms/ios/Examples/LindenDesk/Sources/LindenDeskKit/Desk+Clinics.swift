// What the manager changes about a clinic (`apps/scheduler/src/state/reduce.ts`: `hours`,
// `addRoom`, `renameRoom`, `removeRoom`, `saveService`, `removeService`), and why a change is
// refused. Removing a room or a service can be undone from its notice; the other changes are
// made again the same way.

import Foundation

/// One weekday's hours as the hours sheet has them. A time the person cleared is `nil`.
struct HoursForm: Hashable, Sendable {
  var open: Bool
  var from: Int?
  var to: Int?

  /// A weekday's hours; a closed day opens with the hours most days keep, should it be opened.
  init(_ hours: DayHours?) {
    open = hours != nil
    from = hours?.open ?? 480
    to = hours?.close ?? 1080
  }

  /// Why the hours cannot be saved, or `nil` when they can.
  var error: String? {
    guard open else { return nil }
    guard let from, let to else { return Words.clinics.hoursDialog.required }
    return to <= from ? Words.clinics.hoursDialog.order : nil
  }

  /// The hours to keep: `nil` for a closed day.
  var hours: DayHours? {
    guard open, let from, let to else { return nil }
    return DayHours(open: from, close: to)
  }
}

/// The service sheet as it is being filled in. A field the person cleared is `nil`.
struct ServiceForm: Hashable, Sendable {
  /// The service changed, or `nil` for a new one.
  var id: String?
  var name: String
  var group: ServiceGroup
  var minutes: Int?
  /// In pounds.
  var price: Double?

  init(_ service: Service?) {
    id = service?.id
    name = service?.name ?? ""
    group = service?.group ?? .general
    minutes = service?.minutes ?? 15
    price = service.map { Double($0.price) / 100 } ?? 0
  }

  var trimmed: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
}

/// Why the service sheet cannot save yet, field by field.
struct ServiceErrors: Hashable, Sendable {
  var name: String?
  var minutes: String?
  var price: String?

  var isEmpty: Bool { name == nil && minutes == nil && price == nil }
}

/// Why a room cannot be added, renamed or removed.
enum RoomRefusal: Hashable, Sendable {
  case required
  case taken
  case inUse(Int)
  case last
}

extension Desk {
  // MARK: Hours

  /// The booked visits from today on, at a clinic on a weekday, that its hours leave outside.
  func bookedOutside(clinicId: String, weekday: Int) -> Int {
    let hours = clinic(clinicId).flatMap { $0.hours.indices.contains(weekday) ? $0.hours[weekday] : nil }
    let outside = { (visit: Appointment) -> Bool in
      guard let hours else { return true }
      return visit.start < hours.open || visit.end > hours.close
    }
    return appointments.filter {
      $0.clinicId == clinicId && $0.status == .booked && $0.day >= today
        && Days.weekday($0.day) == weekday && outside($0)
    }.count
  }

  /// Keeps a weekday's hours at a clinic; `nil` closes it that day.
  func setHours(clinicId: String, weekday: Int, hours: DayHours?) {
    update {
      edit(clinic: clinicId) { clinic in
        if clinic.hours.indices.contains(weekday) { clinic.hours[weekday] = hours }
      }
    }
    announce(Words.clinics.hoursDialog.saved(format.weekday(weekday, long: true)))
  }

  // MARK: Rooms

  /// The booked visits from today on in a room.
  func bookedIn(clinicId: String, roomId: String) -> Int {
    appointments.filter {
      $0.clinicId == clinicId && $0.roomId == roomId && $0.status == .booked && $0.day >= today
    }.count
  }

  /// Why a room cannot take a name, or `nil` when it can. `roomId` is the room being renamed.
  func roomRefusal(name: String, clinicId: String, roomId: String? = nil) -> RoomRefusal? {
    let wanted = name.trimmingCharacters(in: .whitespacesAndNewlines)
    if wanted.isEmpty { return .required }
    let taken = clinic(clinicId)?.rooms.contains {
      $0.id != roomId && $0.name.lowercased() == wanted.lowercased()
    }
    return taken == true ? .taken : nil
  }

  /// Why a room cannot be removed, or `nil` when it can.
  func removalRefusal(clinicId: String, roomId: String) -> RoomRefusal? {
    let booked = bookedIn(clinicId: clinicId, roomId: roomId)
    if booked > 0 { return .inUse(booked) }
    return (clinic(clinicId)?.rooms.count ?? 0) <= 1 ? .last : nil
  }

  /// Adds a room, or says why it cannot.
  @discardableResult
  func addRoom(_ name: String, clinicId: String) -> RoomRefusal? {
    if let refusal = roomRefusal(name: name, clinicId: clinicId) { return refusal }
    let wanted = name.trimmingCharacters(in: .whitespacesAndNewlines)
    let room = Room(id: freshId("r"), name: wanted)
    update { edit(clinic: clinicId) { $0.rooms.append(room) } }
    announce(Words.clinics.roomAdded(wanted))
    return nil
  }

  /// Renames a room, or says why it cannot.
  @discardableResult
  func renameRoom(_ roomId: String, to name: String, clinicId: String) -> RoomRefusal? {
    if let refusal = roomRefusal(name: name, clinicId: clinicId, roomId: roomId) { return refusal }
    let wanted = name.trimmingCharacters(in: .whitespacesAndNewlines)
    update {
      edit(clinic: clinicId) { clinic in
        if let index = clinic.rooms.firstIndex(where: { $0.id == roomId }) {
          clinic.rooms[index].name = wanted
        }
      }
    }
    return nil
  }

  /// Removes a room, or says why it cannot.
  @discardableResult
  func removeRoom(_ roomId: String, clinicId: String) -> RoomRefusal? {
    if let refusal = removalRefusal(clinicId: clinicId, roomId: roomId) { return refusal }
    let name = roomName(clinicId, roomId)
    run(Words.clinics.roomRemoved(name)) {
      edit(clinic: clinicId) { clinic in clinic.rooms.removeAll { $0.id == roomId } }
    }
    return nil
  }

  /// What a refusal says about a room.
  func roomWords(_ refusal: RoomRefusal, room: String) -> String {
    switch refusal {
    case .required: Words.clinics.newRoomRequired
    case .taken: Words.clinics.newRoomTaken
    case .inUse(let count): Words.clinics.roomInUse(room, count)
    case .last: Words.clinics.lastRoom
    }
  }

  // MARK: Services

  /// The booked visits from today on that use a service.
  func bookedFor(serviceId: String) -> Int {
    appointments.filter { $0.serviceId == serviceId && $0.status == .booked && $0.day >= today }
      .count
  }

  /// Why the service sheet cannot save, field by field.
  func serviceErrors(_ form: ServiceForm) -> ServiceErrors {
    let words = Words.clinics.serviceDialog.self
    var errors = ServiceErrors()
    let name = form.trimmed
    if name.isEmpty {
      errors.name = words.nameRequired
    } else if services.contains(where: { $0.id != form.id && $0.name.lowercased() == name.lowercased() }) {
      errors.name = words.nameTaken
    }
    if form.minutes == nil { errors.minutes = words.minutesRequired }
    if form.price == nil { errors.price = words.priceRequired }
    return errors
  }

  /// Keeps a service, new or changed. Returns whether it could.
  @discardableResult
  func saveService(_ form: ServiceForm) -> Bool {
    guard serviceErrors(form).isEmpty, let minutes = form.minutes, let price = form.price else {
      return false
    }
    let service = Service(
      id: form.id ?? freshId("sv"), name: form.trimmed, group: form.group, minutes: minutes,
      price: Int((price * 100).rounded()))
    update { put(service: service) }
    announce(Words.clinics.serviceDialog.saved(service.name))
    return true
  }

  /// Removes a service no booked visit uses. Returns whether it could.
  @discardableResult
  func removeService(_ id: String) -> Bool {
    guard let service = service(id), bookedFor(serviceId: id) == 0 else { return false }
    run(Words.clinics.serviceDialog.removed(service.name)) { remove(service: id) }
    return true
  }
}
