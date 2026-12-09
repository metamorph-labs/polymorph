// The seed, the turn a prompt picks, the revisions, the search and the sheets:
// the logic that needs no store.

import Foundation
import XCTest

@testable import UnderstoryKit

final class LogicTests: XCTestCase {
  private let seed = Fixture.seed
  private let now = Fixture.now

  func testTheSeedIsTheWebs() {
    let workspace = seed.workspace
    XCTAssertEqual(workspace.projects.map(\.id), ["night-buses", "cold-chain", "onboarding"])
    XCTAssertEqual(workspace.sources.count, 20)
    XCTAssertEqual(workspace.conversations.count, 12)
    XCTAssertEqual(workspace.artifacts.count, 17)
    XCTAssertEqual(
      Set(workspace.artifacts.map(\.kind)), [.document, .code, .table, .chart, .screen])
    XCTAssertEqual(seed.people.map(\.id), ["imani", "rafael", "noor"])
    XCTAssertEqual(seed.accounts.first { $0.personId == "rafael" }?.preferences.tone, .formal)
    XCTAssertEqual(seed.playbooks.count, 3)
    XCTAssertTrue(workspace.sources.contains { $0.fails })
    // Every instant is in the past, and the words are a phone's.
    XCTAssertTrue(
      workspace.conversations.allSatisfy { conversation in
        conversation.updatedAt <= now && conversation.messages.allSatisfy { $0.at <= now }
      })
    XCTAssertFalse(Fixture.seedText.contains("browser"))
    // Every conversation reads to its leaf, and every reply is finished.
    for conversation in workspace.conversations {
      XCTAssertFalse(Tree.thread(conversation).isEmpty, conversation.id)
      XCTAssertFalse(conversation.messages.contains { $0.status.running }, conversation.id)
    }
  }

  func testAPromptPicksItsTurnByItsWords() {
    let project = seed.workspace.projects[0]
    func intent(_ prompt: String, open: Artifact? = nil) -> Intent {
      Library.intentOf(
        Ask(
          prompt: prompt, project: project, sources: seed.workspace.sourcesOf(project.id),
          playbook: seed.playbooks.first,
          preferences: Preferences(), open: open))
    }
    XCTAssertEqual(intent("Draft a brief for the council from these sources"), .brief)
    XCTAssertEqual(intent("What do the sources say riders want most?"), .summary)
    XCTAssertEqual(intent("Compare the three fare options in a table"), .table)
    XCTAssertEqual(intent("Chart boardings by hour of the night"), .chart)
    XCTAssertEqual(intent("Send a summary to the team"), .send)
    XCTAssertEqual(intent("Look up the latest news"), .fetch)
    XCTAssertEqual(intent("What can you do?"), .help)
    XCTAssertEqual(intent("lighting at stops"), .search)
    XCTAssertEqual(intent("Make it shorter", open: seed.workspace.artifacts[0]), .change)
  }

  func testRevisionsChangeEachKind() throws {
    func revise(_ kind: ArtifactKind, _ prompt: String) throws -> Revision? {
      let artifact = try XCTUnwrap(seed.workspace.artifacts.first { $0.kind == kind })
      return Revise.revise(
        artifact, from: try XCTUnwrap(artifact.latest), prompt: prompt,
        playbook: seed.playbooks.first { $0.projectId == artifact.projectId })
    }
    XCTAssertNotNil(try revise(.chart, "Switch it to lines"))
    XCTAssertNotNil(try revise(.table, "Add a total row"))
    XCTAssertNotNil(try revise(.code, "Add a test"))
    let screen = try XCTUnwrap(try revise(.screen, "Add a rating"))
    XCTAssertTrue(screen.text.contains("\"component\": \"Rating\""))
    XCTAssertTrue(Revise.shorten("# T\n\nOne. Two. Three.\n").contains("One."))
  }

  func testASearchFindsPassagesAndConversations() {
    let sources = seed.workspace.sourcesOf("night-buses")
    let hits = Search.passages(sources, "lighting at the stops", limit: 3)
    XCTAssertFalse(hits.isEmpty)
    XCTAssertTrue(Dictionary(grouping: hits, by: \.sourceId).values.allSatisfy { $0.count <= 2 })
    XCTAssertFalse(Search.conversations(seed.workspace.conversations, "council").isEmpty)
    let text = "The lighting"
    let marks = Search.marks(text, "light").map { range in
      [
        text.distance(from: text.startIndex, to: range.lowerBound),
        text.distance(from: text.startIndex, to: range.upperBound),
      ]
    }
    XCTAssertEqual(marks, [[4, 12]])
  }

  func testASheetIsReadAndWritten() {
    let text = TextKit.writeSheet(["Name", "Count"], [["A, B", "2"], ["C", "10"]])
    XCTAssertEqual(text, "Name,Count\n\"A, B\",2\nC,10\n")
    let sheet = TextKit.readSheet(text)
    XCTAssertEqual(sheet.numeric, [false, true])
    XCTAssertEqual(sheet.rows.first?.first, "A, B")
    XCTAssertEqual(TextKit.readSheet("Name,Count\nA,1\nB,", streaming: true).rows.count, 1)
  }

  /// A screen spec is held as text, so a revision writes it again as the web wrote it.
  func testASpecIsWrittenAsTheWebWritesIt() throws {
    let project = seed.workspace.projects[0]
    let specs =
      seed.workspace.artifacts.filter { $0.kind == .screen }.flatMap(\.versions).map(\.text)
      + seed.playbooks.map(\.screen.spec)
      + [Library.improvised(project, seed.workspace.sourcesOf(project.id)).screen.spec]
    for spec in specs {
      XCTAssertEqual(try JSONValue.parse(spec).pretty + "\n", spec)
    }
    let value: JSONValue = ["a": "x\n\"y\"", "n": 4, "f": 0.5, "list": [], "none": .null, "o": [:]]
    XCTAssertEqual(value.compact, #"{"a":"x\n\"y\"","n":4,"f":0.5,"list":[],"none":null,"o":{}}"#)
  }

  func testTheStoredStateReadsBackAsWritten() throws {
    let stored = Codec.Stored(
      me: "noor", look: Look(pairing: "press_carmine", mode: .dark), accounts: seed.accounts,
      workspace: seed.workspace)
    let text = Codec.write(stored)
    let read = try XCTUnwrap(Codec.stored(text, now: now))
    XCTAssertEqual(read, stored)
    XCTAssertEqual(Codec.write(read), text)
    XCTAssertNil(Codec.stored(Data("[]".utf8), now: now))
    XCTAssertNil(Codec.stored(Data("{\"me\":\"noor\"}".utf8), now: now))
  }

  @MainActor
  func testAScreenLoadsFailsAndRetries() async {
    let loads = LoadsStore(loadMillis: 0)
    XCTAssertEqual(LoadsStore.status(loads.state, "projects"), .loading)
    await loads.load("projects")
    XCTAssertEqual(LoadsStore.status(loads.state, "projects"), .ready)
    await loads.load("source:a", fails: true)
    XCTAssertEqual(LoadsStore.status(loads.state, "source:a"), .failed)
    loads.retry("source:a")
    await loads.load("source:a", fails: true)
    XCTAssertEqual(LoadsStore.status(loads.state, "source:a"), .ready)
    loads.hold(.loading)
    XCTAssertEqual(LoadsStore.status(loads.state, "projects"), .loading)
    XCTAssertEqual(LoadsStore.holdOf("Failed"), .failed)
    XCTAssertNil(LoadsStore.holdOf("later"))
  }
}
