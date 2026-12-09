// The app around the store: the router's stacks, what a launch option opens,
// and the words a triage act says.

import Foundation
import PolymorphTokens
import PolymorphUI
import XCTest

@testable import SorrelKit

@MainActor
final class AppTests: XCTestCase {
  func testTheRouterPushesAndPops() {
    let router = Router()
    router.home()
    XCTAssertEqual(router.stack(.mail), [.view(.folder(.inbox))])
    router.open(.thread("c-1"))
    XCTAssertEqual(router.depth(of: .mail), 2)
    router.replaceTop(with: .thread("c-2"))
    XCTAssertEqual(router.stack(.mail).last, .thread("c-2"))
    router.pushed(0, on: .mail).wrappedValue = nil
    XCTAssertEqual(router.stack(.mail), [], "the system's Back to the first screen pops them all")
  }

  func testARowsMenuNamesEachPlaceOnce() throws {
    let store = MailStore(file: Fixture.file, clock: Fixture.clock, storage: nil, pace: .none)
    store.signIn("maya")
    let app = AppModel(store: store)
    let words = app.words.mail
    func labels(_ place: Place) throws -> [String] {
      let held = try XCTUnwrap(store.conversations.first { $0.place == place })
      return app.triageEntries([held]).compactMap {
        if case .item(let item) = $0 { return item.label }
        return nil
      }
    }
    let inInbox = try labels(.inbox)
    XCTAssertEqual(inInbox.filter { $0 == words.archive }.count, 1)
    XCTAssertFalse(inInbox.contains(words.toInbox))
    let inTrash = try labels(.trash)
    XCTAssertTrue(inTrash.contains(words.toInbox))
    XCTAssertTrue(inTrash.contains(words.archive))
    XCTAssertTrue(inTrash.contains(words.forever))
  }

  func testALaunchOpensANamedScreenSignedIn() {
    let store = MailStore(file: Fixture.file, clock: Fixture.clock, storage: nil, pace: .none)
    let app = AppModel(store: store)
    LaunchOptions(screen: "thread").apply(to: app)
    XCTAssertTrue(store.signedIn)
    XCTAssertEqual(app.router.tab, .mail)
    guard case .thread = app.router.stack(.mail).last else { return XCTFail("no thread opened") }
  }

  func testALaunchWithNoScreenIsSignedOut() {
    let store = MailStore(file: Fixture.file, clock: Fixture.clock, storage: nil, pace: .none)
    let app = AppModel(store: store)
    LaunchOptions().apply(to: app)
    XCTAssertFalse(store.signedIn)
  }

  func testTriageSaysWhatItDidAndOffersUndo() throws {
    let store = Fixture.store()
    let app = AppModel(store: store)
    let id = try XCTUnwrap(store.conversations.first { $0.place == .inbox }).id
    app.triage([id], .move(.archive))
    XCTAssertEqual(app.notice?.title, "Archived")
    XCTAssertEqual(app.notice?.action?.label, "Undo")
    app.notice?.action?.onClick()
    XCTAssertEqual(store.conversation(id)?.place, .inbox)
  }

  func testTheThemeFollowsThePairing() {
    let store = Fixture.store()
    let app = AppModel(store: store)
    let other = PMTheme.catalogue.first { AppModel.key($0) != AppModel.key(.default) }
    store.pairing = other.map(AppModel.key) ?? ""
    XCTAssertEqual(AppModel.key(app.theme), store.pairing)
  }
}
