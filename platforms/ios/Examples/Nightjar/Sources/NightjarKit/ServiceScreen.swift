// One service in the environment shown, written by hand: a DetailPage whose
// four tabs each hold a different page, and whose instance rows each open a
// Drawer with a restart behind a confirmation, which a spec's repeated row
// cannot carry. The web's aside (about, error budget, alert rules) is the end
// of the Overview tab, because a phone has no column beside the tabs.

import PolymorphUI
import SwiftUI

/// The tone a health reads in.
func healthTone(_ health: Health) -> PMBadgeTone {
  switch health {
  case .healthy: .success
  case .degraded: .warning
  case .down: .danger
  }
}

/// The tone a deploy's status reads in.
func deployTone(_ status: DeployStatus) -> PMBadgeTone {
  switch status {
  case .running: .info
  case .paused: .warning
  case .succeeded: .success
  case .failed: .danger
  case .rolledBack: .neutral
  }
}

/// The tone a rule's state reads in.
func ruleTone(_ state: RuleState) -> PMBadgeTone {
  switch state {
  case .firing: .danger
  case .pending: .warning
  case .ok: .success
  case .muted: .neutral
  case .off: .neutral
  }
}

struct ServiceScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var refreshing = false

  var body: some View {
    Group {
      if let service = app.store.catalog.service(id) {
        page(service)
      } else {
        MissingScreen(
          title: app.words.missing.serviceTitle, description: app.words.missing.serviceBody)
      }
    }
    .task { await app.load("service") }
  }

  private func page(_ service: Service) -> some View {
    let store = app.store
    let words = app.words.service
    let env = store.env
    let now = store.now
    let beat = (now / 5000).rounded(.down) * 5000
    let sample = Metrics.sample(service, env, beat, store.effects)
    let health = Metrics.health(service, sample)
    let running = store.running(service.id)
    let runningEnd = running.flatMap { Deploys.read($0, at: now).endedAt }
    let tab = Binding(get: { app.serviceTab }, set: { app.serviceTab = $0 })
    return PMDetailPage(
      loadStatus: app.shown(.ready, page: "service"),
      onRetry: { app.retry() },
      title: service.name,
      meta: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMBadge(app.words.health(health), tone: healthTone(health))
          PMBadge(app.words.env(env), variant: .outline)
          PMText(
            running != nil && runningEnd != nil
              ? words.running(running?.version ?? "", Format.ago(runningEnd ?? now, now))
              : words.neverDeployed,
            size: .sm, tone: .secondary)
        }
      },
      actions: {
        PMButton(
          label: words.deploy, appearance: .solidAccent, icon: .delivery,
          onClick: { app.startDeploy(serviceId: service.id) })
        PMMenu(
          trigger: {
            PMButton(label: words.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
          },
          items: [
            .item(
              PMMenuItemEntry(
                label: words.viewLogs, icon: .terminal,
                onSelect: { app.router.open(.logs(service.id)) })),
            .item(
              PMMenuItemEntry(
                label: words.newRule, icon: .notification,
                onSelect: { app.newRule(serviceId: service.id) })),
            .item(
              PMMenuItemEntry(
                label: words.declare, icon: .warning,
                onSelect: { app.declareIncident(serviceId: service.id) })),
          ],
          align: .end)
      },
      tabs: {
        PMTabs(
          tabs: [
            PMTabDescriptor(value: "overview", label: words.overview),
            PMTabDescriptor(value: "instances", label: words.instances),
            PMTabDescriptor(value: "config", label: words.config),
            PMTabDescriptor(value: "releases", label: words.releases),
          ],
          value: tab.wrappedValue,
          onChange: { tab.wrappedValue = $0 }
        ) {
          PMTabs.Content(value: "overview") {
            ServiceOverviewTab(service: service, sample: sample)
          }
          PMTabs.Content(value: "instances") {
            ServiceInstancesTab(service: service, running: running)
          }
          PMTabs.Content(value: "config") {
            ServiceConfigTab(service: service, running: running)
          }
          PMTabs.Content(value: "releases") {
            ServiceReleasesTab(service: service, running: running)
          }
        }
      },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(store.loadSeconds))
          store.tick()
          refreshing = false
        }
      },
      refreshing: refreshing,
      refreshLabel: app.words.common.refresh
    ) {
      EmptyView()
    }
  }
}

// MARK: Overview

/// The four charts over the window chosen, then what the web holds in its aside.
private struct ServiceOverviewTab: View {
  @Environment(AppModel.self) private var app
  let service: Service
  let sample: Sample

  var body: some View {
    let store = app.store
    let words = app.words.service
    let env = store.env
    let now = store.now
    let effects = store.effects
    let window = app.serviceWindow ?? store.state.settings.window
    let end = window.end(now)
    let sentence = app.words.windowSentence(window)
    let rows = Metrics.series(service, env, window, now, effects)
    let format = app.format
    let data: [[String: PMChartValue?]] = rows.map { row in
      [
        "t": .text(format.axis(row.at, stepMs: window.stepMs)), "errorRate": .number(row.errorRate),
        "p50": .number(row.p50), "p95": .number(row.p95), "p99": .number(row.p99),
        "ok": .number(row.ok), "client": .number(row.client), "server": .number(row.server),
      ]
    }
    // Each deploy that took traffic inside the window is marked on the error chart at its moment.
    let marks: [PMChartAnnotation] = store.state.deploys.compactMap { deploy in
      guard deploy.serviceId == service.id, deploy.env == env, let first = rows.first,
        let liveAt = Deploys.read(deploy, at: end).liveAt, liveAt >= first.at, liveAt <= end,
        let row = rows.first(where: { $0.at >= liveAt })
      else { return nil }
      return .point(
        PMChartPointAnnotation(
          x: .text(format.axis(row.at, stepMs: window.stepMs)), y: row.errorRate,
          label: deploy.version))
    }
    let rule = store.state.rules.first {
      $0.serviceId == service.id && $0.env == env && $0.metric == .errorRate
        && $0.comparison == .above
    }
    let latency = Metrics.latencySample(
      service, env, (now / 10_000).rounded(.down) * 10_000, effects)
    let faulty = effects.contains { $0.serviceId == service.id && $0.env == env && $0.to > now }
    let budget = Int(
      (12 + Random.unit("\(service.id):\(env.rawValue):budget") * 46 + (faulty ? 31 : 0)).rounded())
    let rules = store.state.rules.filter { $0.serviceId == service.id && $0.env == env }
    let beat = (now / 5000).rounded(.down) * 5000

    PMStack(gap: .s5) {
      PMStack(gap: .s2) {
        PMText("\(app.words.env(env)), \(sentence).", tone: .secondary)
        PMSelect(
          options: WindowId.allCases.map {
            .option(PMSelectOption(value: $0.rawValue, label: app.words.window($0)))
          },
          size: .sm, value: window.rawValue,
          onChange: { next in app.serviceWindow = next.flatMap(WindowId.init(rawValue:)) },
          ariaLabel: words.window)
      }
      PMCard(title: words.errors) {
        PMLineChart(
          data: data,
          series: [PMChartSeries(key: "errorRate", label: words.errors, tone: .danger)],
          x: PMChartXAxis(key: "t", label: words.time),
          label: words.errorsLabel(service.name, sentence),
          y: PMChartYAxis(
            label: words.errorsMeasure,
            format: PMValueFormat(style: .percent, maximumFractionDigits: 2), domain: .zero),
          variant: .area, size: .sm, locale: "en-GB",
          baseline: rule.map {
            PMChartBaseline(value: $0.threshold / 100, label: words.alertAt($0.name))
          },
          annotations: marks)
      }
      PMCard(title: words.latency) {
        PMLineChart(
          data: data,
          series: [
            PMChartSeries(key: "p50", label: "p50"), PMChartSeries(key: "p95", label: "p95"),
            PMChartSeries(key: "p99", label: "p99"),
          ],
          x: PMChartXAxis(key: "t", label: words.time),
          label: words.latencyLabel(service.name, sentence),
          y: PMChartYAxis(label: words.latencyMeasure, domain: .zero), size: .sm, locale: "en-GB")
      }
      PMCard(title: words.traffic) {
        PMAreaChart(
          data: data,
          series: [
            PMChartSeries(key: "ok", label: words.ok),
            PMChartSeries(key: "client", label: words.client, tone: .warning),
            PMChartSeries(key: "server", label: words.server, tone: .danger),
          ],
          x: PMChartXAxis(key: "t", label: words.time),
          label: words.trafficLabel(service.name, sentence),
          y: PMChartYAxis(label: words.trafficMeasure, format: PMValueFormat(style: .compact)),
          size: .sm, locale: "en-GB")
      }
      PMCard(title: words.distribution) {
        PMStack(gap: .s3) {
          PMHistogram(
            data: latency, label: words.distributionLabel(service.name), bins: 16,
            x: PMHistogramXAxis(label: words.distributionAxis),
            y: PMChartYAxis(label: words.requests), size: .sm, locale: "en-GB")
          PMText(words.distributionNote, size: .sm, tone: .secondary)
        }
      }
      PMCard(title: words.about) {
        PMStack(gap: .s4) {
          PMText(service.summary)
          PMDescriptionList(items: [
            PMDescriptionListItem(term: words.team, detail: AnyView(PMText(service.team))),
            PMDescriptionListItem(
              term: words.tier, detail: AnyView(PMText(app.words.tier(service.tier)))),
            PMDescriptionListItem(term: words.language, detail: AnyView(PMText(service.language))),
            PMDescriptionListItem(
              term: words.repository, detail: AnyView(PMCode(service.repository))),
          ])
        }
      }
      PMCard(title: words.budgetTitle) {
        PMMeter(
          label: words.budget, value: Double(budget), warning: 70, danger: 90,
          valueText: words.budgetText(budget),
          messages: PMMeterMessages(warning: words.budgetHigh, danger: words.budgetCritical))
      }
      PMCard(title: words.rules) {
        if rules.isEmpty {
          PMText(words.noRules, tone: .secondary)
        } else {
          PMList(label: words.rulesLabel(service.name)) {
            ForEach(rules, id: \.id) { rule in
              let state = Rules.read(rule, service, at: beat, effects).state
              PMList.Item(
                title: rule.name, description: app.words.condition(rule),
                onSelect: { app.editRule(rule.id) },
                trailing: { PMBadge(app.words.ruleState(state), tone: ruleTone(state)) })
            }
          }
        }
      }
    }
  }
}

// MARK: Instances

/// The instances, each with its load; a row opens a Drawer with its details and a restart.
private struct ServiceInstancesTab: View {
  @Environment(AppModel.self) private var app
  let service: Service
  let running: Deploy?
  @State private var openSlot: String?
  @State private var restartSlot: String?

  var body: some View {
    let store = app.store
    let words = app.words.service
    let env = store.env
    let now = store.now
    let beat = (now / 2000).rounded(.down) * 2000
    let deployedAt =
      running.flatMap { Deploys.read($0, at: now).endedAt } ?? store.state.seededAt
    let instances = Metrics.instances(
      service, env, beat, store.effects, deployedAt: deployedAt, restarts: store.state.restarts,
      zones: store.catalog.zones)
    let open = instances.first { $0.slot == openSlot }
    let restarting = instances.first { $0.slot == restartSlot }

    PMStack(gap: .s4) {
      PMList(label: words.instancesLabel(service.name)) {
        ForEach(instances, id: \.slot) { instance in
          PMList.Item(
            title: instance.id,
            description: words.instanceLine(
              instance.zone, Int(instance.cpu), Int(instance.memory)),
            meta: words.upFor(Format.span(now - instance.startedAt)),
            onSelect: { openSlot = instance.slot },
            leading: {
              if instance.status == .restarting {
                PMSpinner(size: .sm, label: words.restarting)
              } else {
                PMBadge(words.healthyInstance, tone: .success)
              }
            })
        }
      }
      PMDrawer(
        title: open?.id ?? "",
        open: open != nil,
        onOpenChange: { if !$0 { openSlot = nil } },
        description: words.drawerDescription(service.name, app.words.env(env)),
        footer: {
          if let open {
            PMButton(
              label: words.restart, appearance: .outlineNeutral, icon: .refresh,
              disabled: open.status == .restarting,
              onClick: {
                openSlot = nil
                restartSlot = open.slot
              })
          }
        },
        closeLabel: app.words.common.close
      ) {
        if let open {
          InstanceDetails(instance: open, running: running, env: env)
        }
      }
      PMConfirmDialog(
        title: words.restartTitle(restarting?.id ?? ""),
        confirmLabel: words.restartConfirm,
        onConfirm: {
          if let restarting {
            store.restart(restarting, serviceId: service.id)
            app.announce(words.restarted(restarting.id), tone: .success)
          }
          restartSlot = nil
        },
        description: words.restartBody,
        tone: .accent,
        cancelLabel: app.words.common.cancel,
        open: restarting != nil,
        onOpenChange: { if !$0 { restartSlot = nil } })
    }
  }
}

/// What the instance's Drawer holds.
private struct InstanceDetails: View {
  @Environment(AppModel.self) private var app
  let instance: Instance
  let running: Deploy?
  let env: Env

  var body: some View {
    let words = app.words.service
    let now = app.store.now
    let shell = "nightjar exec \(instance.id) --env \(env.rawValue) -- sh"
    PMStack(gap: .s5) {
      PMDescriptionList(items: [
        PMDescriptionListItem(
          term: words.status,
          detail: AnyView(
            instance.status == .restarting
              ? PMBadge(words.restarting, tone: .warning)
              : PMBadge(words.healthyInstance, tone: .success))),
        PMDescriptionListItem(term: words.zone, detail: AnyView(PMText(instance.zone))),
        PMDescriptionListItem(
          term: words.version,
          detail: AnyView(PMCode(running?.version ?? app.words.common.none))),
        PMDescriptionListItem(
          term: words.started,
          detail: AnyView(
            PMText(
              "\(app.format.day(instance.startedAt)) · \(Format.ago(instance.startedAt, now))"))),
        PMDescriptionListItem(term: words.cpu, detail: AnyView(PMText("\(Int(instance.cpu))%"))),
        PMDescriptionListItem(
          term: words.memory, detail: AnyView(PMText("\(Int(instance.memory))%"))),
      ])
      PMMeter(
        label: words.cpu, value: instance.cpu, warning: 75, danger: 90,
        valueText: "\(Int(instance.cpu))%",
        messages: PMMeterMessages(warning: words.high, danger: words.critical))
      PMMeter(
        label: words.memory, value: instance.memory, warning: 80, danger: 92,
        valueText: "\(Int(instance.memory))%",
        messages: PMMeterMessages(warning: words.high, danger: words.critical))
      PMStack(gap: .s2) {
        PMHeading(words.shell, level: .level3)
        PMCodeBlock(
          shell, label: words.shell, copyLabel: words.copyShell,
          copiedLabel: app.words.common.copied)
      }
    }
  }
}

// MARK: Configuration

/// The running version's configuration, as a tree, as JSON and as a command.
private struct ServiceConfigTab: View {
  @Environment(AppModel.self) private var app
  let service: Service
  let running: Deploy?

  var body: some View {
    let store = app.store
    let words = app.words.service
    let env = store.env
    let own = store.releases(of: service.id)
    let version = running?.version ?? own.last?.version ?? ""
    let config = Config.at(service, env, own, version)
    let command = "nightjar config get \(service.name) --env \(env.rawValue) --version \(version)"
    PMStack(gap: .s5) {
      PMStack(gap: .s1) {
        PMHeading(words.configHeading(version, app.words.env(env)), level: .level2)
        PMText(words.configNote, tone: .secondary)
      }
      PMJsonTree(data: config, label: words.configTree(service.name), defaultDepth: 2)
      PMCollapsible(label: words.raw) {
        PMCodeBlock(
          Config.text(config), language: "json", label: words.configTree(service.name),
          copyLabel: words.copyJSON, copiedLabel: app.words.common.copied)
      }
      PMStack(gap: .s2) {
        PMHeading(words.cli, level: .level3)
        PMCodeBlock(
          command, label: words.cli, copyLabel: words.copyCli,
          copiedLabel: app.words.common.copied)
      }
    }
  }
}

// MARK: Releases

/// Two releases compared, and the recent deploys of this service here.
private struct ServiceReleasesTab: View {
  @Environment(AppModel.self) private var app
  let service: Service
  let running: Deploy?
  @State private var from: String?
  @State private var to: String?
  @State private var what = "code"

  var body: some View {
    let store = app.store
    let words = app.words.service
    let env = store.env
    let now = store.now
    let own = store.releases(of: service.id)
    let last = own.last?.version ?? ""
    let to = to ?? running?.version ?? last
    let from =
      from ?? running?.previousVersion ?? (own.count > 1 ? own[own.count - 2].version : last)
    let options: [PMSelectOptionEntry] = own.reversed().map { release in
      .option(
        PMSelectOption(
          value: release.version,
          label: release.version == running?.version
            ? "\(release.version) (\(words.runningMark))" : release.version,
          description: release.message))
    }
    let between = Config.releasesBetween(own, from, to)
    let sides =
      what == "code"
      ? Config.codeBetween(own, from, to)
      : (
        before: Config.text(Config.at(service, env, own, from)),
        after: Config.text(Config.at(service, env, own, to))
      )
    let deploys = store.state.deploys
      .filter { $0.serviceId == service.id && $0.env == env }
      .sorted { $0.startedAt > $1.startedAt }
      .prefix(8)

    PMStack(gap: .s6) {
      PMStack(gap: .s4) {
        PMHeading(words.compare, level: .level2)
        PMFormField(label: words.from) {
          PMSelect(
            options: options, size: .sm, value: from,
            onChange: { if let next = $0 { self.from = next } }, ariaLabel: words.from)
        }
        PMFormField(label: words.to) {
          PMSelect(
            options: options, size: .sm, value: to,
            onChange: { if let next = $0 { self.to = next } }, ariaLabel: words.to)
        }
        PMSegmentedControl(
          options: [
            PMSegmentedControlOption(value: "code", label: words.code),
            PMSegmentedControlOption(value: "config", label: words.configuration),
          ],
          label: words.what, value: what, onChange: { what = $0 })
        if from == to {
          PMText(words.same, tone: .secondary)
        } else {
          PMDiff(
            before: sides.before, after: sides.after, display: .lines,
            label: what == "code" ? words.diffCode(from, to) : words.diffConfig(from, to))
          PMStack(gap: .s2) {
            PMHeading(words.between(between.count), level: .level3)
            PMList(label: words.betweenLabel) {
              ForEach(between.reversed(), id: \.version) { release in
                PMList.Item(
                  title: "\(release.version) · \(release.message)",
                  description: words.by(
                    store.name(of: release.authorId), app.format.day(release.builtAt)),
                  meta: release.commit)
              }
            }
          }
        }
      }
      PMStack(gap: .s3) {
        PMHeading(words.deploysTitle, level: .level2)
        if deploys.isEmpty {
          PMText(words.noDeploys, tone: .secondary)
        } else {
          PMList(label: words.deploysLabel(service.name, app.words.env(env))) {
            ForEach(Array(deploys), id: \.id) { deploy in
              let status = Deploys.read(deploy, at: now).status
              PMList.Item(
                title: deploy.version,
                description: "\(store.name(of: deploy.byId)) · \(Format.ago(deploy.startedAt, now))",
                onSelect: { app.openDeploy(deploy.id) },
                trailing: { PMBadge(app.words.status(status), tone: deployTone(status)) })
            }
          }
        }
      }
    }
  }
}
