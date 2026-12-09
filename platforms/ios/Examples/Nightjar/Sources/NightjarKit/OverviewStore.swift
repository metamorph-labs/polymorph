// The Overview: the emitted Dashboard's model, computed from the store and
// the clock, and its actions. The numbers move every five seconds and the
// charts when a step of their window ends, so a reader is not chasing them.

import PolymorphUI
import SwiftUI

/// One service on the Overview: its health, its numbers now and its recent traffic.
struct ServiceRow {
  var id: String
  var name: String
  var line: String
  var meta: String
  var health: String
  var healthy: Bool
  var degraded: Bool
  var down: Bool
  var spark: [Double]
  var sparkLabel: String
}

/// A row that opens a record: a title and a line of facts.
struct LinkRow {
  var id: String
  var title: String
  var line: String
  /// A short mark on the row's leading badge.
  var mark: String
}

/// A deploy that is rolling out, with how far it is.
struct RolloutRow {
  var id: String
  var title: String
  var line: String
  var percent: Double
  var label: String
}

/// Which way a short run of values is going.
func direction(_ values: [Double]) -> String {
  let words = Words.shared.overview
  guard let first = values.first, let last = values.last, first != 0 else { return words.steady }
  let change = (last - first) / first
  return change > 0.04 ? words.rising : change < -0.04 ? words.falling : words.steady
}

/// A service's row: its health, its numbers now and its recent traffic.
@MainActor
func serviceRow(
  _ service: Service, _ sample: Sample, _ health: Health, env: Env, at beat: Double,
  store: OpsStore
) -> ServiceRow {
  let words = Words.shared
  let effects = store.effects
  let spark = Metrics.recent(beat) { Metrics.sample(service, env, $0, effects).rps }
  return ServiceRow(
    id: service.id, name: service.name,
    line: words.overview.serviceLine(
      service.team, Format.percent(sample.errorRate), Format.millis(sample.p95)),
    meta: Format.rate(sample.rps), health: words.health(health),
    healthy: health == .healthy, degraded: health == .degraded, down: health == .down,
    spark: spark,
    sparkLabel: words.overview.trendLabel(service.name, direction(spark)))
}

/// The services of an environment, each with its sample and health now, the unwell first.
@MainActor
func serviceHealth(_ store: OpsStore, at beat: Double) -> [(Service, Sample, Health)] {
  let effects = store.effects
  return store.catalog.services.map { service in
    let sample = Metrics.sample(service, store.env, beat, effects)
    return (service, sample, Metrics.health(service, sample))
  }.sorted {
    $0.2.order != $1.2.order ? $0.2.order < $1.2.order : $0.1.rps > $1.1.rps
  }
}

struct OverviewRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    OverviewView(model: model, actions: actions)
      .task { await app.load("overview") }
  }

  private var model: OverviewModel {
    let store = app.store
    let words = app.words
    let env = store.env
    let window = store.state.settings.window
    let now = store.now
    let beat = (now / 5000).rounded(.down) * 5000
    let effects = store.effects
    let services = store.catalog.services
    let format = app.format
    let rows = serviceHealth(store, at: beat)

    let fleet = Metrics.fleet(services, env, beat, effects)
    let before = Metrics.fleet(services, env, beat - 3_600_000, effects)
    let unwell = rows.filter { $0.2 != .healthy }.map(\.0.name)
    let slowest = rows.filter { $0.0.tier == .critical }.max { $0.1.p95 < $1.1.p95 }
    let change = fleet.errorRate - before.errorRate
    let stats = [
      PMStatProps(
        label: words.overview.healthy,
        value: words.overview.healthyValue(fleet.healthy, fleet.total),
        icon: unwell.isEmpty ? .success : .warning,
        description: unwell.isEmpty
          ? words.overview.allHealthy : words.overview.degraded(unwell.joined(separator: ", "))),
      PMStatProps(
        label: words.overview.requests, value: Format.rate(fleet.rps),
        spark: Metrics.recent(beat) { Metrics.fleet(services, env, $0, effects).rps },
        description: words.overview.requestsNote),
      PMStatProps(
        label: words.overview.errors, value: Format.percent(fleet.errorRate),
        delta: PMStatDelta(
          value: String(format: "%.2f pts %@", abs(change * 100), words.overview.deltaHour),
          direction: change >= 0 ? .up : .down, positive: change < 0)),
      PMStatProps(
        label: words.overview.latency, value: Format.millis(fleet.p95), icon: .time,
        description: slowest.map { words.overview.latencyNote($0.0.name) }),
    ]

    let teams = Metrics.teams(services)
    let traffic: [[String: PMChartValue?]] = Metrics.fleetTraffic(
      services, env, window, now, effects
    ).map { step in
      var row: [String: PMChartValue?] = ["t": .text(format.axis(step.at, stepMs: window.stepMs))]
      for team in teams { row[team] = .number(step.teams[team] ?? 0) }
      return row
    }
    let minute = (now / 60_000).rounded(.down) * 60_000
    let grid: [[String: PMChartValue?]] = Metrics.errorGrid(services, env, minute, effects).map {
      ["service": .text($0.service.name), "hour": .text(format.time($0.hour)), "errors": .number($0.errors)]
    }

    let rollouts = store.state.deploys.filter { $0.env == env }.compactMap {
      deploy -> RolloutRow? in
      let reading = Deploys.read(deploy, at: now)
      guard reading.status.active else { return nil }
      let name = store.catalog.service(deploy.serviceId)?.name ?? deploy.serviceId
      let step = words.step(reading.step)
      return RolloutRow(
        id: deploy.id, title: "\(name) \(deploy.version)",
        line: reading.status == .paused
          ? words.overview.rolloutPaused(step)
          : words.overview.rolloutStep(step, Format.span(reading.totalMs - reading.elapsedMs)),
        percent: reading.percent, label: words.overview.rolloutLabel(name, deploy.version))
    }
    let open = store.state.openIncidents
    let lastResolved = store.state.incidents.compactMap(\.resolvedAt).max()
    let firing = store.state.rules.filter { rule in
      guard rule.env == env, let service = store.catalog.service(rule.serviceId) else {
        return false
      }
      return Rules.read(rule, service, at: beat, effects).state == .firing
    }
    let activity = store.state.audit.filter { !$0.action.hasPrefix("session.") }.prefix(6).map {
      event in
      PMTimelineEvent(
        title: words.auditSentence(store.name(of: event.actorId), event.action),
        time: Format.ago(event.at, now), detail: event.target, icon: actionIcon(event.action),
        onSelect: { app.router.open(.event(event.id)) })
    }

    return OverviewModel(
      loadStatus: app.shown(.ready, page: "overview"),
      words: words.overview,
      description: words.overview.description(words.env(env), words.windowSentence(window)),
      env: env.rawValue,
      envs: Env.allCases.map { .option(PMSelectOption(value: $0.rawValue, label: words.env($0))) },
      window: window.rawValue,
      windows: WindowId.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.window($0)))
      },
      liveLabel: store.state.live ? words.shell.pause : words.shell.resume,
      stats: stats,
      traffic: traffic,
      teams: teams.map { PMChartSeries(key: $0, label: $0) },
      trafficLabel: words.overview.trafficLabel(words.windowSentence(window)),
      services: rows.map { serviceRow($0.0, $0.1, $0.2, env: env, at: beat, store: store) },
      grid: grid,
      rollouts: rollouts,
      hasRollouts: !rollouts.isEmpty,
      incidents: open.map { incident in
        LinkRow(
          id: incident.id, title: incident.title,
          line:
            "\(words.severity(incident.severity)) · \(words.incidentStatus(incident.status)) · \(Format.ago(incident.startedAt, now))",
          mark: words.severity(incident.severity))
      },
      hasIncidents: !open.isEmpty,
      noIncidents: lastResolved.map { words.overview.noIncidents(Format.ago($0, now)) }
        ?? words.overview.noIncidentsEver,
      alerts: firing.map { rule in
        let name = store.catalog.service(rule.serviceId)?.name ?? rule.serviceId
        return LinkRow(
          id: rule.id, title: rule.name, line: "\(name) · \(words.condition(rule))",
          mark: words.ruleState(.firing))
      },
      hasAlerts: !firing.isEmpty,
      activity: Array(activity),
      refreshing: refreshing)
  }

  private var actions: OverviewActions {
    let store = app.store
    return OverviewActions(
      onEnvChange: { next in
        if let env = next.flatMap(Env.init(rawValue:)) { store.state.env = env }
      },
      onWindowChange: { next in
        if let window = next.flatMap(WindowId.init(rawValue:)) {
          store.state.settings.window = window
        }
      },
      onToggleLive: { store.setLive(!store.state.live) },
      onOpenService: { app.router.open(.service($0)) },
      onCellSelect: { selection in
        if case .text(let name) = selection.y,
          let service = store.catalog.services.first(where: { $0.name == name })
        {
          app.router.open(.service(service.id))
        }
      },
      onOpenDeploy: { app.router.open(.deploy($0)) },
      onOpenIncident: { app.router.open(.incident($0)) },
      onOpenRule: { app.editRule($0) },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(store.loadSeconds))
          store.tick()
          refreshing = false
        }
      },
      onRetry: { app.retry() })
  }
}

/// The icon an audit action's timeline event draws.
func actionIcon(_ action: String) -> PMIconRole {
  switch action.split(separator: ".").first ?? "" {
  case "deploy": .delivery
  case "incident": .warning
  case "rule": .notification
  case "token": .key
  case "instance": .refresh
  case "session": .signin
  default: .document
  }
}
