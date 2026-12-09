// The mailbox's rules: which conversations a folder holds, what a triage act
// changes, how filters sort new mail and where the thread moves after an act.

import Foundation
import XCTest

@testable import SorrelKit

@MainActor
final class MailboxTests: XCTestCase {
  func testFoldersHoldWhatTheyName() {
    let store = Fixture.store()
    let now = Fixture.clock.now
    let all = store.conversations
    let inbox = Mailbox.conversations(all, in: .folder(.inbox), now: now)
    XCTAssertTrue(inbox.allSatisfy { $0.place == .inbox && !Mailbox.isSnoozed($0, now: now) })
    let trash = Mailbox.conversations(all, in: .folder(.trash), now: now)
    XCTAssertTrue(trash.allSatisfy { $0.place == .trash })
    let starred = Mailbox.conversations(all, in: .folder(.starred), now: now)
    XCTAssertFalse(starred.isEmpty)
    XCTAssertTrue(starred.allSatisfy { $0.starred && $0.place != .trash })
    XCTAssertEqual(
      inbox.map { Mailbox.latestAt($0) }, inbox.map { Mailbox.latestAt($0) }.sorted(by: >),
      "a folder is newest first")
  }

  func testAccountFilterNarrowsToOneAddress() {
    let store = Fixture.store()
    let now = Fixture.clock.now
    let work = Mailbox.conversations(
      store.conversations, in: .folder(.inbox), now: now, account: .work)
    let personal = Mailbox.conversations(
      store.conversations, in: .folder(.inbox), now: now, account: .personal)
    XCTAssertTrue(work.allSatisfy { $0.account == .work })
    XCTAssertTrue(personal.allSatisfy { $0.account == .personal })
    let both = Mailbox.conversations(store.conversations, in: .folder(.inbox), now: now)
    XCTAssertFalse(work.isEmpty)
    XCTAssertFalse(personal.isEmpty)
    XCTAssertEqual(work.count + personal.count, both.count)
  }

  func testArchiveAndUndo() throws {
    let store = Fixture.store()
    let id = try XCTUnwrap(
      Mailbox.conversations(store.conversations, in: .folder(.inbox), now: Fixture.clock.now).first
    ).id
    store.triage([id], .move(.archive))
    XCTAssertEqual(store.conversation(id)?.place, .archive)
    XCTAssertTrue(store.canUndo)
    store.undo()
    XCTAssertEqual(store.conversation(id)?.place, .inbox)
    XCTAssertFalse(store.canUndo)
  }

  func testSnoozeTakesItOutOfTheInboxUntilItsTime() throws {
    let store = Fixture.store()
    let now = Fixture.clock.now
    let id = try XCTUnwrap(
      Mailbox.conversations(store.conversations, in: .folder(.inbox), now: now).first
    ).id
    let until = now.addingTimeInterval(3600)
    store.triage([id], .snooze(until))
    XCTAssertFalse(
      Mailbox.conversations(store.conversations, in: .folder(.inbox), now: now).contains {
        $0.id == id
      })
    XCTAssertTrue(
      Mailbox.conversations(store.conversations, in: .folder(.snoozed), now: now).contains {
        $0.id == id
      })
    store.tick(until.addingTimeInterval(1))
    let back = try XCTUnwrap(store.conversation(id))
    XCTAssertNil(back.snoozedUntil)
    XCTAssertEqual(back.returned, true)
  }

  func testLabelsGoOnAndOff() throws {
    let store = Fixture.store()
    let label = try XCTUnwrap(store.labels.first)
    let id = try XCTUnwrap(store.conversations.first { !$0.labels.contains(label.id) }).id
    store.triage([id], .label(label.id, on: true))
    XCTAssertTrue(store.conversation(id)?.labels.contains(label.id) ?? false)
    store.triage([id], .label(label.id, on: false))
    XCTAssertFalse(store.conversation(id)?.labels.contains(label.id) ?? true)
  }

  func testPurgeDeletesForGood() throws {
    let store = Fixture.store()
    let id = try XCTUnwrap(store.conversations.first { $0.place == .trash }).id
    store.purge([id])
    XCTAssertNil(store.conversation(id))
    XCTAssertFalse(store.canUndo)
  }

  func testNeighbourFollowsThePreference() {
    let ids = ["a", "b", "c"]
    XCTAssertEqual(Mailbox.neighbour(ids, of: "b", .next), "c")
    XCTAssertEqual(Mailbox.neighbour(ids, of: "b", .previous), "a")
    XCTAssertEqual(Mailbox.neighbour(ids, of: "c", .next), "b", "the last one falls back")
    XCTAssertNil(Mailbox.neighbour(ids, of: "b", .list))
    XCTAssertNil(Mailbox.neighbour(["a"], of: "a", .next))
  }

  func testFiltersSortTheInboxAndUndo() throws {
    let store = Fixture.store()
    let label = try XCTUnwrap(store.labels.first)
    let target = try XCTUnwrap(
      Mailbox.conversations(store.conversations, in: .folder(.inbox), now: Fixture.clock.now)
        .first { !$0.labels.contains(label.id) })
    let sender = try XCTUnwrap(target.messages.first { $0.state == .received }).from
    store.save(
      MailFilter(
        id: "f-test", name: "Test", field: .from, contains: sender.email, action: .label,
        labelId: label.id, enabled: true))
    let changed = store.runFilters()
    XCTAssertGreaterThan(changed, 0)
    XCTAssertTrue(store.conversation(target.id)?.labels.contains(label.id) ?? false)
    store.undo()
    XCTAssertFalse(store.conversation(target.id)?.labels.contains(label.id) ?? true)
  }

  func testDeletingALabelTakesItOffEverything() throws {
    let store = Fixture.store()
    let label = try XCTUnwrap(store.labels.first)
    store.deleteLabel(label.id)
    XCTAssertNil(store.label(label.id))
    XCTAssertFalse(store.conversations.contains { $0.labels.contains(label.id) })
    XCTAssertFalse(store.filters.contains { $0.labelId == label.id })
  }

  func testMailboxRowsOpenTheirLists() {
    XCTAssertEqual(MailboxRow.view("folder:inbox"), .folder(.inbox))
    XCTAssertEqual(MailboxRow.view("label:l-1"), .label("l-1"))
    XCTAssertNil(MailboxRow.view("nothing"))
  }
}
