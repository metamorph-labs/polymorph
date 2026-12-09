// The store playing Fern's replies at pace 0: a reply to its end, a stop part
// way through, an approval each way, branches, a change, the state file and
// undoing a delete.

import Foundation
import XCTest

@testable import UnderstoryKit

@MainActor
final class StoreTests: XCTestCase {
  private let seed = Fixture.seed
  private let now = Fixture.now
  private let brief = "Draft a brief for the council from these sources"

  private func prompt(_ projectId: String, _ text: String, about: PromptContext? = nil) -> Prompt {
    Prompt(projectId: projectId, conversationId: "c1", text: text, about: about)
  }

  func testAReplyPlaysItsScriptToTheEnd() async throws {
    let store = Fixture.store()
    store.send(prompt("night-buses", brief))
    await store.until { !$0.lastReply("c1").parts.isEmpty }
    XCTAssertEqual(store.lastReply("c1").status, .streaming)
    await store.settled()
    let reply = store.lastReply("c1")
    XCTAssertEqual(reply.status, .complete)
    XCTAssertEqual(store.conversation("c1").title, "Draft a brief for the council from…")
    let refs = reply.parts.compactMap(\.asArtifactRef)
    XCTAssertEqual(refs.count, 1)
    let artifact = try XCTUnwrap(store.state.workspace.artifact(refs.first?.artifactId))
    XCTAssertEqual(artifact.kind, .document)
    XCTAssertEqual(artifact.versions.count, 1)
    XCTAssertFalse(artifact.versions[0].streaming)
    XCTAssertTrue(artifact.versions[0].text.hasPrefix("# "))
    XCTAssertFalse(reply.cites.isEmpty)
    let plans = reply.parts.compactMap(\.asPlan)
    XCTAssertEqual(plans.count, 1)
    XCTAssertTrue(plans.allSatisfy { $0.steps.allSatisfy { $0.status == .done } })
  }

  func testStopSettlesWhatWasRunning() async {
    let store = Fixture.store()
    store.send(prompt("night-buses", brief))
    // Part way through writing the document, as six seconds into the reply at its real pace.
    await store.until { store in
      guard let ref = store.lastReply("c1").parts.compactMap(\.asArtifactRef).last,
        let version = store.state.workspace.artifact(ref.artifactId)?.versions.first(where: {
          $0.number == ref.version
        })
      else { return false }
      return !version.text.isEmpty
    }
    store.stop("c1")
    await store.settled()
    let reply = store.lastReply("c1")
    XCTAssertEqual(reply.status, .stopped)
    let plans = reply.parts.compactMap(\.asPlan)
    XCTAssertEqual(plans.count, 1)
    XCTAssertFalse(
      plans.contains { $0.steps.contains { $0.status == .running || $0.status == .pending } })
    XCTAssertFalse(reply.parts.compactMap(\.asTool).contains { $0.status == .running })
  }

  func testAChartWaitsForItsApproval() async throws {
    let store = Fixture.store()
    store.send(prompt("night-buses", "Chart boardings by hour of the night"))
    await store.settled()
    let waiting = store.lastReply("c1")
    XCTAssertEqual(waiting.status, .waiting)
    XCTAssertEqual(waiting.parts.compactMap(\.asApproval).count, 1)
    store.answer(Ref(conversationId: "c1", messageId: waiting.id), .approved)
    await store.settled()
    let done = store.lastReply("c1")
    XCTAssertEqual(done.status, .complete)
    let approvals = done.parts.compactMap(\.asApproval)
    XCTAssertEqual(approvals.count, 1)
    XCTAssertEqual(approvals.first?.decision, .approved)
    let refs = done.parts.compactMap(\.asArtifactRef)
    XCTAssertEqual(refs.count, 1)
    let chart = try XCTUnwrap(store.state.workspace.artifact(refs.first?.artifactId))
    let latest = try XCTUnwrap(chart.latest)
    XCTAssertEqual(latest.meta.form, "bar")
    XCTAssertFalse(TextKit.readSheet(latest.text).rows.isEmpty)
  }

  func testADeniedSendSendsNothing() async {
    let store = Fixture.store()
    store.send(prompt("night-buses", "Send a summary to the council"))
    await store.settled()
    let waiting = store.lastReply("c1")
    store.answer(Ref(conversationId: "c1", messageId: waiting.id), .denied)
    await store.settled()
    let done = store.lastReply("c1")
    let tools = done.parts.compactMap(\.asTool)
    XCTAssertEqual(tools.count, 1)
    XCTAssertEqual(tools.first?.status, .denied)
    XCTAssertTrue(done.spoken.contains("Not sent"))
  }

  func testRegenerateAndEditKeepBothBranches() async {
    let store = Fixture.store()
    store.send(prompt("night-buses", "What do the sources say riders want most?"))
    await store.settled()
    let first = store.lastReply("c1")
    let asked = store.conversation("c1").messages[0]
    store.regenerate(conversationId: "c1", promptId: asked.id)
    await store.settled()
    let second = store.lastReply("c1")
    XCTAssertEqual(
      Tree.standing(store.conversation("c1"), second),
      Tree.Standing(place: 2, count: 2, previous: first.id, next: nil))
    XCTAssertNotEqual(second.spoken, first.spoken)
    store.showBranch(conversationId: "c1", messageId: first.id)
    XCTAssertEqual(store.lastReply("c1").id, first.id)

    store.edit(
      conversationId: "c1", messageId: asked.id, text: "Compare the three fare options in a table")
    await store.settled()
    let conversation = store.conversation("c1")
    let edited = Tree.thread(conversation)[0]
    XCTAssertEqual(edited.text, "Compare the three fare options in a table")
    XCTAssertEqual(
      Tree.standing(conversation, edited),
      Tree.Standing(place: 2, count: 2, previous: asked.id, next: nil))
    XCTAssertEqual(conversation.messages.count, 5)
  }

  func testAChangeWritesANewVersion() async throws {
    let store = Fixture.store()
    let artifact = try XCTUnwrap(seed.workspace.artifacts.first { $0.kind == .document })
    store.send(
      Prompt(
        projectId: artifact.projectId, conversationId: artifact.conversationId,
        text: "Make it shorter",
        about: PromptContext(artifactId: artifact.id, change: true)))
    await store.settled()
    let next = try XCTUnwrap(store.state.workspace.artifact(artifact.id))
    XCTAssertEqual(next.versions.count, artifact.versions.count + 1)
    XCTAssertFalse(next.latest?.note.isEmpty ?? true)
    XCTAssertNotEqual(next.latest?.text, artifact.latest?.text)
  }

  func testTheStateIsKeptAndReadBack() async {
    let storage = MemoryStorage()
    let store = Fixture.store(storage)
    store.setLook {
      $0.pairing = "press_carmine"
      $0.mode = .dark
    }
    store.setPreferences { $0.tone = .warm }
    store.send(prompt("cold-chain", "Summarise what the sources say"))
    await store.settled()
    XCTAssertNotNil(storage.data)
    let again = Store(seed: seed, storage: storage, clock: { Fixture.now }, pace: 0)
    XCTAssertEqual(again.state.me, "imani")
    XCTAssertEqual(again.state.look.pairing, "press_carmine")
    XCTAssertEqual(again.state.preferences.tone, .warm)
    XCTAssertEqual(again.state.workspace, store.state.workspace)
  }

  func testAReplyLeftRunningIsReadAsStopped() async throws {
    let storage = MemoryStorage()
    let store = Fixture.store(storage)
    store.send(prompt("night-buses", brief))
    await store.until { !$0.lastReply("c1").parts.isEmpty }
    // The state as it is written while the reply arrives.
    store.flush()
    let again = Store(seed: seed, storage: storage, clock: { Fixture.now }, pace: 0)
    let reply = try XCTUnwrap(
      Tree.thread(try XCTUnwrap(again.state.workspace.conversation("c1"))).last)
    XCTAssertEqual(reply.status, .stopped)
  }

  func testDeletesAreUndone() {
    let store = Fixture.store()
    let before = store.state.workspace
    let removed = store.deleteProject("night-buses")
    XCTAssertNil(store.state.workspace.project("night-buses"))
    XCTAssertTrue(store.state.workspace.sourcesOf("night-buses").isEmpty)
    store.restore(removed)
    let after = store.state.workspace
    XCTAssertEqual(Set(before.projects.map(\.id)), Set(after.projects.map(\.id)))
    XCTAssertEqual(before.sources.count, after.sources.count)
    XCTAssertEqual(before.conversations.count, after.conversations.count)
    XCTAssertEqual(before.artifacts.count, after.artifacts.count)

    let conversation = store.deleteConversation("council-brief")
    XCTAssertFalse(conversation.artifacts.isEmpty)
    store.restore(conversation)
    XCTAssertNotNil(store.state.workspace.conversation("council-brief"))
  }

  func testANewProjectGetsAnImprovisedPlaybook() async throws {
    let store = Fixture.store()
    let project = store.newProject(name: "Bike lanes", summary: "Where to put them.")
    store.send(prompt(project.id, "Summarise what the sources say"))
    await store.settled()
    XCTAssertTrue(store.lastReply("c1").spoken.contains("no sources yet"))
    let source = Source(
      id: "s1", projectId: project.id, title: "Counts", kind: .upload, author: "You", published: "",
      origin: "counts.txt", addedAt: now,
      paragraphs: ["Cyclists counted on Mill Road were 1,200 a day.", "Most rode at rush hour."])
    store.addSources([source])
    store.send(prompt(project.id, "Draft a brief from these sources"))
    await store.settled()
    let reply = store.lastReply("c1")
    let refs = reply.parts.compactMap(\.asArtifactRef)
    XCTAssertEqual(refs.count, 1)
    let artifact = try XCTUnwrap(store.state.workspace.artifact(refs.first?.artifactId))
    XCTAssertEqual(artifact.title, "Notes on Bike lanes")
  }

  /// A screen's values come back as a prompt, and Fern reads each one back as JSON.
  func testFormAnswersAreReadBack() async {
    let store = Fixture.store()
    store.send(
      prompt(
        "night-buses", #"Form answers {"values":{"purpose":"work","stops":3},"changed":["stops"]}"#)
    )
    await store.settled()
    let reply = store.lastReply("c1")
    XCTAssertEqual(reply.status, .complete)
    XCTAssertTrue(
      reply.spoken.contains("The screen sent 2 values. You changed `stops`, and the rest"))
    XCTAssertTrue(reply.spoken.contains("- `purpose`: \"work\"\n- `stops`: 3\n\n"))
    XCTAssertEqual(reply.parts.compactMap(\.asTool).first?.input, ["purpose": "work", "stops": 3])
  }
}
