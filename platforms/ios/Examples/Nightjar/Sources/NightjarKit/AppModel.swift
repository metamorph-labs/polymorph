// The app around the store: where the person is (the tab, the screens pushed
// on each tab, the sheet up), the pairing and mode they wear, what each list
// is narrowed by, the forms being filled in, and the one Toast the app shows.

import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The five tabs of the bar.
public enum Tab: Int, CaseIterable, Hashable, Sendable {
  case overview, services, deploys, incidents, more

  var icon: PMIconRole {
    switch self {
    case .overview: .home
    case .services: .network
    case .deploys: .delivery
    case .incidents: .warning
    case .more: .overflow
    }
  }
}

/// A screen pushed over a tab's first one.
public enum Destination: Hashable, Sendable {
  case service(String)
  case deploy(String)
  case incident(String)
  /// A stream: `all`, or a service's id.
  case logs(String)
  case rules
  case rule(String)
  case access
  case token(String)
  case audit
  case event(String)
  case settings
}

/// How a token's secret is being shown.
public enum SecretReason: String, Hashable, Sendable {
  case created, revealed, rotated
}

/// A sheet over the tabs.
public enum Sheet: Hashable, Identifiable, Sendable {
  case newDeploy
  case newIncident
  case newRule
  case newToken
  case secret(String, SecretReason)

  public var id: String {
    switch self {
    case .newDeploy: "new-deploy"
    case .newIncident: "new-incident"
    case .newRule: "new-rule"
    case .newToken: "new-token"
    case .secret(let id, let reason): "secret-\(id)-\(reason.rawValue)"
    }
  }
}

/// Where the app is: the tab shown, the screens pushed on each tab's stack, and the sheet.
@MainActor @Observable
public final class Router {
  public var tab: Tab = .overview
  public var stacks: [Tab: [Destination]] = [:]
  public var sheet: Sheet?

  /// The screen pushed `depth` screens above `tab`'s first one, as the binding a page's
  /// `navigationDestination(item:)` reads. The system's Back and edge swipe set it to `nil`,
  /// which pops it and every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[tab] = stack
      })
  }

  public func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }
  public func depth(of tab: Tab) -> Int { stack(tab).count }

  /// Pushes a screen on the tab shown.
  public func open(_ destination: Destination) {
    stacks[tab, default: []].append(destination)
  }

  /// The screen on top of the tab shown replaced by another.
  public func replaceTop(with destination: Destination) {
    var stack = stack(tab)
    if !stack.isEmpty { stack.removeLast() }
    stack.append(destination)
    stacks[tab] = stack
  }

  /// Back to the screen before, on the tab shown.
  public func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
  }

  /// A tab on a stack of screens.
  public func show(_ tab: Tab, _ stack: [Destination] = []) {
    self.tab = tab
    stacks[tab] = stack
  }

  public func home() {
    stacks = [:]
    tab = .overview
    sheet = nil
  }
}

/// A Toast the app is showing. A new `id` shows the card again.
public struct Notice: Identifiable {
  public var id: Int
  public var title: String
  public var tone: PMToastTone
  public var action: PMToastAction?
  public var seconds: Double
}

/// What a list is narrowed by.
public struct ServicesFilter: Equatable, Sendable {
  public var query = ""
  public var team: String?
  public var health: String?
}

public struct DeploysFilter: Equatable, Sendable {
  public var query = ""
  public var service: String?
  public var status: String?
  public var page = 1
}

public struct IncidentsFilter: Equatable, Sendable {
  public var query = ""
  public var show = "all"
  public var severity: String?
}

public struct RulesFilter: Equatable, Sendable {
  public var query = ""
  public var state: String?
}

public struct AuditFilter: Equatable, Sendable {
  public var query = ""
  public var actor: String?
  public var kind: String?
  /// The entry the window starts after, or ends before, or nil at the head.
  public var after: String?
  public var before: String?
}

public struct LogsFilter: Equatable, Sendable {
  public var query = ""
  public var level = "all"
  /// The moment the tail was paused at, while it is.
  public var pausedAt: Double?
}

@MainActor @Observable
public final class AppModel {
  public let store: OpsStore
  public let router = Router()
  public let words = Words.shared

  /// A load state every data screen shows in place of its own, so each archetype's loading,
  /// empty and failed drawing can be seen. A launch sets it; the failed state's retry clears it.
  public var forced: PMLoadStatus?
  public private(set) var notice: Notice?

  public var servicesFilter = ServicesFilter()
  public var deploysFilter = DeploysFilter()
  public var incidentsFilter = IncidentsFilter()
  public var rulesFilter = RulesFilter()
  public var auditFilter = AuditFilter()
  public var logsFilter = LogsFilter()

  /// The service tab's section and the charts' window, by service.
  public var serviceTab = "overview"
  public var serviceWindow: WindowId?

  /// The forms being filled in, and whether each has been submitted once.
  public var deployDraft = DeployDraft()
  public var deployTried = false
  public var incidentDraft = IncidentDraft()
  public var incidentTried = false
  public var ruleDraft = RuleDraft()
  public var ruleTried = false
  /// The rule the open form edits, or nil for a new one.
  public var editing: String?
  public var tokenName = ""
  public var tokenScopes: [String] = ["metrics:read"]
  public var tokenExpiry = "90"
  public var tokenTried = false

  /// The deploys whose archived record has failed to load once this launch.
  public var retried: Set<String> = []

  public init(store: OpsStore) {
    self.store = store
    store.onHappening = { [weak self] happening in self?.told(happening) }
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  public var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == store.state.settings.pairing } ?? .terminal_petrol
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  public var colorScheme: ColorScheme? {
    switch store.state.settings.mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  public var format: Format { Format(zone: store.state.settings.clock) }

  /// The state a data screen shows: the forced one while one is set, its first load's while it
  /// has not loaded this launch, and its own after.
  public func shown(_ natural: PMLoadStatus, page: String) -> PMLoadStatus {
    if let forced { return forced }
    return store.loaded.contains(page) ? natural : .loading
  }

  /// Marks a page loaded after its first load's wait.
  public func load(_ page: String) async {
    guard !store.loaded.contains(page) else { return }
    if store.loadSeconds > 0 {
      try? await Task.sleep(for: .seconds(store.loadSeconds))
    }
    store.loaded.insert(page)
  }

  public func retry() { forced = nil }

  // MARK: The Toast

  public func announce(
    _ title: String, tone: PMToastTone = .neutral, action: PMToastAction? = nil,
    seconds: Double = 4
  ) {
    notice = Notice(
      id: (notice?.id ?? 0) + 1, title: title, tone: tone, action: action, seconds: seconds)
  }

  /// Clears the notice `id`. A Toast calls this after its action runs, when the action may
  /// already have put up the next notice, which stays.
  public func dismissNotice(_ id: Int? = nil) {
    if id == nil || notice?.id == id { notice = nil }
  }

  private func told(_ happening: Happening) {
    switch happening {
    case .deployEnded(let id, let status):
      guard store.state.settings.notifyDeploys, store.signedIn, let deploy = store.deploy(id)
      else { return }
      let name = store.catalog.service(deploy.serviceId)?.name ?? deploy.serviceId
      let open = PMToastAction(label: words.common.open) { [weak self] in
        self?.openDeploy(id)
      }
      if status == .failed {
        announce(words.deployFailed(name, deploy.version), tone: .danger, action: open, seconds: 6)
      } else if deploy.strategy == .rollback {
        announce(
          words.rollbackDone(name, deploy.version, deploy.env), tone: .success, action: open,
          seconds: 6)
      } else {
        announce(
          words.deployDone(name, deploy.version, deploy.env), tone: .success, action: open,
          seconds: 6)
      }
    }
  }

  // MARK: Going places

  /// Opens a deploy over the screen shown, unless it is already the screen in front.
  public func openDeploy(_ id: String) {
    if router.stack(router.tab).last == .deploy(id) { return }
    router.open(.deploy(id))
  }

  /// The destination an audit entry's web address names.
  public func destination(_ href: String) -> Destination? {
    let parts = href.split(separator: "/").map(String.init)
    guard let first = parts.first else { return nil }
    let id = parts.count > 1 ? parts[1] : nil
    switch first {
    case "deploys": return id.map { .deploy($0) }
    case "incidents": return id.map { .incident($0) }
    case "services": return id.map { .service($0) }
    case "alerts": return id.map { .rule($0) } ?? .rules
    case "access": return .access
    case "logs": return .logs(id ?? "all")
    default: return nil
    }
  }

  public func signIn(_ accountId: String) {
    store.signIn(accountId)
    router.home()
  }

  public func signOut() {
    store.signOut()
    router.home()
    notice = nil
  }

  // MARK: Forms

  /// Opens the deploy form, for a service when one is named.
  public func startDeploy(serviceId: String? = nil) {
    deployDraft = DeployDraft()
    deployDraft.serviceId = serviceId
    deployDraft.env = store.env
    deployTried = false
    router.sheet = .newDeploy
  }

  public func declareIncident(serviceId: String? = nil) {
    incidentDraft = IncidentDraft()
    incidentDraft.env = store.env
    incidentDraft.serviceIds = serviceId.map { [$0] } ?? []
    incidentTried = false
    router.sheet = .newIncident
  }

  /// Opens the rule form, new, for a service, or as a copy of a rule.
  public func newRule(serviceId: String? = nil, copyOf rule: AlertRule? = nil) {
    if let rule {
      ruleDraft = RuleDraft(rule)
      ruleDraft.name = words.rule.copyOf(rule.name)
    } else {
      ruleDraft = RuleDraft()
      ruleDraft.serviceId = serviceId
    }
    editing = nil
    ruleTried = false
    router.sheet = .newRule
  }

  /// Opens a rule to edit, pushed on the tab shown unless `push` is false.
  public func editRule(_ id: String, push: Bool = true) {
    if let rule = store.rule(id) {
      ruleDraft = RuleDraft(rule)
      editing = id
      ruleTried = false
    }
    if push { router.open(.rule(id)) }
  }

  public func newToken() {
    tokenName = ""
    tokenScopes = ["metrics:read"]
    tokenExpiry = "90"
    tokenTried = false
    router.sheet = .newToken
  }
}
