// The wiki's changes as a person makes them: stars, drafts, publishing,
// moving, archiving, comments, and the session kept across a launch.

import XCTest

@testable import BrindleApp

@MainActor
final class ModelTests: XCTestCase {
  func testTheSeedDecodes() {
    let app = Fixture.app()
    XCTAssertEqual(app.pages.count, 85)
    XCTAssertEqual(app.live.count, 81)
    XCTAssertEqual(app.people.count, 13)
    XCTAssertEqual(app.spaces.count, 6)
    XCTAssertEqual(app.templates.count, 6)
    XCTAssertEqual(app.signInAccounts.map(\.id), ["priya", "tomas", "ines"])
    XCTAssertNotNil(app.account.drafts["eng-runbook-db"])
  }

  func testPublishingAddsAVersionAndFollowsThePage() throws {
    let app = Fixture.app(signedIn: "ines")
    let before = try XCTUnwrap(app.page("hb-expenses"))
    let text = Markup.write(before.body, sources: before.sources) + "\n\nOne more line."
    app.publish("hb-expenses", title: before.title, text: text, sources: before.sources, note: "A line")
    let after = try XCTUnwrap(app.page("hb-expenses"))
    XCTAssertEqual(after.versions.count, before.versions.count + 1)
    XCTAssertEqual(after.versions.last?.note, "A line")
    XCTAssertTrue(after.body.plain.hasSuffix("One more line."))
    XCTAssertTrue(app.isFollowing("hb-expenses"))
  }

  func testPublishingKeepsOpenThreadsAnchored() throws {
    let app = Fixture.app()
    let page = try XCTUnwrap(app.page("eng-incident"))
    let open = app.threads(of: "eng-incident").filter(\.isOpen)
    XCTAssertFalse(open.isEmpty)
    app.publish(
      page.id, title: page.title, text: Markup.write(page.body, sources: page.sources),
      sources: page.sources, note: "Nothing")
    let after = try XCTUnwrap(app.page("eng-incident"))
    for thread in open { XCTAssertTrue(after.body.annotations.contains(thread.id), thread.id) }
  }

  func testShiftMovesAPageAmongItsSiblings() throws {
    let app = Fixture.app()
    let siblings = Tree.children(app.pages, space: "engineering", parent: nil)
    let second = siblings[1]
    app.shift(second.id, by: -1)
    XCTAssertEqual(Tree.children(app.pages, space: "engineering", parent: nil).first?.id, second.id)
  }

  func testMovingUnderItselfIsRefused() throws {
    let app = Fixture.app()
    let parent = try XCTUnwrap(app.pages.first { page in app.pages.contains { $0.parentId == page.id } })
    let child = try XCTUnwrap(app.pages.first { $0.parentId == parent.id })
    XCTAssertFalse(Tree.canMove(app.pages, parent.id, under: child.id))
    app.move(parent.id, space: "sandbox", parent: nil)
    XCTAssertEqual(app.page(parent.id)?.spaceId, "sandbox")
    XCTAssertEqual(app.page(child.id)?.spaceId, "sandbox")
  }

  func testArchiveTakesThePagesUnderItAndUndoPutsThemBack() throws {
    let app = Fixture.app()
    let under = Tree.descendants(app.pages, of: "hb-welcome")
    XCTAssertFalse(under.isEmpty)
    app.archive("hb-welcome")
    XCTAssertFalse(app.page("hb-welcome")!.isLive)
    XCTAssertTrue(under.allSatisfy { app.page($0)?.isLive == false })
    app.undo()
    XCTAssertTrue(app.page("hb-welcome")!.isLive)
    app.archive("hb-welcome")
    app.unarchive("hb-welcome")
    let wasLive = Set(app.seed.pages.filter(\.isLive).map(\.id))
    XCTAssertTrue(under.filter(wasLive.contains).allSatisfy { app.page($0)?.isLive == true })
  }

  func testDeleteTakesStarsAndThreadsWithIt() {
    let app = Fixture.app()
    XCTAssertTrue(app.isStarred("eng-incident"))
    app.delete("eng-incident")
    XCTAssertNil(app.page("eng-incident"))
    XCTAssertFalse(app.isStarred("eng-incident"))
    XCTAssertTrue(app.threads(of: "eng-incident").isEmpty)
    app.undo()
    XCTAssertNotNil(app.page("eng-incident"))
    XCTAssertTrue(app.isStarred("eng-incident"))
  }

  func testAThreadOnASentenceAndItsDeletion() throws {
    let app = Fixture.app(signedIn: "ines")
    let page = try XCTUnwrap(app.page("hb-expenses"))
    let anchor = try XCTUnwrap(page.body.sentences.first)
    let id = try XCTUnwrap(app.startThread(on: page.id, anchor, text: "Is this right, @Tomás?"))
    let thread = try XCTUnwrap(app.thread(id))
    XCTAssertEqual(thread.quote, anchor.text)
    XCTAssertEqual(thread.comments.first?.body.mentions, ["tomas"])
    XCTAssertTrue(app.page(page.id)!.body.annotations.contains(id))
    XCTAssertTrue(app.isFollowing(page.id))
    app.deleteComment(id, thread.comments[0].id)
    XCTAssertNil(app.thread(id))
    XCTAssertFalse(app.page(page.id)!.body.annotations.contains(id))
  }

  func testRestoringAVersionPublishesANewOne() throws {
    let app = Fixture.app()
    let page = try XCTUnwrap(app.pages.first { $0.versions.count >= 3 })
    app.restoreVersion(page.id, 1)
    let after = try XCTUnwrap(app.page(page.id))
    XCTAssertEqual(after.versions.count, page.versions.count + 1)
    XCTAssertEqual(after.body.withoutAnnotations.plain, page.versions[0].body.plain)
  }

  func testCreatingAPagePutsItAtTheEndOfItsParent() {
    let app = Fixture.app()
    let id = app.create(space: "sandbox", parent: nil, title: "Bus stops", text: "# Where\n\nHere.", sources: [])
    XCTAssertEqual(app.page(id)?.spaceId, "sandbox")
    XCTAssertEqual(app.page(id)?.body.outline.first?.label, "Where")
    XCTAssertEqual(app.page(id)?.versions.count, 1)
  }

  func testTheSessionIsKeptAcrossALaunch() throws {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("brindle-test-\(UUID()).json")
    defer { try? FileManager.default.removeItem(at: url) }
    let file = SessionFile(url: url)
    let app = Fixture.app(signedIn: "tomas", file: file)
    app.toggleStar("hb-welcome")
    app.archive("hb-expenses")
    app.searched("rota")
    app.saveNow()
    let again = AppModel(seed: Fixture.seed, file: file, clock: Fixture.clock, pace: .zero)
    XCTAssertEqual(again.me, "tomas")
    XCTAssertTrue(again.isStarred("hb-welcome"))
    XCTAssertFalse(again.page("hb-expenses")!.isLive)
    XCTAssertEqual(again.account.recentSearches, ["rota"])
    XCTAssertNotNil(again.account.drafts["sup-wk-48"])
  }

  func testTheFlakyPageFailsOnceAndLoadsOnRetry() {
    let app = Fixture.app()
    XCTAssertFalse(app.loads("hb-vendors"))
    app.retry("hb-vendors")
    XCTAssertTrue(app.loads("hb-vendors"))
  }
}
