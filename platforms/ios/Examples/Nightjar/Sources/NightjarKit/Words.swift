// Every word a person reads in Nightjar, in one place, as the web app's
// `words.ts` has them. A sentence with a number or a name in it is a
// function of them. The emitted screens read these structs from their
// models, so no screen writes words of its own.

import Foundation

func plural(_ count: Int, _ one: String, _ many: String? = nil) -> String {
  "\(count) \(count == 1 ? one : many ?? "\(one)s")"
}

public struct Words: Sendable {
  public static let shared = Words()

  public let common = CommonWords()
  public let shell = ShellWords()
  public let signIn = SignInWords()
  public let overview = OverviewWords()
  public let services = ServicesWords()
  public let service = ServiceWords()
  public let deploys = DeploysWords()
  public let newDeploy = NewDeployWords()
  public let deploy = DeployWords()
  public let incidents = IncidentsWords()
  public let newIncident = NewIncidentWords()
  public let incident = IncidentWords()
  public let more = MoreWords()
  public let logs = LogsWords()
  public let alerts = AlertsWords()
  public let rule = RuleWords()
  public let access = AccessWords()
  public let audit = AuditWords()
  public let settings = SettingsWords()
  public let missing = MissingWords()

  // MARK: Names of things

  public func env(_ env: Env) -> String {
    switch env {
    case .production: "Production"
    case .staging: "Staging"
    case .development: "Development"
    }
  }

  public func health(_ health: Health) -> String {
    switch health {
    case .healthy: "Healthy"
    case .degraded: "Degraded"
    case .down: "Down"
    }
  }

  public func tier(_ tier: Tier) -> String {
    switch tier {
    case .critical: "Critical"
    case .standard: "Standard"
    case .internal: "Internal"
    }
  }

  public func window(_ window: WindowId) -> String {
    switch window {
    case .m15: "15 min"
    case .h1: "1 hour"
    case .h6: "6 hours"
    case .h24: "24 hours"
    }
  }

  public func windowSentence(_ window: WindowId) -> String {
    switch window {
    case .m15: "the last 15 minutes"
    case .h1: "the last hour"
    case .h6: "the last 6 hours"
    case .h24: "the last 24 hours"
    }
  }

  public func status(_ status: DeployStatus) -> String {
    switch status {
    case .running: "Running"
    case .paused: "Paused"
    case .succeeded: "Succeeded"
    case .failed: "Failed"
    case .rolledBack: "Rolled back"
    }
  }

  public func step(_ step: Step) -> String {
    switch step.kind {
    case .build: "Pull image"
    case .migrate: "Migrate"
    case .canary: "Canary 5%"
    case .bake: "Bake"
    case .shift: "Shift traffic"
    case .rollout: "Roll out \(step.traffic)%"
    case .verify: "Verify"
    }
  }

  public func strategy(_ strategy: Strategy) -> String {
    switch strategy {
    case .rolling: "Rolling"
    case .canary: "Canary"
    case .rollback: "Rollback"
    }
  }

  public func severity(_ severity: Severity) -> String {
    switch severity {
    case .sev1: "SEV 1"
    case .sev2: "SEV 2"
    case .sev3: "SEV 3"
    }
  }

  public func severityHelp(_ severity: Severity) -> String {
    switch severity {
    case .sev1: "Customers cannot use a core feature. Everyone on call is paged."
    case .sev2: "A feature is degraded or slow for many customers."
    case .sev3: "A minor fault with a workaround, or a risk to watch."
    }
  }

  public func incidentStatus(_ status: IncidentStatus) -> String {
    switch status {
    case .investigating: "Investigating"
    case .identified: "Identified"
    case .monitoring: "Monitoring"
    case .resolved: "Resolved"
    }
  }

  public func ruleState(_ state: RuleState) -> String {
    switch state {
    case .firing: "Firing"
    case .pending: "Pending"
    case .ok: "OK"
    case .muted: "Muted"
    case .off: "Off"
    }
  }

  public func metric(_ metric: RuleMetric) -> String {
    switch metric {
    case .errorRate: "Error rate"
    case .p95: "p95 latency"
    case .rps: "Requests"
    case .cpu: "CPU"
    }
  }

  public func unit(_ metric: RuleMetric) -> String {
    switch metric {
    case .errorRate, .cpu: "%"
    case .p95: "ms"
    case .rps: "req/s"
    }
  }

  public func comparison(_ comparison: Comparison) -> String {
    comparison == .above ? "above" : "below"
  }

  public func ruleSeverity(_ severity: RuleSeverity) -> String {
    severity == .page ? "Page" : "Ticket"
  }

  /// A rule's condition as one line: `Error rate above 2% for 2m`.
  public func condition(_ rule: AlertRule) -> String {
    "\(metric(rule.metric)) \(comparison(rule.comparison)) \(value(rule.threshold, rule.metric)) for \(Format.span(rule.forSeconds * 1000))"
  }

  /// A metric's value in its unit: 4.70%, 210 ms, 460 req/s.
  public func value(_ value: Double, _ metric: RuleMetric) -> String {
    switch metric {
    case .errorRate, .cpu:
      let rounded = (value * 100).rounded() / 100
      return rounded == rounded.rounded()
        ? "\(Int(rounded))%" : String(format: "%.2f%%", rounded)
    case .p95: return "\(Format.count(value)) ms"
    case .rps: return "\(Format.count(value)) req/s"
    }
  }

  static let auditActions: [String: String] = [
    "session.started": "signed in",
    "session.ended": "signed out",
    "deploy.started": "started a deploy",
    "deploy.finished": "finished a deploy",
    "deploy.failed": "stopped a failed deploy",
    "deploy.paused": "paused a deploy",
    "deploy.resumed": "resumed a deploy",
    "deploy.rolled_back": "rolled back a deploy",
    "instance.restarted": "restarted an instance",
    "incident.declared": "declared an incident",
    "incident.updated": "updated an incident",
    "incident.resolved": "resolved an incident",
    "incident.reopened": "reopened an incident",
    "rule.created": "created an alert rule",
    "rule.updated": "changed an alert rule",
    "rule.enabled": "switched on an alert rule",
    "rule.disabled": "switched off an alert rule",
    "rule.muted": "muted an alert rule",
    "rule.unmuted": "unmuted an alert rule",
    "rule.deleted": "deleted an alert rule",
    "rule.restored": "restored an alert rule",
    "token.created": "created a token",
    "token.rotated": "rotated a token",
    "token.revoked": "revoked a token",
    "token.restored": "restored a token",
    "token.used": "used a token",
    "config.viewed": "read a configuration",
  ]

  /// What an audit entry reads as: "Imani Okoro started a deploy".
  public func auditSentence(_ name: String, _ action: String) -> String {
    "\(name) \(Self.auditActions[action] ?? action)"
  }

  public func source(_ source: AuditSource) -> String {
    switch source {
    case .console: "Console"
    case .cli: "CLI"
    case .api: "API"
    }
  }

  public func deployDone(_ name: String, _ version: String, _ env: Env) -> String {
    "\(name) \(version) is live in \(env.rawValue)"
  }

  public func deployFailed(_ name: String, _ version: String) -> String {
    "\(name) \(version) failed and was not rolled out"
  }

  public func rollbackDone(_ name: String, _ version: String, _ env: Env) -> String {
    "\(name) is back on \(version) in \(env.rawValue)"
  }
}

public struct CommonWords: Sendable {
  public let refresh = "Refresh"
  public let cancel = "Cancel"
  public let close = "Close"
  public let copy = "Copy"
  public let copied = "Copied"
  public let loading = "Loading"
  public let never = "Never"
  public let none = "None"
  public let allServices = "All services"
  public let service = "Service"
  public let environment = "Environment"
  public let retry = "Try again"
  public let undo = "Undo"
  public let open = "Open"
  public let failure = "This did not load. Nothing you changed is lost."
}

public struct ShellWords: Sendable {
  public let overview = "Overview"
  public let services = "Services"
  public let deploys = "Deploys"
  public let incidents = "Incidents"
  public let more = "More"
  public let pause = "Pause live data"
  public let resume = "Resume live data"
  public let openIncident = "Open incident"
  public func incidentBanner(_ id: String, _ severity: String, _ title: String, _ age: String)
    -> String
  {
    "\(severity) · \(id) · \(title). Open for \(age)."
  }
  public func moreIncidents(_ count: Int) -> String { " \(plural(count, "more incident")) open." }
  public func pausedBanner(_ time: String) -> String {
    "Live data is paused. Every screen shows \(time), and nothing arrives until you resume."
  }
  public let resumeShort = "Resume"
}

public struct SignInWords: Sendable {
  public let title = "Sign in to Nightjar"
  public let description =
    "This is a demo with stand-in accounts. Pick one: nothing is sent anywhere, and what you do is kept on this phone."
  public let accounts = "Account"
  public func submit(_ name: String) -> String { "Continue as \(name)" }
  public let footer = "Parcelwise platform team · internal"
}

public struct OverviewWords: Sendable {
  public let title = "Overview"
  public func description(_ env: String, _ window: String) -> String { "\(env), \(window)." }
  public let window = "Time window"
  public let environment = "Environment"
  public let loading = "Loading the fleet"
  public let healthy = "Healthy services"
  public func healthyValue(_ healthy: Int, _ total: Int) -> String { "\(healthy) of \(total)" }
  public let allHealthy = "Every service is inside its limits"
  public func degraded(_ names: String) -> String { "Not healthy: \(names)" }
  public let requests = "Requests"
  public let requestsNote = "Across every service"
  public let errors = "Error rate"
  public let deltaHour = "in an hour"
  public let latency = "Slowest critical p95"
  public func latencyNote(_ name: String) -> String { "Set by \(name)" }
  public let traffic = "Traffic by team"
  public func trafficLabel(_ window: String) -> String { "Requests a second by team over \(window)" }
  public let trafficMeasure = "Requests a second"
  public let time = "Time"
  public let servicesTitle = "Services"
  public func serviceLine(_ team: String, _ errors: String, _ p95: String, _ rate: String)
    -> String
  {
    "\(team) · \(rate) · \(errors) errors · p95 \(p95)"
  }
  public func trendLabel(_ name: String, _ direction: String) -> String {
    "\(name) requests, \(direction)"
  }
  public let rising = "rising"
  public let falling = "falling"
  public let steady = "steady"
  public let errorsTitle = "Errors by service and hour"
  public let errorsLabel = "Error rate of each service in each of the last twelve hours"
  public let errorsHint = "Tap a cell to open its service."
  public let service = "Service"
  public let hour = "Hour"
  public let rollouts = "Rolling out"
  public let noRollouts = "Nothing is rolling out."
  public func rolloutLabel(_ name: String, _ version: String) -> String {
    "\(name) \(version) rollout"
  }
  public func rolloutStep(_ step: String, _ left: String) -> String { "\(step) · about \(left) left" }
  public func rolloutPaused(_ step: String) -> String { "Paused at \(step)" }
  public let incidents = "Open incidents"
  public func noIncidents(_ age: String) -> String {
    "No open incidents. The last one was resolved \(age)."
  }
  public let noIncidentsEver = "No open incidents."
  public let alerts = "Firing alerts"
  public let noAlerts = "No rule is firing."
  public let activity = "Latest activity"
}

public struct ServicesWords: Sendable {
  public let title = "Services"
  public func description(_ count: Int, _ env: String) -> String {
    "\(plural(count, "service")) in \(env)."
  }
  public let deploy = "Start a deploy"
  public let search = "Search services"
  public let searchPlaceholder = "Name, team or language"
  public let team = "Team"
  public let anyTeam = "Any team"
  public let health = "Health"
  public let anyHealth = "Any health"
  public let list = "Services"
  public let emptyTitle = "No services match"
  public let emptyBody = "No service has that name, team or health in this environment."
  public let clear = "Clear filters"
  public func results(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(plural(total, "service"))"
  }
}

public struct ServiceWords: Sendable {
  public let tabsLabel = "Sections"
  public let overview = "Overview"
  public let instances = "Instances"
  public let config = "Configuration"
  public let releases = "Releases"
  public let deploy = "Deploy"
  public let more = "More actions"
  public let viewLogs = "View logs"
  public let newRule = "New alert rule"
  public let declare = "Declare an incident"
  public func running(_ version: String, _ age: String) -> String {
    "Running \(version), deployed \(age)"
  }
  public let neverDeployed = "Not deployed here yet"
  public let window = "Time window"
  public let latency = "Latency"
  public func latencyLabel(_ name: String, _ window: String) -> String {
    "\(name) latency over \(window)"
  }
  public let latencyMeasure = "Latency in milliseconds"
  public let errors = "Error rate"
  public func errorsLabel(_ name: String, _ window: String) -> String {
    "\(name) error rate over \(window)"
  }
  public let errorsMeasure = "Share of requests that fail"
  public func alertAt(_ name: String) -> String { "Alert: \(name)" }
  public let traffic = "Traffic by response"
  public func trafficLabel(_ name: String, _ window: String) -> String {
    "\(name) requests a second by response class over \(window)"
  }
  public let trafficMeasure = "Requests a second"
  public let ok = "2xx and 3xx"
  public let client = "4xx"
  public let server = "5xx"
  public let distribution = "Latency distribution"
  public func distributionLabel(_ name: String) -> String {
    "Latency of the last 400 requests to \(name)"
  }
  public let distributionNote = "A sample of the last 400 requests, drawn again every ten seconds."
  public let distributionAxis = "Latency (ms)"
  public let requests = "Requests"
  public let time = "Time"
  public let about = "About"
  public let team = "Team"
  public let tier = "Tier"
  public let language = "Language"
  public let repository = "Repository"
  public let budgetTitle = "This month"
  public let budget = "Error budget used"
  public func budgetText(_ used: Int) -> String { "\(used)% of the month’s budget" }
  public let budgetHigh = "High"
  public let budgetCritical = "Nearly spent"
  public let rules = "Alert rules"
  public let noRules = "No alert rule watches this service here."
  public func rulesLabel(_ name: String) -> String { "Alert rules for \(name)" }
  public func instancesLabel(_ name: String) -> String { "Instances of \(name)" }
  public let healthyInstance = "Healthy"
  public let restarting = "Restarting"
  public func instanceLine(_ zone: String, _ cpu: Int, _ memory: Int) -> String {
    "\(zone) · CPU \(cpu)% · memory \(memory)%"
  }
  public func upFor(_ time: String) -> String { "up \(time)" }
  public let cpu = "CPU"
  public let memory = "Memory"
  public let high = "High"
  public let critical = "Critical"
  public let restart = "Restart"
  public func restartTitle(_ id: String) -> String { "Restart \(id)?" }
  public let restartBody =
    "The instance stops taking requests, restarts and rejoins in about twenty seconds. The others carry its traffic."
  public let restartConfirm = "Restart instance"
  public func restarted(_ id: String) -> String { "Restarting \(id)" }
  public func drawerDescription(_ name: String, _ env: String) -> String {
    "An instance of \(name) in \(env)"
  }
  public let zone = "Zone"
  public let status = "Status"
  public let uptime = "Up for"
  public let version = "Version"
  public let started = "Started"
  public let image = "Image"
  public let shell = "Open a shell in it"
  public let copyShell = "Copy the shell command"
  public func configHeading(_ version: String, _ env: String) -> String {
    "Configuration of \(version) in \(env)"
  }
  public let configNote = "Secrets are listed by name only. Their values live in the vault."
  public func configTree(_ name: String) -> String { "\(name) configuration" }
  public let raw = "Show as JSON"
  public let copyJSON = "Copy the JSON"
  public let cli = "Read it from the command line"
  public let copyCli = "Copy the command"
  public let compare = "Compare two releases"
  public let from = "From"
  public let to = "To"
  public let what = "What to compare"
  public let configuration = "Configuration"
  public let code = "Code"
  public let same = "Pick two different releases to see what changed between them."
  public let noConfig = "These releases have the same configuration apart from the version."
  public func diffConfig(_ from: String, _ to: String) -> String {
    "Configuration from \(from) to \(to)"
  }
  public func diffCode(_ from: String, _ to: String) -> String { "Code from \(from) to \(to)" }
  public func between(_ count: Int) -> String { "\(plural(count, "release")) between them" }
  public let betweenLabel = "Releases between the two"
  public func by(_ name: String, _ when: String) -> String { "\(name) · \(when)" }
  public let runningMark = "running"
  public let deploysTitle = "Recent deploys here"
  public func deploysLabel(_ name: String, _ env: String) -> String {
    "Recent deploys of \(name) to \(env)"
  }
  public let noDeploys = "Nothing has been deployed here yet."
}

public struct DeploysWords: Sendable {
  public let title = "Deploys"
  public func description(_ count: String, _ env: String) -> String {
    "\(count) deploys to \(env) in the last six weeks."
  }
  public let start = "Start a deploy"
  public let search = "Search deploys"
  public let searchPlaceholder = "Version, person or note"
  public let service = "Service"
  public let anyService = "Any service"
  public let status = "Status"
  public let anyStatus = "Any status"
  public let list = "Deploys"
  public func line(_ id: String, _ strategy: String, _ by: String, _ ago: String) -> String {
    "\(id) · \(strategy) · \(by) · \(ago)"
  }
  public func progress(_ name: String, _ version: String) -> String {
    "How far \(name) \(version) has rolled out"
  }
  public let emptyTitle = "No deploys match"
  public let emptyBody = "No deploy to this environment has that service, status or text."
  public let clear = "Clear filters"
  public let pages = "Pages of deploys"
  public func results(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(plural(total, "deploy"))"
  }
}

public struct NewDeployWords: Sendable {
  public let title = "Start a deploy"
  public let description =
    "Roll a release out to one environment. You can pause it or roll it back while it runs."
  public let service = "Service"
  public let servicePlaceholder = "Choose a service"
  public let environment = "Environment"
  public let version = "Release"
  public let versionPlaceholder = "Choose a release"
  public func versionHelp(_ running: String?) -> String {
    running.map { "\($0) runs here now." } ?? "Nothing runs here yet."
  }
  public let runningMark = "running"
  public let strategy = "Strategy"
  public let rolling = "Rolling: replace instances a quarter at a time"
  public let canary = "Canary: send 5% of traffic first, watch, then roll out"
  public let bake = "Watch the canary for"
  public let bakeHelp =
    "Between ten seconds and thirty minutes. The rollout continues by itself when it ends."
  public let note = "Note"
  public let noteHelp = "Optional. Shown on the deploy and in the audit trail."
  public let notePlaceholder = "Why this release, why now"
  public let submit = "Start deploy"
  public let cancel = "Cancel"
  public func summary(_ name: String, _ version: String, _ env: String, _ from: String?, _ count: Int)
    -> String
  {
    from.map {
      "\(name) \(version) will replace \($0) on \(plural(count, "instance")) in \(env)."
    } ?? "\(name) \(version) will start on \(plural(count, "instance")) in \(env)."
  }
  public let errorsTitle = "The deploy cannot start yet"
  public let errorService = "Choose a service"
  public let errorVersion = "Choose a release"
  public func errorSame(_ version: String) -> String { "\(version) is already running there" }
  public let errorBusy =
    "Another deploy of this service is running there. Wait for it or roll it back."
  public let errorBake = "Give the canary between ten seconds and thirty minutes"
  public func started(_ name: String, _ version: String) -> String { "Started \(name) \(version)" }
}

public struct DeployWords: Sendable {
  public let failedTitle = "This deploy’s record did not load"
  public let failedBody =
    "The archive that holds deploys this old did not answer in time. Nothing is wrong with the deploy itself."
  public func title(_ name: String, _ version: String) -> String { "\(name) \(version)" }
  public func by(_ name: String, _ when: String) -> String { "Started by \(name) \(when)" }
  public let pause = "Pause"
  public let resume = "Resume"
  public let rollBack = "Roll back"
  public func rollTitle(_ name: String, _ to: String) -> String { "Roll \(name) back to \(to)?" }
  public func rollBody(_ from: String, _ to: String, _ env: String) -> String {
    "Traffic in \(env) moves off \(from) and back to \(to), whose instances are still warm. It takes about twenty seconds, and \(from) stays available to deploy again."
  }
  public func rollConfirm(_ to: String) -> String { "Roll back to \(to)" }
  public func rollWith(_ name: String) -> String { "Type \(name) to confirm a production rollback" }
  public let rollWithError = "That is not the service’s name"
  public func rollStarted(_ to: String) -> String { "Rolling back to \(to)" }
  public let paused = "Rollout paused"
  public let resumed = "Rollout resumed"
  public let steps = "Steps"
  public func progress(_ name: String, _ version: String) -> String { "\(name) \(version) rollout" }
  public func stepOf(_ index: Int, _ count: Int, _ step: String) -> String {
    "Step \(index) of \(count): \(step)"
  }
  public func elapsed(_ time: String) -> String { "\(time) so far" }
  public func left(_ time: String) -> String { "about \(time) left" }
  public func took(_ time: String) -> String { "Took \(time)" }
  public func failedAt(_ step: String) -> String {
    "Failed at \(step). The new instances did not pass their readiness check, so the old ones kept all traffic."
  }
  public let rolledBackBy = "This deploy was rolled back."
  public let seeRollback = "Open the rollback"
  public let rollbackOf = "This is a rollback."
  public let seeOriginal = "Open the deploy it undid"
  public func worse(_ now: String, _ before: String) -> String {
    "The error rate is \(now). It was \(before) before this release took traffic."
  }
  public let worseTitle = "This release looks worse than the one before"
  public let output = "Output"
  public func outputLabel(_ name: String, _ version: String) -> String {
    "Output of the \(name) \(version) deploy"
  }
  public let changes = "Changes"
  public func changesFrom(_ from: String) -> String { "Compared with \(from), which ran before." }
  public let noChanges =
    "This is the first version deployed here, so there is nothing to compare it with."
  public let what = "What to compare"
  public let code = "Code"
  public let configuration = "Configuration"
  public func diffCode(_ from: String, _ to: String) -> String { "Code from \(from) to \(to)" }
  public func diffConfig(_ from: String, _ to: String) -> String {
    "Configuration from \(from) to \(to)"
  }
  public let details = "Details"
  public let service = "Service"
  public let environment = "Environment"
  public let version = "Version"
  public let previous = "Replaces"
  public let strategy = "Strategy"
  public let bake = "Canary watch"
  public let startedBy = "Started by"
  public let started = "Started"
  public let commit = "Commit"
  public let note = "Note"
  public let number = "Deploy"
  public let stepDone = "Done"
  public let stepFailed = "Failed"
  public let stepNow = "Now"
  public let stepWaiting = "Waiting"
  public func stepTakes(_ time: String) -> String { "About \(time)" }
  public func stepsLabel(_ name: String, _ version: String) -> String {
    "Steps of the \(name) \(version) deploy"
  }
  public let openService = "Open the service"
}

public struct IncidentsWords: Sendable {
  public let title = "Incidents"
  public func description(_ open: Int) -> String {
    open == 0
      ? "Nothing is open. The last six weeks are below." : "\(plural(open, "incident")) open now."
  }
  public let declare = "Declare an incident"
  public let search = "Search incidents"
  public let searchPlaceholder = "Title, number or service"
  public let show = "Show"
  public let all = "All"
  public let open = "Open"
  public let resolved = "Resolved"
  public let severity = "Severity"
  public let anySeverity = "Any severity"
  public let list = "Incidents"
  public let ongoing = "ongoing"
  public func line(_ status: String, _ services: String, _ lasted: String) -> String {
    "\(status) · \(services) · \(lasted)"
  }
  public let emptyTitle = "No incidents match"
  public let emptyBody = "No incident has that text, state or severity."
  public let clear = "Clear filters"
  public let noneOpenTitle = "Nothing is open"
  public let noneOpenBody = "Every incident is resolved. Show all of them to read the past ones."
  public func results(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(plural(total, "incident"))"
  }
  public func lasted(_ time: String, ongoing: Bool) -> String {
    ongoing ? "\(time), ongoing" : "lasted \(time)"
  }
}

public struct NewIncidentWords: Sendable {
  public let title = "Declare an incident"
  public let description =
    "Declaring raises a banner on every screen and makes you the commander. Do it early: an incident that turns out small costs little."
  public let name = "What is happening"
  public let nameHelp = "One line a person outside the team would understand."
  public let namePlaceholder = "Label purchases failing for some shippers"
  public let severity = "Severity"
  public let environment = "Environment"
  public let services = "Affected services"
  public let servicesPlaceholder = "Choose one or more"
  public let summary = "What you know so far"
  public let summaryHelp = "This becomes the first entry on the timeline."
  public let summaryPlaceholder = "What you saw, since when, and what you are checking first"
  public let submit = "Declare incident"
  public let cancel = "Cancel"
  public let errorsTitle = "The incident cannot be declared yet"
  public let errorTitle = "Say what is happening"
  public let errorServices = "Choose at least one affected service"
  public let errorSummary = "Write what you know so far"
  public func declared(_ id: String) -> String { "\(id) declared. You are the commander." }
}

public struct IncidentWords: Sendable {
  public func meta(_ commander: String, _ when: String) -> String {
    "\(commander) commanding · started \(when)"
  }
  public func lasted(_ time: String) -> String { "Lasted \(time)" }
  public func openFor(_ time: String) -> String { "Open for \(time)" }
  public let timeline = "Timeline"
  public func timelineLabel(_ id: String) -> String { "Timeline of \(id)" }
  public func updateTitle(_ status: String, _ name: String) -> String { "\(status) · \(name)" }
  public let post = "Post an update"
  public let status = "Status"
  public let text = "Update"
  public let textPlaceholder = "What changed, what you tried, what happens next"
  public let textError = "Write the update before you post it"
  public let send = "Post update"
  public let posted = "Update posted"
  public let resolve = "Resolve"
  public func resolveTitle(_ id: String) -> String { "Resolve \(id)?" }
  public let resolveBody =
    "Resolving takes the banner down for everyone and stops the clock. You can reopen it straight after if the fault comes back."
  public let resolveConfirm = "Resolve incident"
  public let resolveDefault = "The fault is fixed and the services have been steady since."
  public func resolved(_ id: String) -> String { "\(id) resolved" }
  public let reopen = "Reopen"
  public func reopened(_ id: String) -> String { "\(id) reopened" }
  public let review = "Review"
  public let reviewSummary = "What happened"
  public let reviewImpact = "Who was affected"
  public let reviewCause = "Root cause"
  public let reviewFollowUps = "Follow-ups"
  public let noReview = "The review is written within five working days of an incident ending."
  public let details = "Details"
  public let number = "Incident"
  public let severity = "Severity"
  public let environment = "Environment"
  public let commander = "Commander"
  public let started = "Started"
  public let resolvedAt = "Resolved"
  public let services = "Affected services"
  public func servicesLabel(_ id: String) -> String { "Services affected by \(id)" }
  public let command = "Follow from a terminal"
  public let copyCommand = "Copy the command"
}

public struct MoreWords: Sendable {
  public let title = "More"
  public let description = "Everything else the console holds."
  public let list = "More pages"
  public let logs = "Logs"
  public let logsLine = "The live tail of every service"
  public let alerts = "Alert rules"
  public func alertsLine(_ count: Int, _ firing: Int) -> String {
    firing == 0 ? "\(plural(count, "rule")), none firing" : "\(plural(count, "rule")), \(firing) firing"
  }
  public let access = "Access"
  public func accessLine(_ count: Int) -> String { "\(plural(count, "API token")) and the command line" }
  public let audit = "Audit trail"
  public let auditLine = "Every change anyone makes, newest first"
  public let settings = "Settings"
  public let settingsLine = "Your name, appearance, data and sign out"
}

public struct LogsWords: Sendable {
  public let title = "Logs"
  public func description(_ env: String, _ lines: String) -> String {
    "Live tail of \(env). \(lines) lines held."
  }
  public let streams = "Streams"
  public let back = "All streams"
  public let search = "Filter lines"
  public let searchPlaceholder = "Text in a line"
  public let level = "Level"
  public let all = "All"
  public let warnings = "Warnings"
  public let errors = "Errors"
  public let allServices = "All services"
  public let allDescription = "Every service, interleaved"
  public func lines(_ count: String) -> String { "\(count) lines" }
  public func errorCount(_ count: Int) -> String { plural(count, "error") }
  public let pause = "Pause tail"
  public let resume = "Resume tail"
  public let wrap = "Wrap long lines"
  public let jump = "Jump to the latest line"
  public func logLabel(_ name: String) -> String { "\(name) log" }
  public let emptyTitle = "Pick a stream"
  public let emptyBody = "Choose every service or one of them to follow its log here."
  public let noneTitle = "No lines match"
  public func noneBody(_ stream: String) -> String {
    "Nothing in the lines held for \(stream) matches the filter. New lines that match will appear here."
  }
  public let clear = "Clear the filter"
  public func pausedNote(_ time: String) -> String {
    "Tail paused at \(time). Lines written since are held back until you resume."
  }
}

public struct AlertsWords: Sendable {
  public let title = "Alert rules"
  public func description(_ count: Int, _ firing: Int, _ env: String) -> String {
    firing == 0
      ? "\(plural(count, "rule")) watch \(env). None is firing."
      : "\(plural(count, "rule")) watch \(env). \(firing) firing now."
  }
  public let create = "New rule"
  public let search = "Search rules"
  public let searchPlaceholder = "Rule or service"
  public let state = "State"
  public let anyState = "Any state"
  public let list = "Alert rules"
  public func line(_ service: String, _ condition: String) -> String { "\(service) · \(condition)" }
  public func now(_ value: String) -> String { "now \(value)" }
  public let edit = "Edit"
  public let duplicate = "Duplicate"
  public let mute = "Mute for an hour"
  public let unmute = "Unmute"
  public let switchOff = "Switch off"
  public let switchOn = "Switch on"
  public let delete = "Delete"
  public func deleteTitle(_ name: String) -> String { "Delete \(name)?" }
  public let deleteBody =
    "The rule stops watching straight away. Its past firings stay in the audit trail."
  public let deleteConfirm = "Delete rule"
  public func deleted(_ name: String) -> String { "Deleted \(name)" }
  public func restored(_ name: String) -> String { "Restored \(name)" }
  public func muted(_ name: String) -> String { "\(name) is muted for an hour" }
  public func unmuted(_ name: String) -> String { "\(name) is unmuted" }
  public func switchedOff(_ name: String) -> String { "\(name) is off" }
  public func switchedOn(_ name: String) -> String { "\(name) is on" }
  public let emptyTitle = "No rules match"
  public let emptyBody = "No rule in this environment has that text or state."
  public let noneTitle = "No rules watch this environment"
  public let noneBody = "A rule pages someone when a service’s numbers stay wrong for a while."
  public let clear = "Clear filters"
  public func results(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(plural(total, "rule"))"
  }
}

public struct RuleWords: Sendable {
  public let newTitle = "New alert rule"
  public func editTitle(_ name: String) -> String { "Edit \(name)" }
  public func description(_ env: String) -> String {
    "The rule watches one service in \(env) and fires when its condition holds for the whole duration."
  }
  public let name = "Name"
  public let namePlaceholder = "Rates error rate"
  public let service = "Service"
  public let servicePlaceholder = "Choose a service"
  public let metric = "Metric"
  public let comparison = "Fires when the value is"
  public let above = "Above"
  public let below = "Below"
  public let threshold = "Threshold"
  public let duration = "For at least"
  public let durationHelp = "Thirty seconds or longer. A longer duration ignores short spikes."
  public let severity = "When it fires"
  public let page = "Page: wake whoever is on call"
  public let ticket = "Ticket: open a ticket for working hours"
  public let channels = "Send to"
  public let notes = "What to do"
  public let notesHelp = "Optional. Shown to the person the rule pages."
  public let notesPlaceholder = "Where to look first, and when to roll back"
  public let preview = "The last hour against this rule"
  public func previewLabel(_ metric: String, _ name: String) -> String {
    "\(metric) of \(name) over the last hour, with the rule’s threshold"
  }
  public let previewEmpty = "Choose a service to see how the rule would have read the last hour."
  public func previewNow(_ state: String, _ value: String) -> String {
    "It would be \(state) now, at \(value)."
  }
  public let thresholdLine = "Threshold"
  public let time = "Time"
  public let save = "Save rule"
  public let create = "Create rule"
  public let cancel = "Cancel"
  public let actions = "Rule actions"
  public let state = "State now"
  public let errorsTitle = "The rule cannot be saved yet"
  public let errorName = "Give the rule a name"
  public let errorService = "Choose the service to watch"
  public let errorThreshold = "Set a threshold"
  public let errorThresholdRange =
    "A percentage is between 0 and 100, and no threshold is below zero"
  public let errorDuration = "Say how long the condition must hold"
  public let errorDurationRange = "The shortest duration is thirty seconds"
  public let errorChannels = "Choose at least one place to send it"
  public func saved(_ name: String) -> String { "Saved \(name)" }
  public func created(_ name: String) -> String { "Created \(name)" }
  public func copyOf(_ name: String) -> String { "\(name) (copy)" }
}

public struct AccessWords: Sendable {
  public let title = "Access"
  public let description =
    "API tokens let the CLI, the release robot and your scripts act on Nightjar. A secret is shown in full only to the person who asks for it."
  public let create = "New token"
  public let list = "API tokens"
  public func line(_ prefix: String, _ scopes: String) -> String { "\(prefix)… · \(scopes)" }
  public func used(_ when: String) -> String { "used \(when)" }
  public let neverUsed = "Never used"
  public let never = "Never"
  public let expired = "Expired"
  public func expiresIn(_ time: String) -> String { "in \(time)" }
  public let reveal = "Show the secret"
  public let rotate = "Rotate"
  public let revoke = "Revoke"
  public let name = "Token"
  public let prefix = "Starts with"
  public let scopes = "Can"
  public let by = "Created by"
  public let created = "Created"
  public let lastUsed = "Last used"
  public let expires = "Expires"
  public let formTitle = "New token"
  public let formDescription =
    "Give it the fewest scopes that do the job. You can rotate or revoke it at any time."
  public let formName = "Name"
  public let formNameHelp = "What uses it, so the next person knows what breaks if it is revoked."
  public let formNamePlaceholder = "Nightly export job"
  public let formScopes = "Scopes"
  public let formExpiry = "Expires"
  public let in30 = "In 30 days"
  public let in90 = "In 90 days"
  public let submit = "Create token"
  public let errorsTitle = "The token cannot be created yet"
  public let errorName = "Name the token"
  public let errorScopes = "Choose at least one scope"
  public func createdTitle(_ name: String) -> String { "\(name) is ready" }
  public func secretTitle(_ name: String) -> String { "Secret of \(name)" }
  public func rotatedTitle(_ name: String) -> String { "\(name) has a new secret" }
  public let secretDescription =
    "Anyone with this secret can act as the token. Put it straight into your secret store."
  public let field = "Secret"
  public let toggle = "Show the secret"
  public let copySecret = "Copy the secret"
  public let usage = "Use it from a terminal"
  public let copyUsage = "Copy the commands"
  public let done = "Done"
  public func rotateTitle(_ name: String) -> String { "Rotate \(name)?" }
  public let rotateBody =
    "The old secret stops working at once. Anything that still uses it fails until it has the new one."
  public let rotateConfirm = "Rotate token"
  public func revokeTitle(_ name: String) -> String { "Revoke \(name)?" }
  public let revokeBody = "The token stops working at once, and whatever uses it will fail."
  public let revokeConfirm = "Revoke token"
  public func revokeWith(_ name: String) -> String { "Type \(name) to confirm" }
  public let revokeWithError = "That is not the token’s name"
  public func revoked(_ name: String) -> String { "Revoked \(name)" }
  public func restored(_ name: String) -> String { "Restored \(name)" }
  public let emptyTitle = "No tokens yet"
  public let emptyBody = "Create a token to let the CLI or a script act on Nightjar."
  public let cliTitle = "Set up the CLI"
  public let cliBody = "Install the command, then sign in with a token that can do what you need."
  public let cliLabel = "Install and sign in"
}

public struct AuditWords: Sendable {
  public let title = "Audit trail"
  public let description =
    "Every change anyone makes through the console, the CLI or the API, newest first. Entries cannot be edited or removed."
  public let search = "Search the trail"
  public let searchPlaceholder = "What it was done to"
  public let actor = "Person"
  public let anyActor = "Anyone"
  public let kind = "Kind"
  public let anyKind = "Any kind"
  public let kinds: [(String, String)] = [
    ("deploy", "Deploys"), ("incident", "Incidents"), ("rule", "Alert rules"),
    ("token", "Tokens"), ("instance", "Instances"), ("session", "Sign-ins"),
    ("config", "Configuration"),
  ]
  public let list = "Audit trail"
  public func matching(_ count: String) -> String { "\(count) matching" }
  public func position(_ first: String, _ last: String) -> String { "\(first)–\(last)" }
  public let pages = "Pages of the audit trail"
  public let newer = "Newer"
  public let older = "Older"
  public let end = "You have reached the oldest entry."
  public let emptyTitle = "No entries match"
  public let emptyBody = "Nothing in the trail has that person, kind or text."
  public let clear = "Clear filters"
  public func entryTitle(_ id: String) -> String { "Entry \(id)" }
  public let when = "When"
  public let who = "Who"
  public let what = "What"
  public let target = "To"
  public let through = "Through"
  public let address = "From address"
  public let openTarget = "Open it"
  public let record = "The record as stored"
  public func recordLabel(_ id: String) -> String { "Stored record of entry \(id)" }
}

public struct SettingsWords: Sendable {
  public let title = "Settings"
  public let description = "Each change applies at once and is kept on this phone."
  public let account = "Account"
  public let name = "Display name"
  public let nameHelp = "Shown on deploys, incident updates and the audit trail."
  public let renamed = "Name changed"
  public let role = "Role"
  public let signOut = "Sign out"
  public let signOutHelp = "Your changes stay on this phone for when you come back."
  public let signOutTitle = "Sign out of Nightjar?"
  public let signOutBody = "You can sign back in as any of the stand-in accounts."
  public let look = "Appearance"
  public let system = "Design system"
  public let systemHelp = "The shape, type and spacing of everything."
  public let palette = "Palette"
  public let paletteHelp = "The colour the system wears."
  public let mode = "Mode"
  public let modeHelp = "Dark is the default here. Light is drawn with the same care."
  public let light = "Light"
  public let dark = "Dark"
  public let followDevice = "Device"
  public let density = "Density"
  public let densityHelp = "How tightly lists and forms are packed."
  public let densitySystem = "The system’s own"
  public let compact = "Compact"
  public let standard = "Standard"
  public let comfortable = "Comfortable"
  public let console = "Console"
  public let environment = "Environment"
  public let environmentHelp = "Which environment the overview, services, deploys and logs show."
  public let clock = "Clock"
  public let clockHelp = "The zone every time on charts, logs and lists is written in."
  public let utc = "UTC"
  public let local = "Local time"
  public let window = "Chart window"
  public let windowHelp = "How far back a service’s charts reach when you open one."
  public let wrap = "Wrap long log lines"
  public let wrapHelp = "Off keeps one line per entry and scrolls sideways inside the log."
  public let live = "Live data"
  public let liveHelp = "Pausing freezes every chart, log and rollout at this moment."
  public let notify = "Notifications"
  public let deploys = "Deploys that finish or fail"
  public let deploysHelp = "A message on any screen when a rollout ends."
  public let incidents = "Incident banner"
  public let incidentsHelp = "A banner across every screen while an incident is open."
  public let data = "Demo data"
  public let reset = "Reset the demo data"
  public let resetHelp =
    "Puts back the seeded services, deploys, incidents, rules and tokens. Your account and appearance stay."
  public let resetAction = "Reset"
  public let resetTitle = "Reset the demo data?"
  public let resetBody =
    "Every deploy you started, incident you declared, rule you changed and token you made is replaced by the seeded history. This cannot be undone."
  public let resetConfirm = "Reset the data"
  public let resetDone = "The demo data is back as it was seeded"
}

public struct MissingWords: Sendable {
  public let serviceTitle = "No such service"
  public let serviceBody = "No service has that name. It may have been renamed or retired."
  public let deployTitle = "No such deploy"
  public let deployBody = "No deploy has that number. Records older than six weeks are removed."
  public let incidentTitle = "No such incident"
  public let incidentBody = "No incident has that number."
  public let ruleTitle = "No such rule"
  public let ruleBody = "No alert rule has that address. It may have been deleted."
  public let tokenTitle = "No such token"
  public let tokenBody = "This token has been revoked, or never existed."
  public let eventTitle = "No such entry"
  public let eventBody = "Nothing in the audit trail has that number."
  public let streamTitle = "No such stream"
  public let streamBody = "There is no service with that name to tail."
  public let back = "Go back"
}
