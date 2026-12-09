// What a launch can ask for, so a check can open the app on one screen
// without walking to it: signed in, on a named screen, under a pairing and a
// mode, with every data screen held in one load state.
// `xcrun simctl launch <device> dev.polymorph.examples.cairn -cairn.screen
// issues -cairn.pairing terminal_petrol` reads them as defaults. A launch with
// none of them is the app as a person opens it.

import Foundation

struct LaunchOptions: Equatable, Sendable {
  /// `my-work`, `issues`, `issue`, `new-issue`, `inbox`, `projects`, `project`,
  /// `board`, `cycles`, `cycle`, `team`, `person` or `settings`.
  var screen: String?
  /// The account signed in: `ines`, `tomasz` or `mireille`. A named screen signs in as Ines.
  var account: String?
  var pairing: String?
  var mode: Mode?
  /// `loading`, `empty` or `failed`: the state every data screen shows.
  var state: String?
  /// The issue `issue` opens, by its key; one that does not exist shows the missing state.
  var issue: String?
  /// The project `project` and `board` open, by its id.
  var project: String?
  /// Starts from the seed, with no session from an earlier launch.
  var fresh = false

  init(defaults: UserDefaults = .standard) {
    screen = defaults.string(forKey: "cairn.screen")
    account = defaults.string(forKey: "cairn.account")
    pairing = defaults.string(forKey: "cairn.pairing")
    mode = defaults.string(forKey: "cairn.mode").flatMap(Mode.init(rawValue:))
    state = defaults.string(forKey: "cairn.state")
    issue = defaults.string(forKey: "cairn.issue")
    project = defaults.string(forKey: "cairn.project")
    fresh = defaults.bool(forKey: "cairn.fresh")
  }

  init(screen: String? = nil, account: String? = nil, state: String? = nil, issue: String? = nil) {
    self.screen = screen
    self.account = account
    self.state = state
    self.issue = issue
  }

  /// Puts the app where the options say.
  @MainActor
  func apply(to app: AppModel) {
    if let pairing { app.pairing = pairing }
    if let mode { app.mode = mode }
    switch state {
    case "loading": app.forced = .loading
    case "empty": app.forced = .empty
    case "failed": app.forced = .failed(message: Words.failure)
    default: break
    }
    if let account {
      app.signIn(account)
    } else if screen != nil, app.accountId == nil {
      app.signIn("ines")
    }
    guard let screen else { return }
    let router = app.router
    let project = self.project ?? "mobile"
    switch screen {
    case "my-work": router.show(.myWork)
    case "issues": router.show(.issues)
    case "issue":
      router.show(.issues)
      router.open(.issue(issue ?? "MOB-123"))
    case "new-issue":
      router.show(.issues)
      app.startIssue()
    case "inbox": router.show(.inbox)
    case "projects": router.show(.projects)
    case "project":
      router.show(.projects)
      router.open(.project(project))
    case "board":
      router.show(.projects)
      router.open(.project(project))
      router.open(.board(project))
    case "cycles":
      router.show(.projects)
      router.open(.cycles)
    case "cycle":
      router.show(.projects)
      router.open(.cycles)
      router.open(.cycle(app.currentCycle?.id ?? "cycle-24"))
    case "team":
      router.show(.projects)
      router.open(.team)
    case "person":
      router.show(.projects)
      router.open(.team)
      router.person = "tomasz"
    case "settings": router.show(.settings)
    default: break
    }
  }
}
