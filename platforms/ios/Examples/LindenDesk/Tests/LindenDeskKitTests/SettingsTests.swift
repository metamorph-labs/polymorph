// Settings, the PIN, the lock and the More tab: what each PIN form refuses,
// what resetting the demo data and signing out keep and forget, and which
// places each role finds past the tab bar.

import Foundation
import PolymorphTokens
import PolymorphUI
import XCTest

@testable import LindenDeskKit

@MainActor
final class SettingsTests: XCTestCase {
  /// A Wednesday morning in December, when the clinics keep Greenwich time.
  private static let at = ISO8601DateFormatter().date(from: "2026-12-09T10:10:00Z")!

  private func desk(_ account: String? = "priya") -> Desk {
    let at = Self.at
    let desk = Desk(file: nil, clock: { at }, loadDelay: .zero)
    if let account { desk.signIn(account) }
    return desk
  }

  func testANewPinIsFourToSixDigitsNotTheOneHeldAndNotOneDigitRepeated() {
    let words = Words.settings.pinDialog.self
    let held = Desk.seededPin
    XCTAssertEqual(PinCheck.next("", held: held), words.nextRequired)
    XCTAssertEqual(PinCheck.next("135", held: held), words.nextShape)
    XCTAssertEqual(PinCheck.next("1357913", held: held), words.nextShape)
    XCTAssertEqual(PinCheck.next("13a7", held: held), words.nextShape)
    XCTAssertEqual(PinCheck.next("13 57", held: held), words.nextShape)
    XCTAssertEqual(PinCheck.next("١٣٥٧", held: held), words.nextShape)
    XCTAssertEqual(PinCheck.next(held, held: held), words.nextSame)
    XCTAssertEqual(PinCheck.next("0000", held: held), words.nextWeak)
    XCTAssertEqual(PinCheck.next("777777", held: held), words.nextWeak)
    XCTAssertNil(PinCheck.next("1357", held: held))
    XCTAssertNil(PinCheck.next("135790", held: held))

    XCTAssertEqual(PinCheck.current("", held: held), words.currentRequired)
    XCTAssertEqual(PinCheck.current("1111", held: held), words.currentWrong)
    XCTAssertNil(PinCheck.current(held, held: held))

    XCTAssertEqual(PinCheck.again("", next: "1357"), words.againRequired)
    XCTAssertEqual(PinCheck.again("1358", next: "1357"), words.againDiffers)
    XCTAssertNil(PinCheck.again("1357", next: "1357"))
  }

  func testAnEmptyPinFormRefusesEveryField() {
    let words = Words.settings.pinDialog.self
    let refusals = PinChange().refusals(held: Desk.seededPin)
    XCTAssertEqual(
      refusals,
      PinChange.Refusals(
        current: words.currentRequired, next: words.nextRequired, again: words.againRequired))
    XCTAssertFalse(refusals.none)
  }

  func testChangingThePinKeepsItForThePersonAlone() {
    let desk = desk()
    XCTAssertTrue(desk.holdsSeededPin)
    XCTAssertFalse(desk.changePin(PinChange(current: "1111", next: "1357", again: "1357")))
    XCTAssertFalse(desk.changePin(PinChange(current: Desk.seededPin, next: "1357", again: "1358")))
    XCTAssertEqual(desk.heldPin, Desk.seededPin)
    XCTAssertNil(desk.notice)

    XCTAssertTrue(desk.changePin(PinChange(current: Desk.seededPin, next: "1357", again: "1357")))
    XCTAssertEqual(desk.pin(of: "priya"), "1357")
    XCTAssertEqual(desk.pin(of: "helen"), Desk.seededPin)
    XCTAssertFalse(desk.holdsSeededPin)
    XCTAssertEqual(desk.notice?.title, Words.settings.pinDialog.saved)
    XCTAssertEqual(desk.storedState().pins["priya"], "1357")
  }

  func testTheLockOpensOnlyForThePersonsOwnPin() {
    let desk = desk()
    desk.changePin(PinChange(current: Desk.seededPin, next: "1357", again: "1357"))
    desk.lock()
    XCTAssertTrue(desk.locked)
    XCTAssertNil(desk.notice)
    XCTAssertEqual(PinCheck.unlock("", held: desk.heldPin), Words.lock.required)
    XCTAssertEqual(PinCheck.unlock(Desk.seededPin, held: desk.heldPin), Words.lock.wrong)

    XCTAssertFalse(desk.tryUnlock(""))
    XCTAssertFalse(desk.tryUnlock(Desk.seededPin))
    XCTAssertTrue(desk.locked)
    XCTAssertTrue(desk.tryUnlock("1357"))
    XCTAssertFalse(desk.locked)
    XCTAssertEqual(desk.me?.id, "priya")
    XCTAssertEqual(desk.notice?.title, Words.lock.unlocked)
  }

  func testResettingTheDemoDataKeepsTheSettingsThePinsAndWhoIsSignedIn() {
    let desk = desk()
    let seeded = desk.patients.count
    desk.setPrefs {
      $0.density = .compact
      $0.region = .us
      $0.clock = .twentyFour
      $0.weekStart = .saturday
      $0.clinicId = "mill"
    }
    desk.wear("terminal_petrol")
    desk.choose(.dark)
    desk.changePin(PinChange(current: Desk.seededPin, next: "1357", again: "1357"))
    let prefs = desk.prefs
    desk.update { desk.remove(patient: desk.patients[0].id) }
    XCTAssertEqual(desk.patients.count, seeded - 1)
    desk.router.show(.more, [.settings])

    desk.resetDemo()
    XCTAssertEqual(desk.patients.count, seeded)
    XCTAssertEqual(desk.prefs, prefs)
    XCTAssertEqual(desk.pairing, "terminal_petrol")
    XCTAssertEqual(desk.mode, .dark)
    XCTAssertEqual(desk.pin(of: "priya"), "1357")
    XCTAssertEqual(desk.me?.id, "priya")
    XCTAssertEqual(desk.router.tab, .today)
    XCTAssertEqual(desk.notice?.title, Words.settings.resetDone)
  }

  func testSigningOutForgetsWhoWasSignedInAndWhereTheyWere() {
    let desk = desk()
    desk.setPrefs { $0.region = .us }
    desk.router.show(.more, [.settings])
    desk.router.present(.pin)
    desk.signOut()
    XCTAssertNil(desk.me)
    XCTAssertFalse(desk.locked)
    XCTAssertNil(desk.router.sheet)
    XCTAssertTrue(desk.router.stack(.more).isEmpty)
    XCTAssertEqual(desk.router.tab, .today)
    XCTAssertEqual(desk.prefs.region, .us)
  }

  func testMoreListsThePlacesEachRoleHas() {
    let ids = { (account: String) in self.desk(account).moreItems.map(\.id) }
    XCTAssertEqual(ids("priya"), ["rota", "clinics", "settings"])
    XCTAssertEqual(ids("tomas"), ["rota", "settings"])
    XCTAssertEqual(ids("helen"), ["rota", "clinics", "insights", "settings"])
    XCTAssertEqual(desk("tomas").moreItems.first?.description, Words.more.ownRota)
    XCTAssertEqual(desk("helen").moreItems.first?.description, Words.more.rota)

    let priya = desk()
    priya.router.show(.more)
    priya.openMore("insights")
    XCTAssertTrue(priya.router.stack(.more).isEmpty)
    priya.openMore("clinics")
    XCTAssertEqual(priya.router.stack(.more), [.clinics])

    let tomas = desk("tomas")
    tomas.router.show(.more)
    tomas.openMore("clinics")
    XCTAssertTrue(tomas.router.stack(.more).isEmpty)
  }

  func testTheAccountCardSaysWhatThePersonDoesAndWhere() {
    let desk = desk()
    let line = { (id: String) in desk.accountLine(desk.person(id)!) }
    XCTAssertEqual(line("priya"), "Front desk · Harbour Street")
    XCTAssertEqual(line("tomas"), "GP · Harbour Street and Mill Lane")
    XCTAssertEqual(line("helen"), "Practice manager · \(Words.common.allClinics)")
    XCTAssertEqual(Format.untitled("Dr Tomas Adeyemi"), "Tomas Adeyemi")
    XCTAssertEqual(Format.untitled("Priya Raman"), "Priya Raman")
  }

  func testThemeModeAndDensityApplyAtOnceAndAreKept() {
    let desk = desk()
    let labels = SettingsOptions.pairings.compactMap { entry -> String? in
      if case .option(let option) = entry { return "\(option.value)=\(option.label)" }
      return nil
    }
    XCTAssertEqual(labels.count, PMTheme.catalogue.count)
    XCTAssertTrue(labels.contains("dew_verdigris=Dew, verdigris"))
    XCTAssertEqual(desk.pairing, "dew_verdigris")

    desk.wear("nowhere_none")
    XCTAssertEqual(desk.pairing, "dew_verdigris")
    desk.wear("terminal_petrol")
    XCTAssertEqual(Desk.key(desk.theme), "terminal_petrol")
    desk.choose(.light)
    desk.setPrefs { $0.density = .comfortable }

    let stored = desk.storedState()
    XCTAssertEqual(stored.pairing, "terminal_petrol")
    XCTAssertEqual(stored.mode, .light)
    XCTAssertEqual(stored.prefs.density, .comfortable)
  }

  func testTheTourStartsAgainOnToday() {
    let desk = desk("helen")
    desk.toured(true)
    desk.router.show(.more, [.settings])
    desk.takeTourAgain()
    XCTAssertFalse(desk.hasToured)
    XCTAssertEqual(desk.router.tab, .today)
    XCTAssertTrue(desk.router.stack(.today).isEmpty)
  }

  func testAPageARoleLacksSaysWhoItIsKeptFor() {
    XCTAssertEqual(
      NotYours.body(Words.nav.insights), Words.shell.notYoursBody(Words.shell.notYoursManage))
    XCTAssertEqual(
      NotYours.body(Words.nav.clinics), Words.shell.notYoursBody(Words.shell.notYoursDesk))
    XCTAssertEqual(
      NotYours.body(Words.nav.waitlist), Words.shell.notYoursBody(Words.shell.notYoursDesk))
  }
}
