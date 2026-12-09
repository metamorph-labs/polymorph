// What Settings, the PIN sheet, the lock and the More tab do to the desk, and
// the checks the two PIN forms make (`apps/scheduler/src/screens/SettingsPage.tsx`
// and `LockPage.tsx`). Every choice in Settings applies at once and is kept.

import Foundation
import PolymorphTokens
import PolymorphUI

/// Why a PIN is refused, in the words a form shows at the field, or `nil`.
enum PinCheck {
  /// The lock's one field: the person's own PIN.
  static func unlock(_ pin: String, held: String) -> String? {
    if pin.isEmpty { return Words.lock.required }
    return pin == held ? nil : Words.lock.wrong
  }

  static func current(_ pin: String, held: String) -> String? {
    let words = Words.settings.pinDialog.self
    if pin.isEmpty { return words.currentRequired }
    return pin == held ? nil : words.currentWrong
  }

  /// A new PIN: four to six digits, not the one held, and not one digit repeated.
  static func next(_ next: String, held: String) -> String? {
    let words = Words.settings.pinDialog.self
    if next.isEmpty { return words.nextRequired }
    guard (4...6).contains(next.count), next.allSatisfy({ ("0"..."9").contains($0) }) else {
      return words.nextShape
    }
    if next == held { return words.nextSame }
    if Set(next).count == 1 { return words.nextWeak }
    return nil
  }

  static func again(_ again: String, next: String) -> String? {
    let words = Words.settings.pinDialog.self
    if again.isEmpty { return words.againRequired }
    return again == next ? nil : words.againDiffers
  }
}

/// The PIN sheet's three fields as they are typed.
struct PinChange: Equatable, Sendable {
  var current = ""
  var next = ""
  var again = ""

  /// What each field refuses, against the PIN held now.
  struct Refusals: Equatable, Sendable {
    var current: String?
    var next: String?
    var again: String?

    var none: Bool { current == nil && next == nil && again == nil }
  }

  func refusals(held: String) -> Refusals {
    Refusals(
      current: PinCheck.current(current, held: held),
      next: PinCheck.next(next, held: held),
      again: PinCheck.again(again, next: next))
  }
}

/// One of the places the More tab lists.
struct MoreItem: Hashable, Sendable {
  /// The destination's name, which `MoreList.destination(_:)` reads back.
  var id: String
  var title: String
  var description: String
  var icon: PMIconRole
}

/// The places past the tab bar, for a role: the rota for everyone, the clinics
/// for the desk's work, Insights for the manager's, and Settings.
enum MoreList {
  static func destinations(_ rights: Rights) -> [Destination] {
    [.rota] + (rights.desk ? [.clinics] : []) + (rights.manage ? [.insights] : []) + [.settings]
  }

  static func id(_ destination: Destination) -> String { "\(destination)" }

  /// The destination an item names, when the role has it.
  static func destination(_ id: String, _ rights: Rights) -> Destination? {
    destinations(rights).first { Self.id($0) == id }
  }

  /// The items for a role. A practitioner's rota is their own shifts.
  static func items(_ rights: Rights, practitioner: Bool) -> [MoreItem] {
    destinations(rights).compactMap { destination in
      switch destination {
      case .rota:
        MoreItem(
          id: id(destination), title: Words.nav.rota,
          description: practitioner ? Words.more.ownRota : Words.more.rota, icon: .table)
      case .clinics:
        MoreItem(
          id: id(destination), title: Words.nav.clinics, description: Words.more.clinics,
          icon: .location)
      case .insights:
        MoreItem(
          id: id(destination), title: Words.nav.insights, description: Words.more.insights,
          icon: .ledger)
      case .settings:
        MoreItem(
          id: id(destination), title: Words.nav.settings, description: Words.more.settings,
          icon: .settings)
      default: nil
      }
    }
  }
}

extension Format {
  /// A name without its title, which an Avatar draws initials from: "Tomas Adeyemi".
  static func untitled(_ name: String) -> String {
    name.split(separator: " ").filter { $0 != "Dr" }.joined(separator: " ")
  }
}

extension Desk {
  /// The PIN the person signed in holds now.
  var heldPin: String { accountId.map(pin(of:)) ?? Self.seededPin }

  /// Whether the person still holds the PIN every account starts with, which
  /// the lock and the PIN sheet say, because this is a demonstration.
  var holdsSeededPin: Bool { heldPin == Self.seededPin }

  /// What a person does, as the account card in More and Settings writes it:
  /// a practitioner's title, else their role.
  func roleName(_ person: Staff) -> String {
    person.role == .practitioner ? person.title : Words.role(person.role)
  }

  /// The clinics a person works at: "All clinics", or their names.
  func clinicsLine(_ person: Staff) -> String {
    if Set(person.clinicIds) == Set(clinics.map(\.id)) { return Words.common.allClinics }
    let names = person.clinicIds.compactMap { clinic($0)?.name }
    guard let last = names.last, names.count > 1 else { return names.first ?? Words.common.clinic }
    return Words.settings.clinicList(names.dropLast().joined(separator: ", "), last)
  }

  /// The account card's line: what the person does, and where.
  func accountLine(_ person: Staff) -> String {
    Words.settings.accountLine(roleName(person), clinicsLine(person))
  }

  /// The places the More tab lists for the person signed in.
  var moreItems: [MoreItem] {
    MoreList.items(can, practitioner: me?.role == .practitioner)
  }

  /// Opens a place the More tab lists.
  func openMore(_ id: String) {
    guard let destination = MoreList.destination(id, can) else { return }
    router.open(destination)
  }

  /// Wears one of the catalogue's pairings, by its `system_palette`, and keeps it.
  func wear(_ key: String) {
    guard PMTheme.catalogue.contains(where: { Self.key($0) == key }) else { return }
    pairing = key
    save()
  }

  func choose(_ mode: Mode) {
    self.mode = mode
    save()
  }

  /// Changes the PIN when no field refuses, and says so.
  @discardableResult
  func changePin(_ form: PinChange) -> Bool {
    guard form.refusals(held: heldPin).none else { return false }
    setPin(form.next)
    announce(Words.settings.pinDialog.saved)
    return true
  }

  /// Unlocks the desk when the PIN is the person's, and says so.
  @discardableResult
  func tryUnlock(_ pin: String) -> Bool {
    guard PinCheck.unlock(pin, held: heldPin) == nil, unlock(pin) else { return false }
    announce(Words.lock.unlocked)
    return true
  }

  /// Builds the seed again, keeping the settings and the PINs, and says so on Today.
  func resetDemo() {
    reset()
    announce(Words.settings.resetDone)
  }

  /// The tour starts again on Today.
  func takeTourAgain() {
    toured(false)
    router.show(.today)
  }
}
