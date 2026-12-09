// Writing and sending: a reply's people and subject, what stops a send, the
// undo window, a scheduled send, and a correspondent's answer.

import Foundation
import XCTest

@testable import SorrelKit

@MainActor
final class ComposeTests: XCTestCase {
  func testAddresses() {
    XCTAssertTrue(Compose.isAddress("dana@example.com"))
    XCTAssertTrue(Compose.isAddress("  dana@example.com "))
    XCTAssertFalse(Compose.isAddress("dana"))
    XCTAssertFalse(Compose.isAddress("dana@example"))
  }

  func testSubjects() {
    XCTAssertEqual(Compose.subject("Plans", for: .reply), "Re: Plans")
    XCTAssertEqual(Compose.subject("Re: Plans", for: .reply), "Re: Plans")
    XCTAssertEqual(Compose.subject("Plans", for: .forward), "Fwd: Plans")
  }

  func testAReplyAnswersTheSender() throws {
    let store = Fixture.store()
    let conversation = try XCTUnwrap(
      store.conversations.first { $0.messages.last?.state == .received })
    let draft = store.answer(conversation, mode: .reply)
    XCTAssertEqual(draft.to.map(\.email), [conversation.messages.last?.from.email])
    XCTAssertEqual(draft.conversationId, conversation.id)
    XCTAssertEqual(store.answer(conversation, mode: .reply).id, draft.id, "one draft a conversation")
  }

  func testSendNeedsSomeoneAndASubject() {
    let store = Fixture.store()
    var draft = store.compose()
    XCTAssertEqual(store.send(draft), .noRecipient)
    draft.to = [Party(name: "Dana", email: "dana@example.com")]
    XCTAssertEqual(store.send(draft), .noSubject)
  }

  func testUndoSendBringsTheDraftBack() throws {
    let store = Fixture.store()
    var draft = store.compose()
    draft.to = [Party(name: "Dana", email: "dana@example.com")]
    draft.subject = "Lunch"
    draft.body = RichText.document("Thursday?")
    XCTAssertNil(store.send(draft))
    XCTAssertNil(store.draft(draft.id))
    let sending = try XCTUnwrap(store.conversations.first { $0.id == "c-\(draft.id)" })
    XCTAssertEqual(sending.messages.last?.state, .sending)
    let back = try XCTUnwrap(store.unsend("m-\(draft.id)"))
    XCTAssertEqual(back.subject, "Lunch")
    XCTAssertNotNil(store.draft(draft.id))
    XCTAssertNil(store.conversations.first { $0.id == "c-\(draft.id)" })
  }

  func testDeliverSendsAndASentMessageCannotBeTakenBack() throws {
    let store = Fixture.store()
    var draft = store.compose()
    draft.to = [Party(name: "Dana", email: "dana@example.com")]
    draft.subject = "Lunch"
    store.send(draft)
    store.deliver("m-\(draft.id)")
    let sent = try XCTUnwrap(store.conversations.first { $0.id == "c-\(draft.id)" })
    XCTAssertEqual(sent.messages.last?.state, .sent)
    XCTAssertNil(store.unsend("m-\(draft.id)"))
  }

  func testAScheduledMessageLeavesWhenItsTimeComes() throws {
    let store = Fixture.store()
    var draft = store.compose()
    draft.to = [Party(name: "Dana", email: "dana@example.com")]
    draft.subject = "Later"
    let at = Fixture.clock.now.addingTimeInterval(7200)
    store.send(draft, at: at)
    let held = try XCTUnwrap(store.conversations.first { $0.id == "c-\(draft.id)" })
    XCTAssertEqual(held.messages.last?.state, .scheduled)
    XCTAssertTrue(
      Mailbox.conversations(store.conversations, in: .folder(.scheduled), now: Fixture.clock.now)
        .contains { $0.id == held.id })
    store.tick(at.addingTimeInterval(1))
    XCTAssertEqual(store.conversation(held.id)?.messages.last?.state, .sent)
  }

  func testAContactAnswers() async throws {
    let store = Fixture.store()
    let contact = try XCTUnwrap(store.contacts.first)
    var draft = store.compose(to: [Party(name: contact.name, email: contact.email)])
    draft.subject = "A question"
    store.send(draft)
    store.deliver("m-\(draft.id)")
    // Pace.none answers at once, on the next turn of the main actor.
    for _ in 0..<20 where (store.conversation("c-\(draft.id)")?.messages.count ?? 0) < 2 {
      await Task.yield()
    }
    let answered = try XCTUnwrap(store.conversation("c-\(draft.id)"))
    XCTAssertEqual(answered.messages.count, 2)
    XCTAssertEqual(answered.messages.last?.from.email, contact.email)
    XCTAssertEqual(answered.place, .inbox)
  }

  func testBlankDraftsAreUsedAgain() {
    let store = Fixture.store()
    let first = store.compose()
    XCTAssertEqual(store.compose().id, first.id)
  }

  func testPresetsAreStillToCome() {
    let clock = Fixture.clock
    let presets = When.presets(clock)
    XCTAssertFalse(presets.isEmpty)
    XCTAssertTrue(presets.allSatisfy { $0.at > clock.now })
    XCTAssertNil(When.moment(clock.calendarDate(clock.day(-1)), nil, clock: clock))
  }
}
