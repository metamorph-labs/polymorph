// The booking flow's state: three steps over one draft. Each step is a screen
// emitted from its own spec (`Screens/book-*.json`), because a spec has no
// condition; the store holds the step, hands each screen its model and
// actions, and refuses a step whose required fields do not hold. The last
// step opens a confirmation, and confirming adds the trip.

import Foundation
import Observation
import PolymorphUI
import SwiftUI

@MainActor @Observable
final class BookingStore {
  enum Step: Int, Sendable {
    case dates, room, details
  }

  let stay: Stay
  private let app: AppModel

  private(set) var step: Step = .dates
  var dates: PMDateRange?
  var guests: Double?
  var room: String?
  var extras: [String] = []
  var name: String
  var email: String
  var phone: String
  var arrival: PMTime?
  var notes = ""
  private(set) var confirming = false
  /// The fields the last press refused, by their FormField's id.
  private(set) var refused: [String: String] = [:]

  init(stay: Stay, app: AppModel, dates: PMDateRange? = nil, guests: Double? = nil) {
    self.stay = stay
    self.app = app
    self.dates = dates
    self.guests = min(guests ?? 2, Double(stay.sleeps))
    // A stay with one room has nothing to choose.
    room = stay.rooms.count == 1 ? stay.rooms[0].id : nil
    name = app.name
    email = app.data.person.email
    phone = app.data.person.phone.filter { !$0.isWhitespace }
  }

  private var words: Words.Book { app.words.book }
  private var subject: String { "\(stay.name), \(stay.city)" }

  // MARK: The price

  var nights: Int { dates.map(app.clock.nights(in:)) ?? 0 }

  private var chosenRoom: Stay.Room? { stay.rooms.first { $0.id == room } }
  private var chosenExtras: [Extra] { app.data.extras.filter { extras.contains($0.id) } }

  /// What the booking costs, in pounds.
  var cost: Double {
    let night = stay.pricePerNightGBP + (chosenRoom?.extraPerNightGBP ?? 0)
    return night * Double(nights) + chosenExtras.reduce(0) { $0 + $1.cost(nights: nights) }
  }

  /// The booking so far, for the summary every step shows: the stay, then
  /// each choice once it is made, then the total in the person's currency.
  /// The total counts from the stay's price while no dates are chosen, so it
  /// is never an empty line.
  var summary: [PMDescriptionListItem] {
    var lines = [(BookingStore.summaryWords.stay, subject)]
    if let dates, nights > 0 {
      lines.append(
        (BookingStore.summaryWords.dates, app.clock.range(from: app.clock.date(dates.start), nights: nights)))
      lines.append((BookingStore.summaryWords.nights, String(nights)))
    }
    lines.append((BookingStore.summaryWords.guests, String(Int(guests ?? 1))))
    if let chosenRoom { lines.append((words.roomLabel, chosenRoom.name)) }
    if !chosenExtras.isEmpty {
      lines.append((words.extrasLabel, chosenExtras.map(\.name).joined(separator: ", ")))
    }
    lines.append((BookingStore.summaryWords.total, totalText))
    return lines.map { PMDescriptionListItem(term: $0, detail: AnyView(Text(verbatim: $1))) }
  }

  /// The total as text: the cost once there are nights, and the price of a night until then.
  var totalText: String {
    nights > 0
      ? app.money.text(cost)
      : "\(app.money.text(stay.pricePerNightGBP)) \(app.words.explore.perNight)"
  }

  /// The summary's terms. `data.json` has no words for them.
  static let summaryWords = (
    stay: "Stay", dates: "Dates", nights: "Nights", guests: "Guests", total: "Total"
  )

  // MARK: The steps

  /// What a step refuses, by field.
  func faults(in step: Step) -> [String: String] {
    switch step {
    case .dates:
      return nights > 0 ? [:] : ["dates": words.errors.datesRequired]
    case .room:
      return chosenRoom != nil ? [:] : ["room": words.errors.roomRequired]
    case .details:
      var found: [String: String] = [:]
      if name.trimmingCharacters(in: .whitespaces).isEmpty {
        found["name"] = words.errors.nameRequired
      }
      if !Self.isEmail(email) { found["email"] = words.errors.emailInvalid }
      return found
    }
  }

  /// An address with one `@`, text before it and a dotted domain after it.
  static func isEmail(_ text: String) -> Bool {
    let parts = text.trimmingCharacters(in: .whitespaces).split(
      separator: "@", omittingEmptySubsequences: false)
    guard parts.count == 2, !parts[0].isEmpty, !parts[1].contains(" ") else { return false }
    let domain = parts[1].split(separator: ".", omittingEmptySubsequences: false)
    return domain.count >= 2 && domain.allSatisfy { !$0.isEmpty }
  }

  /// Checks the step shown. A step that holds moves on; the last opens the confirmation.
  func submit() {
    refused = faults(in: step)
    guard refused.isEmpty else { return }
    switch step {
    case .dates: step = .room
    case .room: step = .details
    case .details: confirming = true
    }
  }

  /// The step before, or the screen before from the first step.
  func back() {
    refused = [:]
    switch step {
    case .dates: app.router.back()
    case .room: step = .dates
    case .details: step = .room
    }
  }

  private func clear(_ field: String) {
    refused[field] = nil
  }

  private func refusals(_ order: [String]) -> [PMErrorSummaryError] {
    order.compactMap { id in refused[id].map { PMErrorSummaryError(label: $0, fieldId: id) } }
  }

  // MARK: Confirming

  /// The trip the draft books.
  func trip() -> Trip {
    let start = dates.map { app.clock.days(until: $0.start) } ?? 0
    let roomName = chosenRoom?.name ?? ""
    let count = "\(nights) \(nights == 1 ? "night" : "nights")"
    // The booking is one expense: its total, in Stay, on the day it is booked.
    let spending = [
      Trip.Spending(day: -start, what: "\(stay.name), \(count)", category: "Stay", amountGBP: cost)
    ]
    return Trip(
      id: "", title: subject, stayId: stay.id, status: .confirmed, startInDays: start,
      nights: nights, guests: Int(guests ?? 1), budgetGBP: BookingStore.budget(for: cost),
      items: [
        Trip.Item(
          id: "stay", day: 0, time: stay.checkIn, kind: "stay",
          title: "Check in at \(stay.name)", detail: "\(roomName), \(count)")
      ],
      spending: spending)
  }

  /// A booked trip's budget: twice the booking's total, up to the next hundred pounds.
  static func budget(for cost: Double) -> Double {
    (cost * 2 / 100).rounded(.up) * 100
  }

  /// Adds the trip, says so, and shows it in Trips.
  func confirm() {
    confirming = false
    guard faults(in: .dates).isEmpty, faults(in: .room).isEmpty, faults(in: .details).isEmpty
    else { return }
    app.add(trip())
    app.announce(words.booked)
    app.router.show(.explore)
    app.router.show(.trips)
  }

  // MARK: What each emitted screen is handed

  var datesModel: BookDatesModel {
    BookDatesModel(
      loadStatus: .ready, stay: subject, summary: summary, errors: refusals(["dates"]), dates: dates,
      datesError: refused["dates"], today: app.clock.calendarDate(inDays: 0), guests: guests,
      sleeps: Double(stay.sleeps))
  }

  var datesActions: BookDatesActions {
    BookDatesActions(
      onSubmit: { Editing.end { self.submit() } },
      onDatesChange: {
        self.dates = $0
        self.clear("dates")
      },
      onGuestsChange: { self.guests = $0 })
  }

  var roomModel: BookRoomModel {
    BookRoomModel(
      loadStatus: .ready, stay: subject, summary: summary, errors: refusals(["room"]),
      room: .single(room ?? ""),
      roomOptions: stay.rooms.map { room in
        PMChoiceCardOption(
          value: room.id, label: room.name,
          description: room.extraPerNightGBP > 0
            ? "\(room.description) +\(app.money.text(room.extraPerNightGBP)) \(app.words.explore.perNight)"
            : room.description)
      },
      roomError: refused["room"], extras: extras,
      extraOptions: app.data.extras.map { extra in
        PMCheckboxGroupOption(
          value: extra.id, label: extra.name,
          description: extra.pricePerNightGBP.map {
            "\(app.money.text($0)) \(app.words.explore.perNight)"
          } ?? app.money.text(extra.priceGBP ?? 0))
      })
  }

  var roomActions: BookRoomActions {
    BookRoomActions(
      onSubmit: { Editing.end { self.submit() } },
      onRoomChange: {
        if case .single(let id) = $0 { self.room = id }
        self.clear("room")
      },
      onExtrasChange: { self.extras = $0 },
      onBack: { self.back() })
  }

  var detailsModel: BookDetailsModel {
    BookDetailsModel(
      loadStatus: .ready, stay: subject, summary: summary,
      confirmBody: "\(BookingStore.summaryWords.total) \(totalText). \(words.confirmBody)",
      errors: refusals(["name", "email"]), name: name,
      nameError: refused["name"], email: email, emailError: refused["email"], phone: phone,
      arrival: arrival, notes: notes, confirming: confirming)
  }

  var detailsActions: BookDetailsActions {
    BookDetailsActions(
      onSubmit: { Editing.end { self.submit() } },
      onNameChange: {
        self.name = $0
        self.clear("name")
      },
      onEmailChange: {
        self.email = $0
        self.clear("email")
      },
      onPhoneChange: { self.phone = $0 },
      onArrivalChange: { self.arrival = $0 },
      onNotesChange: { self.notes = $0 },
      onConfirmingChange: { self.confirming = $0 },
      onConfirm: { self.confirm() },
      onBack: { self.back() })
  }
}
