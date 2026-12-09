// What the screens do to the app's state: changing, creating, deleting and
// undoing, comments and their mentions, the inbox, saved views, the new
// issue's faults, and the session kept across a launch.

import PolymorphUI
import XCTest

@testable import CairnApp

@MainActor
final class ModelTests: XCTestCase {
  func testAChangeIsRecordedSaidAndUndone() throws {
    let app = Fixture.app()
    let before = try XCTUnwrap(app.issue("MOB-123"))
    app.setStatus(["MOB-123"], .inReview)
    let after = try XCTUnwrap(app.issue("MOB-123"))
    XCTAssertEqual(after.status, .inReview)
    XCTAssertEqual(after.activity.count, before.activity.count + 1)
    XCTAssertEqual(after.activity.last?.field, "status")
    XCTAssertEqual(app.flash?.title, "MOB-123 moved to In review")
    XCTAssertEqual(app.flash?.undoable, true)
    app.undo()
    XCTAssertEqual(app.issue("MOB-123"), before)
    XCTAssertFalse(app.canUndo)
  }

  func testNothingChangedSaysNothing() {
    let app = Fixture.app()
    let status = app.issue("MOB-123")!.status
    XCTAssertFalse(app.edit(["MOB-123"], IssuePatch(status: status)))
    XCTAssertNil(app.flash)
  }

  func testABulkChangeReachesEverySelectedIssue() {
    let app = Fixture.app()
    app.assign(["MOB-123", "MOB-124"], "omar")
    XCTAssertEqual(app.issue("MOB-123")?.assigneeId, "omar")
    XCTAssertEqual(app.issue("MOB-124")?.assigneeId, "omar")
    app.edit(["MOB-123", "MOB-124"], IssuePatch(addLabels: ["Needs Design"]))
    XCTAssertTrue(app.issue("MOB-124")!.labels.contains("needs-design"))
  }

  func testDeletingTakesTheNotificationsAndUndoBringsThemBack() {
    let app = Fixture.app()
    let notices = app.notices.count
    let issue = app.notices.first!.issueId
    app.delete([issue])
    XCTAssertNil(app.issue(issue))
    XCTAssertLessThan(app.notices.count, notices)
    app.undo()
    XCTAssertNotNil(app.issue(issue))
    XCTAssertEqual(app.notices.count, notices)
  }

  func testANewIssueTakesTheNextKeyAndItsFaultsAreNamed() throws {
    let app = Fixture.app()
    var draft = app.draft(for: NewIssueRequest(template: .bug, projectId: "mobile"))
    XCTAssertEqual(draft.labels, ["bug"])
    XCTAssertTrue(draft.description.hasPrefix("# What happens"))
    XCTAssertEqual(app.faults(draft).map(\.field), ["title"])
    draft.title = "Crash on launch"
    draft.due = Fixture.clock.day(-1)
    XCTAssertEqual(app.faults(draft).map(\.field), ["due"])
    draft.due = Fixture.clock.day(3)
    let next = app.nextKey(in: "mobile").id
    let key = try XCTUnwrap(app.create(draft))
    XCTAssertEqual(key, next)
    XCTAssertNotEqual(app.nextKey(in: "mobile").id, next)
    let made = try XCTUnwrap(app.issue(key))
    XCTAssertEqual(made.reporterId, "ines")
    XCTAssertEqual(RichText.markup(made.description), Words.Create.bugTemplate)
    XCTAssertTrue(app.loads(key))
  }

  func testAMentionNotifiesAndTheToastSaysWho() throws {
    let app = Fixture.app()
    let before = app.notices.count
    app.comment(on: "MOB-123", "Can @omar and @Priya Nandakumar look?")
    let thread = try XCTUnwrap(app.issue("MOB-123")?.comments.last)
    XCTAssertEqual(thread.authorId, "ines")
    XCTAssertEqual(RichText.mentions(thread.body), ["omar", "priya"])
    // Only the three accounts have an inbox; the assignee is told of the comment.
    XCTAssertEqual(app.notices.count, before + 1)
    XCTAssertEqual(app.flash?.title, Words.Said.mentioned("Omar and Priya"))
    app.comment(on: "MOB-123", "A reply", replyTo: thread.id)
    XCTAssertEqual(app.issue("MOB-123")?.comments.last?.replies.count, 1)
    app.deleteComment(on: "MOB-123", thread.id)
    XCTAssertNotEqual(app.issue("MOB-123")?.comments.last?.id, thread.id)
    app.undo()
    XCTAssertEqual(app.issue("MOB-123")?.comments.last?.id, thread.id)
  }

  func testTheInboxIsThePersonsOwn() {
    let app = Fixture.app()
    XCTAssertTrue(app.inbox.allSatisfy { $0.personId == "ines" })
    XCTAssertGreaterThan(app.unread, 0)
    app.markAllRead()
    XCTAssertEqual(app.unread, 0)
    let first = app.inbox[0].id
    app.archive([first])
    XCTAssertFalse(app.inbox.contains { $0.id == first })
    app.undo()
    XCTAssertTrue(app.inbox.contains { $0.id == first })
  }

  func testAViewIsSavedChangedAndRefusedATakenName() {
    let app = Fixture.app()
    var filters = Filters()
    filters.priority = .urgent
    app.setFilters(filters)
    app.saveView("Fires")
    let id = app.list.viewId!
    XCTAssertFalse(app.viewChanged)
    XCTAssertEqual(app.viewNameError("fires"), Words.Views.nameTaken)
    XCTAssertNil(app.viewNameError("fires", except: id))
    filters.projectId = "mobile"
    app.setFilters(filters)
    XCTAssertTrue(app.viewChanged)
    app.updateView(id)
    XCTAssertFalse(app.viewChanged)
    app.setFilters(.none)
    XCTAssertNil(app.list.viewId)
    app.applyView(id)
    XCTAssertEqual(app.list.filters.projectId, "mobile")
  }

  func testAFlakyIssueFailsOnceThenLoads() async {
    let app = Fixture.app()
    XCTAssertFalse(app.loads("API-249"))
    XCTAssertTrue(app.loads("MOB-123"))
    app.retry("API-249")
    await app.ask("API-249")
    XCTAssertTrue(app.loads("API-249"))
  }

  func testTheSessionSurvivesARelaunch() throws {
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("cairn-test-\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: url) }
    let file = SessionFile(url: url)
    let app = Fixture.app(file: file)
    app.setPriority(["MOB-123"], .urgent)
    app.pairing = AppModel.key(.press_carmine)
    app.mode = .dark
    app.prefs.perPage = 10
    app.commentDrafts["MOB-123"] = "Half a thought"
    app.saveNow()

    let again = Fixture.app(signedIn: nil, file: file)
    XCTAssertEqual(again.accountId, "ines")
    XCTAssertEqual(again.issue("MOB-123")?.priority, .urgent)
    XCTAssertEqual(again.issue("MOB-123")?.due, app.issue("MOB-123")?.due)
    XCTAssertEqual(again.theme, .press_carmine)
    XCTAssertEqual(again.mode, .dark)
    XCTAssertEqual(again.prefs.perPage, 10)
    XCTAssertEqual(again.commentDrafts["MOB-123"], "Half a thought")
    again.reset()
    XCTAssertEqual(again.issue("MOB-123")?.priority, app.seed.issues.first { $0.id == "MOB-123" }?.priority)
    XCTAssertEqual(again.accountId, "ines")
  }

  func testSigningInOpensTheStartPage() {
    let app = Fixture.app(signedIn: nil)
    app.prefs.startPage = .inbox
    app.signIn("tomasz")
    XCTAssertEqual(app.router.tab, .inbox)
    XCTAssertEqual(app.me.name, "Tomasz Wren")
    app.signOut()
    XCTAssertNil(app.accountId)
  }
}
