// The app around the store: the router's stacks and sheet, what a launch asks
// for, undoing a removal through the notice, the load states a launch holds and
// the form an artifact's spec draws.

import Foundation
import XCTest

@testable import UnderstoryKit

@MainActor
final class AppTests: XCTestCase {
  private func app() -> AppModel {
    let app = AppModel(
      seed: Fixture.seed, storage: nil, clock: { Fixture.now }, pace: 0, loadMillis: 0,
      refreshPause: .zero)
    app.signIn("imani")
    return app
  }

  func testTheRouterPushesScreensAndHoldsFormsInTheSheet() {
    let router = Router()
    router.open(.projectView(projectId: "night-buses"))
    router.open(.chat(conversationId: "council-brief", projectId: "night-buses"))
    XCTAssertEqual(router.depth(of: .projects), 2)
    router.open(.projectForm(projectId: "night-buses"))
    XCTAssertEqual(router.depth(of: .projects), 2)
    XCTAssertEqual(router.sheet, .projectForm("night-buses"))
    router.back()
    XCTAssertEqual(router.top, .projectView(projectId: "night-buses"))
    router.select(.history)
    XCTAssertEqual(router.depth(of: .projects), 1, "Another tab keeps its own stack")
    router.select(.projects)
    router.select(.projects)
    XCTAssertEqual(
      router.depth(of: .projects), 0, "Choosing the tab in front again returns to its first screen")
  }

  func testAProjectTabIsReplacedNotPushed() {
    let router = Router()
    router.open(.projectView(projectId: "night-buses"))
    router.replace(.projectView(projectId: "night-buses", tab: .sources))
    XCTAssertEqual(router.depth(of: .projects), 1)
    XCTAssertEqual(router.top, .projectView(projectId: "night-buses", tab: .sources))
  }

  func testALaunchOpensTheScreenItNames() {
    let app = AppModel(seed: Fixture.seed, storage: nil, clock: { Fixture.now }, pace: 0)
    XCTAssertFalse(app.signedIn)
    LaunchOptions(screen: "chat", id: "council-brief").apply(to: app)
    XCTAssertTrue(app.signedIn)
    XCTAssertEqual(app.router.tab, .projects)
    XCTAssertEqual(app.router.top, .chat(conversationId: "council-brief", projectId: "night-buses"))

    LaunchOptions(screen: "add-sources", id: "night-buses").apply(to: app)
    XCTAssertEqual(app.router.sheet, .addSources("night-buses"))

    LaunchOptions(screen: "artifact", id: "nothing-here").apply(to: app)
    XCTAssertEqual(app.router.tab, .artifacts)
    XCTAssertEqual(app.router.top, .artifactView(artifactId: "nothing-here"))
    XCTAssertNil(
      app.workspace.artifact("nothing-here"), "An id that names nothing opens the missing record")

    LaunchOptions(screen: "sign-in").apply(to: app)
    XCTAssertFalse(app.signedIn)
  }

  func testALaunchSignsInTheAccountItNames() {
    let app = AppModel(seed: Fixture.seed, storage: nil, clock: { Fixture.now }, pace: 0)
    LaunchOptions(screen: "settings", account: "noor").apply(to: app)
    XCTAssertEqual(app.state.me, "noor")
    XCTAssertEqual(app.router.tab, .settings)
  }

  func testAHeldStateHoldsEveryDataScreen() async {
    let app = app()
    LaunchOptions(hold: "empty").apply(to: app)
    await app.load("projects")
    XCTAssertEqual(app.status("projects"), .empty)
    XCTAssertTrue(app.heldEmpty)

    let failing = self.app()
    LaunchOptions(hold: "failed").apply(to: failing)
    await failing.load("history")
    XCTAssertEqual(failing.status("history"), .failed(message: Words.Load.failed))
  }

  func testUndoPutsARemovedProjectBack() throws {
    let app = app()
    let before = app.workspace.conversations.filter { $0.projectId == "night-buses" }.count
    app.removed("Removed", app.store.deleteProject("night-buses"))
    XCTAssertNil(app.workspace.project("night-buses"))
    let undo = try XCTUnwrap(app.notice?.action)
    undo()
    XCTAssertNotNil(app.workspace.project("night-buses"))
    XCTAssertEqual(
      app.workspace.conversations.filter { $0.projectId == "night-buses" }.count, before)
    XCTAssertEqual(app.notice?.title, Words.Shell.undone("Removed"))
  }

  func testANewConversationIsFreshUntilItsFirstPrompt() {
    let app = app()
    app.newConversation("night-buses")
    guard case .chat(let id, let projectId) = app.router.top else {
      return XCTFail("No chat opened")
    }
    XCTAssertEqual(projectId, "night-buses")
    XCTAssertTrue(app.isFresh(id))
    XCTAssertNil(app.workspace.conversation(id))
  }

  func testSigningOutClearsDraftsAndTheStacks() {
    let app = app()
    app.drafts["council-brief"] = "half a thought"
    app.router.open(.projectView(projectId: "night-buses"))
    app.signOut()
    XCTAssertFalse(app.signedIn)
    XCTAssertTrue(app.drafts.isEmpty)
    XCTAssertEqual(app.router.depth(of: .projects), 0)
  }

  // MARK: The form an artifact's spec draws

  private let spec = """
    {"version":"polymorph-screen/1","root":{"component":"Stack","children":[
      {"component":"FormField","props":{"label":"Route"},"children":[
        {"component":"Select","props":{"name":"route","options":[{"$object":{"value":"n7","label":"N7"}}]}}]},
      {"component":"Switch","props":{"name":"weekend","label":"Weekend","defaultChecked":true}},
      {"component":"Rating","props":{"name":"safety","label":"Safety"}},
      {"component":"Input","props":{"name":"note","defaultValue":"none"}},
      {"component":"Table","props":{}},
      {"component":"Button","props":{"label":"Send","onClick":{"$":"onSubmit"}}}]}}
    """

  func testAFormSpecStartsFromItsDefaults() throws {
    let root = try XCTUnwrap(FormSpecs.root(spec))
    let defaults = FormSpecs.defaults(root)
    XCTAssertEqual(defaults.map(\.key), ["route", "weekend", "safety", "note"])
    XCTAssertEqual(defaults.map(\.value), [.null, .bool(true), .null, .string("none")])
  }

  func testAFormSpecListsWhatItCannotDraw() throws {
    let root = try XCTUnwrap(FormSpecs.root(spec))
    XCTAssertEqual(
      FormSpecs.faults(root), ["root.children[4]: \(Words.Artifact.notAllowed("Table"))"])
    XCTAssertNil(FormSpecs.root("not json"))
  }

  func testAFormSpecHandsOverEveryValueAndTheChangedNames() throws {
    let root = try XCTUnwrap(FormSpecs.root(spec))
    var values = FormSpecs.defaults(root)
    values[0].value = .string("n7")
    values[2].value = .number(4)
    let answers = FormSpecs.answers(values, defaults: FormSpecs.defaults(root))
    XCTAssertEqual(answers.changed, ["route", "safety"])
    XCTAssertEqual(
      answers.prompt("Rider survey"),
      #"Form answers from "Rider survey": {"values":{"route":"n7","weekend":true,"safety":4,"note":"none"},"changed":["route","safety"]}"#
    )
  }
}
