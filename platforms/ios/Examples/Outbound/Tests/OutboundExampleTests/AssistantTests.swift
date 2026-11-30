import Foundation
import XCTest

@testable import OutboundExample

@MainActor
final class AssistantTests: XCTestCase {
  /// A store nothing plays: the test applies each frame itself.
  private func store(_ app: AppModel) -> AssistantStore {
    AssistantStore(app: app, pause: { try? await Task.sleep(for: .seconds(3600)) })
  }

  private func finish(_ store: AssistantStore) {
    while store.streaming { store.advance() }
  }

  func testAChunkedTextJoinsToItself() {
    for turn in Fixture.data.assistant.turns.values {
      XCTAssertEqual(AssistantScript.Turn.chunks(turn.text).joined(), turn.text)
    }
    XCTAssertEqual(
      AssistantScript.Turn.chunks("one two three four\n\nfive"), ["one two three ", "four\n\nfive"])
    XCTAssertEqual(AssistantScript.Turn.chunks(""), [])
  }

  func testASuggestedPromptPlaysItsTurnInOrder() {
    let app = Fixture.app()
    let store = store(app)
    let turn = Fixture.data.assistant.turns["sintra"]!
    store.send("Plan a day trip to Sintra")
    XCTAssertEqual(store.messages.map(\.role), [.user, .assistant])
    XCTAssertTrue(store.streaming)

    // The reasoning arrives first, then the plan, each tool call, the text.
    store.advance()
    XCTAssertEqual(store.messages[1].reasoningStreaming, true)
    XCTAssertTrue(store.messages[1].text.isEmpty)
    while store.messages[1].plan == nil { store.advance() }
    XCTAssertEqual(store.messages[1].reasoning, turn.reasoning)
    XCTAssertFalse(store.messages[1].reasoningStreaming)
    store.advance()
    XCTAssertEqual(store.messages[1].tools.map(\.result), [nil])
    store.advance()
    XCTAssertEqual(store.messages[1].tools.map(\.result), [turn.toolCalls![0].result])
    XCTAssertNil(store.messages[1].approval)

    finish(store)
    let reply = store.messages[1]
    XCTAssertEqual(reply.status, .complete)
    XCTAssertEqual(reply.text, turn.text)
    XCTAssertEqual(reply.tools.count, 2)
    XCTAssertEqual(reply.approval?.title, "Book Pena Palace for two?")
    XCTAssertEqual(reply.sources.count, 2)
    XCTAssertEqual(reply.tripId, "trip-lisbon")
  }

  func testTypedTextGetsTheFallback() {
    let store = store(Fixture.app())
    store.draft = "What is the weather?"
    store.send(store.draft)
    XCTAssertEqual(store.draft, "")
    finish(store)
    XCTAssertEqual(store.messages[1].text, Fixture.data.assistant.turns["fallback"]!.text)
    XCTAssertNil(store.messages[1].approval)
  }

  func testNothingIsSentWhileATurnArrives() {
    let store = store(Fixture.app())
    store.send("My flight is delayed. What changes?")
    store.send("Find dinner near the stay in Kyoto")
    store.send("   ")
    XCTAssertEqual(store.messages.count, 2)
  }

  func testStoppingKeepsWhatArrivedAndNothingMore() {
    let store = store(Fixture.app())
    store.send("Plan a day trip to Sintra")
    // Stop while the second tool call runs.
    while store.messages[1].tools.count < 2 { store.advance() }
    store.stop()
    let reply = store.messages[1]
    XCTAssertEqual(reply.status, .stopped)
    XCTAssertFalse(store.streaming)
    // The call that was running stays, with no answer, and is drawn stopped.
    XCTAssertEqual(reply.tools.map { $0.result == nil }, [false, true])
    XCTAssertTrue(reply.text.isEmpty)
    XCTAssertNil(reply.approval)
    XCTAssertTrue(reply.sources.isEmpty)
    store.advance()
    XCTAssertEqual(store.messages[1], reply)

    // The next prompt plays as usual.
    store.send("My flight is delayed. What changes?")
    finish(store)
    XCTAssertEqual(store.messages.count, 4)
    XCTAssertEqual(store.messages[3].status, .complete)
  }

  func testStoppingMidTextKeepsTheWordsSoFar() {
    let store = store(Fixture.app())
    store.send("My flight is delayed. What changes?")
    while store.messages[1].text.isEmpty { store.advance() }
    store.advance()
    store.stop()
    let text = store.messages[1].text
    XCTAssertFalse(text.isEmpty)
    XCTAssertTrue(Fixture.data.assistant.turns["delay"]!.text.hasPrefix(text))
    XCTAssertLessThan(text.count, Fixture.data.assistant.turns["delay"]!.text.count)
  }

  func testThePlayerStreamsToTheEndOnItsOwn() async {
    let store = AssistantStore(app: Fixture.app(), pause: { await Task.yield() })
    store.send("Find dinner near the stay in Kyoto")
    for _ in 0..<10_000 where store.streaming { await Task.yield() }
    XCTAssertEqual(store.messages[1].status, .complete)
    XCTAssertEqual(store.messages[1].plan?.title, "Dinner near Sanjo")
  }

  func testApprovingBooksIntoTheTripOnce() {
    let app = Fixture.app()
    let store = store(app)
    store.send("Plan a day trip to Sintra")
    finish(store)
    store.approve(1)
    store.approve(1)
    store.decline(1)
    XCTAssertEqual(store.messages[1].decision, .approved)
    let trip = app.trip("trip-lisbon")!
    XCTAssertEqual(trip.items.map(\.id), ["li-1", "li-2", "li-3", "li-4", "li-5", "li-7", "li-6"])
    XCTAssertEqual(trip.spending.count, 7)
    // Bought today, six days before the trip starts.
    XCTAssertEqual(trip.spending[6].day, -6)
    XCTAssertEqual(BudgetFigures(trip).spent, 862)
  }

  func testDecliningBooksNothing() {
    let app = Fixture.app()
    let store = store(app)
    store.send("Plan a day trip to Sintra")
    finish(store)
    store.decline(1)
    store.approve(1)
    XCTAssertEqual(store.messages[1].decision, .declined)
    XCTAssertEqual(app.trip("trip-lisbon")?.items.count, 6)
  }
}
