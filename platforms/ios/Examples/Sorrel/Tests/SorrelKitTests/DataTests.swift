// The seed as the app reads it: both mailboxes, their counts, the instants
// resolved against the launch, the quotes put back and the out-of-office days.

import Foundation
import XCTest

@testable import SorrelKit

final class DataTests: XCTestCase {
  func testBothMailboxesDecode() throws {
    let maya = try XCTUnwrap(Fixture.file.seed(for: "maya"))
    let theo = try XCTUnwrap(Fixture.file.seed(for: "theo"))
    XCTAssertEqual(Fixture.file.personas.map(\.id), ["maya", "theo"])
    XCTAssertGreaterThan(maya.conversations.count, 300)
    XCTAssertLessThan(theo.conversations.count, 10)
    XCTAssertEqual(maya.drafts.count, 3)
    XCTAssertEqual(maya.arrivals.count, 8)
  }

  func testTheInboxHoldsSixtyAndEighteenUnread() throws {
    let maya = try XCTUnwrap(Fixture.file.seed(for: "maya"))
    let now = Fixture.clock.now
    let inbox = Mailbox.conversations(maya.conversations, in: .folder(.inbox), now: now)
    // Two of the sixty are snoozed, so they wait out of the inbox.
    XCTAssertEqual(maya.conversations.filter { $0.place == .inbox }.count, 60)
    XCTAssertEqual(inbox.count + Mailbox.conversations(maya.conversations, in: .folder(.snoozed), now: now).count, 60)
    XCTAssertEqual(maya.conversations.filter(Mailbox.isUnread).count, 18)
  }

  func testInstantsAreMinutesFromTheLaunch() throws {
    let maya = try XCTUnwrap(Fixture.file.seed(for: "maya"))
    let newest = try XCTUnwrap(maya.conversations.map(Mailbox.latestAt).max())
    XCTAssertLessThan(newest, Fixture.clock.now)
    XCTAssertGreaterThan(newest, Fixture.clock.now.addingTimeInterval(-86_400))
  }

  func testEachMessageAfterTheFirstQuotesTheOneBefore() throws {
    let maya = try XCTUnwrap(Fixture.file.seed(for: "maya"))
    let thread = try XCTUnwrap(maya.conversations.first { $0.id == "c-kitchen-drawings" })
    XCTAssertNil(thread.messages[0].quoted)
    XCTAssertEqual(thread.messages[1].quoted?.from, thread.messages[0].from)
    XCTAssertEqual(thread.messages[1].quoted?.body, thread.messages[0].body)
  }

  func testTheOutOfOfficeNamesItsDays() throws {
    let away = try XCTUnwrap(Fixture.file.seed(for: "maya")).preferences.outOfOffice
    XCTAssertFalse(away.on)
    XCTAssertEqual(away.start, Fixture.clock.day(5))
    XCTAssertEqual(away.end, Fixture.clock.day(9))
    XCTAssertEqual(away.subject, "Away until Mon 21 Dec")
    XCTAssertTrue(away.message.contains("away from Mon 14 Dec to Fri 18 Dec"))
    XCTAssertFalse(away.message.contains("{"))
  }

  func testPicturesNameTheirDrawings() throws {
    let maya = try XCTUnwrap(Fixture.file.seed(for: "maya"))
    let pictures = maya.conversations.flatMap(\.messages).flatMap(\.attachments)
      .filter { $0.kind == .picture }
    XCTAssertFalse(pictures.isEmpty)
    XCTAssertTrue(pictures.allSatisfy { $0.art != nil && $0.alt != nil })
  }

  func testPlainTextKeepsBlocksAndBreaks() {
    let document = RichText.document("Hi Dana,\n\nThe plan is attached.\nThanks")
    XCTAssertEqual(RichText.plainText(document), "Hi Dana,\n\nThe plan is attached.\nThanks")
    XCTAssertEqual(RichText.excerpt(document, length: 20), "Hi Dana, The plan…")
  }
}
