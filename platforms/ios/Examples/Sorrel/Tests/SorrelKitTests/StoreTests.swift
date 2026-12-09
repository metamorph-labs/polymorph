// The store across sittings: what is kept when the app closes, signing in as
// the same or another account, a reset, arrivals, the out-of-office reply,
// contacts and searches.

import Foundation
import XCTest

@testable import SorrelKit

@MainActor
final class StoreTests: XCTestCase {
  func testTheMailboxIsKeptAcrossLaunches() throws {
    let file = Fixture.temporaryFile()
    let first = Fixture.store(storage: file)
    let id = try XCTUnwrap(first.conversations.first { $0.place == .inbox }).id
    first.triage([id], .move(.archive))
    first.pairing = "journal_umber"
    first.mode = .dark
    first.flush()

    let second = MailStore(file: Fixture.file, clock: Fixture.clock, storage: file, pace: .none)
    XCTAssertTrue(second.signedIn)
    XCTAssertEqual(second.conversation(id)?.place, .archive)
    XCTAssertEqual(second.pairing, "journal_umber")
    XCTAssertEqual(second.mode, .dark)
  }

  func testForgettingStartsFromTheFirstLaunchsLook() {
    let store = Fixture.store(storage: Fixture.temporaryFile())
    store.pairing = "journal_umber"
    store.mode = .dark
    store.forget()
    XCTAssertFalse(store.signedIn)
    XCTAssertEqual(store.pairing, MailStore.firstPairing)
    XCTAssertEqual(store.mode, .system)
  }

  func testAMessageInItsUndoWindowHasLeftAfterARelaunch() throws {
    let file = Fixture.temporaryFile()
    let first = MailStore(
      file: Fixture.file, clock: Fixture.clock, storage: file,
      pace: Pace(
        loadSeconds: 0, replySeconds: 0, arrivalSeconds: 0, tickSeconds: 0, undoSeconds: 600))
    first.signIn("maya")
    var draft = first.compose()
    draft.to = [Party(name: "Dana", email: "dana@example.com")]
    draft.subject = "Kept"
    first.send(draft)
    first.flush()
    let second = MailStore(file: Fixture.file, clock: Fixture.clock, storage: file, pace: .none)
    XCTAssertEqual(second.conversation("c-\(draft.id)")?.messages.last?.state, .sent)
  }

  func testSigningInAgainResumesAndAnotherAccountStartsFresh() throws {
    let store = Fixture.store()
    let id = try XCTUnwrap(store.conversations.first { $0.place == .inbox }).id
    store.triage([id], .move(.trash))
    store.signOut()
    store.signIn("maya")
    XCTAssertEqual(store.conversation(id)?.place, .trash)
    store.signOut()
    store.signIn("theo")
    XCTAssertEqual(store.conversations.count, 3)
    XCTAssertEqual(store.persona?.id, "theo")
  }

  func testResetPutsTheSeedBackAndKeepsTheLook() throws {
    let store = Fixture.store()
    store.pairing = "journal_umber"
    let id = try XCTUnwrap(store.conversations.first).id
    store.purge([id])
    store.reset()
    XCTAssertNotNil(store.conversation(id))
    XCTAssertEqual(store.pairing, "journal_umber")
  }

  func testArrivalsComeInOrder() throws {
    let store = Fixture.store()
    let waiting = store.arrivals.count
    let next = try XCTUnwrap(store.arrivals.first)
    var told: [Happening] = []
    store.onHappening = { told.append($0) }
    XCTAssertTrue(store.fetchNext())
    XCTAssertEqual(store.arrivals.count, waiting - 1)
    guard case .arrived(let id, let from) = told.first else { return XCTFail("nothing was told") }
    XCTAssertEqual(from, next.from.name)
    XCTAssertTrue(store.conversation(id).map(Mailbox.isUnread) ?? false)
  }

  func testTheOutOfOfficeReplyAnswersOnce() throws {
    let store = Fixture.store()
    store.update {
      $0.outOfOffice.on = true
      $0.outOfOffice.start = Fixture.clock.day(-1)
      $0.outOfOffice.end = Fixture.clock.day(3)
    }
    XCTAssertTrue(store.isAway)
    var arrived: String?
    store.onHappening = { if case .arrived(let id, _) = $0 { arrived = id } }
    store.fetchNext()
    let conversation = try XCTUnwrap(arrived.flatMap(store.conversation))
    XCTAssertEqual(conversation.messages.filter { $0.id.hasSuffix("-away") }.count, 1)
  }

  func testDeletingAContactCanBeUndone() throws {
    let store = Fixture.store()
    let contact = try XCTUnwrap(store.contacts.first)
    store.deleteContact(contact.id)
    XCTAssertNil(store.contact(contact.id))
    store.undo()
    XCTAssertNotNil(store.contact(contact.id))
  }

  func testRecentSearchesKeepTheNewestSix() {
    let store = Fixture.store()
    for query in ["a", "b", "c", "d", "e", "f", "g", "B"] { store.searched(query) }
    XCTAssertEqual(store.recentSearches, ["B", "g", "f", "e", "d", "c"])
    store.clearSearches()
    XCTAssertEqual(store.recentSearches, [])
  }

  func testSearchFindsEveryWord() throws {
    let store = Fixture.store()
    let hits = Search.search(
      store.conversations, query: "kitchen", filters: SearchFilters(), clock: Fixture.clock)
    XCTAssertFalse(hits.isEmpty)
    XCTAssertTrue(hits.allSatisfy { $0.conversation.place != .trash })
    let none = Search.search(
      store.conversations, query: "kitchen zzzqqq", filters: SearchFilters(), clock: Fixture.clock)
    XCTAssertTrue(none.isEmpty)
    let filtered = Search.search(
      store.conversations, query: "", filters: SearchFilters(attachment: true), clock: Fixture.clock)
    XCTAssertTrue(filtered.allSatisfy { Mailbox.hasAttachments($0.conversation) })
  }
}
