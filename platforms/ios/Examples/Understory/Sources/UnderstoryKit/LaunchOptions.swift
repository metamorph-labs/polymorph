// What a launch can ask for, so a check can open the app on one screen without
// walking to it: signed in, on a named screen, under a pairing and a mode, with
// every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.understory -understory.screen
// chat -understory.id council-brief -understory.pairing terminal_petrol` reads
// them as defaults. A launch with none of them is the app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  /// `sign-in`, `projects`, `project`, `sources`, `project-artifacts`, `new-project`,
  /// `edit-project`, `chat`, `new-chat`, `artifact`, `source`, `add-sources`, `artifacts`,
  /// `history` or `settings`.
  var screen: String?
  /// The project, conversation, artifact or source `screen` opens. One that does not exist
  /// shows the missing record.
  var id: String?
  /// The account signed in: `imani`, `rafael` or `noor`. A named screen signs in as Imani.
  var account: String?
  /// A catalogue pairing as `system_palette`.
  var pairing: String?
  /// `system`, `light` or `dark`.
  var mode: String?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var hold: String?
  /// Starts from the seed, signed out, with the look back to its default.
  var fresh = false

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "understory.screen")
    id = defaults.string(forKey: "understory.id")
    account = defaults.string(forKey: "understory.account")
    pairing = defaults.string(forKey: "understory.pairing")
    mode = defaults.string(forKey: "understory.mode")
    hold = defaults.string(forKey: "understory.state")
    fresh = defaults.bool(forKey: "understory.fresh")
  }

  init(screen: String? = nil, id: String? = nil, account: String? = nil, hold: String? = nil) {
    self.screen = screen
    self.id = id
    self.account = account
    self.hold = hold
  }

  /// Puts the app where the options say.
  @MainActor
  func apply(to app: AppModel) {
    if let hold { app.loads.hold(LoadsStore.holdOf(hold)) }
    let store = app.store
    if fresh {
      store.reset()
      store.setLook { $0 = Look() }
      app.signOut()
    }
    if let pairing { store.setLook { $0.pairing = pairing } }
    if let mode { store.setLook { $0.mode = ModeChoice.of(mode) } }
    if let account, app.seed.people.contains(where: { $0.id == account }) { app.signIn(account) }
    guard let screen else { return }
    if screen == "sign-in" {
      app.signOut()
      return
    }
    if !app.signedIn { app.signIn(app.seed.people[0].id) }
    let workspace = app.workspace
    let project = id.flatMap { workspace.project($0)?.id } ?? "night-buses"
    let router = app.router
    switch screen {
    case "projects": router.reset()
    case "project": router.show(.projects, .projectView(projectId: project))
    case "sources": router.show(.projects, .projectView(projectId: project, tab: .sources))
    case "project-artifacts":
      router.show(.projects, .projectView(projectId: project, tab: .artifacts))
    case "new-project":
      router.show(.projects)
      router.open(.projectForm())
    case "edit-project":
      router.show(.projects, .projectView(projectId: project))
      router.open(.projectForm(projectId: project))
    case "chat":
      if let conversation = workspace.conversation(id ?? "council-brief") {
        router.show(
          .projects, .projectView(projectId: conversation.projectId),
          .chat(conversationId: conversation.id, projectId: conversation.projectId))
      } else {
        router.show(.projects, .chat(conversationId: id ?? "gone", projectId: project))
      }
    case "new-chat":
      router.show(.projects, .projectView(projectId: project))
      app.newConversation(project)
    case "artifact":
      router.show(.artifacts, .artifactView(artifactId: id ?? "art-council-brief-r0"))
    case "source":
      let source = workspace.source(id ?? "rider-survey")
      router.show(
        .projects, .projectView(projectId: source?.projectId ?? project, tab: .sources),
        .sourceView(sourceId: id ?? "rider-survey"))
    case "add-sources":
      router.show(.projects, .projectView(projectId: project, tab: .sources))
      router.open(.addSources(projectId: project))
    case "artifacts": router.show(.artifacts)
    case "history": router.show(.history)
    case "settings": router.show(.settings)
    default: break
    }
  }
}
