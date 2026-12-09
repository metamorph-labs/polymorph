// A deploy: the emitted DetailPage's model and actions. The steps, the
// output and the progress are read from the clock each second, as on the web.
// An archived deploy's record fails to load the first time it is opened this
// launch, which is the page's failed state; Try again loads it.

import PolymorphUI
import SwiftUI

/// The log messages a LogView needs, the same everywhere.
@MainActor
func logMessages(_ words: Words) -> PMLogViewMessages {
  PMLogViewMessages(
    jumpToLatest: words.logs.jump, info: "info", warning: "warning", error: "error")
}

/// A log line as a LogView draws it.
func logLevel(_ level: LogLevel?) -> PMLogLineLevel? {
  switch level {
  case .info: .info
  case .warning: .warning
  case .error: .error
  case nil: nil
  }
}

struct DeployRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var what = "code"
  @State private var confirming = false
  @State private var refreshing = false

  var body: some View {
    Group {
      if let deploy = app.store.deploy(id) {
        DeployView(model: model(deploy), actions: actions(deploy))
      } else {
        MissingScreen(
          title: app.words.missing.deployTitle, description: app.words.missing.deployBody)
      }
    }
    .task { await app.load("deploy") }
  }

  /// Whether the deploy's version runs, or is on its way, with a version before it to go back to.
  private func canRollBack(_ deploy: Deploy, _ reading: DeployReading) -> Bool {
    deploy.strategy != .rollback && deploy.previousVersion != nil && deploy.rolledBackBy == nil
      && reading.status != .failed && reading.status != .rolledBack
      && !app.store.state.deploys.contains {
        $0.id != deploy.id && $0.serviceId == deploy.serviceId && $0.env == deploy.env
          && $0.startedAt > deploy.startedAt && $0.failsAt == nil
      }
  }

  private func model(_ deploy: Deploy) -> DeployModel {
    let store = app.store
    let words = app.words
    let deployWords = words.deploy
    let now = store.now
    let service = store.catalog.service(deploy.serviceId)
    let name = service?.name ?? deploy.serviceId
    let reading = Deploys.read(deploy, at: now)
    let active = reading.status.active
    let step = reading.step
    let own = store.releases(of: deploy.serviceId)
    let natural: PMLoadStatus =
      deploy.archived == true && !app.retried.contains(deploy.id)
      ? .failed(message: deployWords.failedBody) : .ready
    let beat = (now / 5000).rounded(.down) * 5000
    var worse: (now: Double, before: Double)?
    if let service, deploy.regression != nil, reading.status == .succeeded,
      let liveAt = reading.liveAt
    {
      worse = (
        Metrics.sample(service, deploy.env, beat, store.effects).errorRate,
        Metrics.sample(service, deploy.env, liveAt - 600_000, store.effects).errorRate
      )
    }
    let isWorse = worse.map { $0.now > $0.before * 2 } ?? false
    var sides: (before: String, after: String) = ("", "")
    if let from = deploy.previousVersion, let service {
      sides =
        what == "code"
        ? Config.codeBetween(own, from, deploy.version)
        : (
          Config.text(Config.at(service, deploy.env, own, from)),
          Config.text(Config.at(service, deploy.env, own, deploy.version))
        )
    }
    let events = reading.steps.enumerated().map { index, each in
      let failed = reading.status == .failed && index == reading.stepIndex
      let done = index < reading.stepIndex && !failed
      let current = index == reading.stepIndex && active
      return PMTimelineEvent(
        title: words.step(each),
        time: done
          ? deployWords.stepDone
          : failed ? deployWords.stepFailed : current ? deployWords.stepNow : deployWords.stepWaiting,
        detail: done || failed ? nil : deployWords.stepTakes(Format.span(each.seconds * 1000)),
        icon: done ? .success : failed ? .warning : nil,
        tone: done ? .success : failed ? .danger : current ? .accent : .neutral,
        current: current)
    }
    func fact(_ term: String, _ detail: some View) -> PMDescriptionListItem {
      PMDescriptionListItem(term: term, detail: AnyView(detail))
    }
    var facts = [
      fact(deployWords.number, PMCode(deploy.id)),
      fact(deployWords.service, PMText(name)),
      fact(deployWords.environment, PMText(words.env(deploy.env))),
      fact(deployWords.version, PMCode(deploy.version)),
      fact(
        deployWords.previous,
        deploy.previousVersion.map { AnyView(PMCode($0)) } ?? AnyView(PMText(words.common.none))),
      fact(deployWords.strategy, PMText(words.strategy(deploy.strategy))),
    ]
    if deploy.strategy == .canary {
      facts.append(fact(deployWords.bake, PMText(Format.span(deploy.bakeSeconds * 1000))))
    }
    facts.append(fact(deployWords.startedBy, PMText(store.name(of: deploy.byId))))
    facts.append(fact(deployWords.started, PMText(app.format.day(deploy.startedAt))))
    if !deploy.note.isEmpty { facts.append(fact(deployWords.note, PMText(deploy.note))) }
    let to = deploy.previousVersion ?? ""
    return DeployModel(
      loadStatus: app.shown(natural, page: "deploy"),
      words: deployWords,
      title: deployWords.title(name, deploy.version),
      status: words.status(reading.status),
      statusTone: deployTone(reading.status),
      env: words.env(deploy.env),
      startedBy: deployWords.by(store.name(of: deploy.byId), Format.ago(deploy.startedAt, now)),
      running: reading.status == .running,
      paused: reading.status == .paused,
      canRollBack: canRollBack(deploy, reading),
      facts: facts,
      worse: isWorse,
      worseText: worse.map {
        deployWords.worse(Format.percent($0.now), Format.percent($0.before))
      } ?? "",
      rolledBack: deploy.rolledBackBy != nil,
      isRollback: deploy.rollbackOf != nil,
      failed: reading.status == .failed,
      failedText: deployWords.failedAt(words.step(step)),
      failedTitle: words.status(.failed),
      stepLine: active
        ? deployWords.stepOf(reading.stepIndex + 1, reading.steps.count, words.step(step))
        : words.status(reading.status),
      timing: active
        ? "\(deployWords.elapsed(Format.span(reading.elapsedMs))), \(deployWords.left(Format.span(max(1000, reading.totalMs - reading.elapsedMs))))"
        : deployWords.took(Format.span(reading.elapsedMs)),
      percent: reading.percent,
      progressTone: reading.status == .failed ? .danger : .accent,
      progressLabel: deployWords.progress(name, deploy.version),
      steps: events,
      stepsLabel: deployWords.stepsLabel(name, deploy.version),
      lines: Logs.output(deploy, name: name, at: now).map {
        PMLogLine(id: $0.id, text: $0.text, level: logLevel($0.level), time: Format.offset($0.offsetMs))
      },
      outputLabel: deployWords.outputLabel(name, deploy.version),
      wrap: store.state.settings.wrapLogs,
      logMessages: logMessages(words),
      hasChanges: deploy.previousVersion != nil && service != nil,
      changesFrom: deployWords.changesFrom(to),
      what: what,
      compareOptions: [
        PMSegmentedControlOption(value: "code", label: deployWords.code),
        PMSegmentedControlOption(value: "config", label: deployWords.configuration),
      ],
      before: sides.before,
      after: sides.after,
      diffLabel: what == "code"
        ? deployWords.diffCode(to, deploy.version) : deployWords.diffConfig(to, deploy.version),
      confirming: confirming,
      rollTitle: deployWords.rollTitle(name, to),
      rollBody: deployWords.rollBody(deploy.version, to, words.env(deploy.env)),
      rollConfirm: deployWords.rollConfirm(to),
      confirmWith: deploy.env == .production ? name : nil,
      rollWith: deployWords.rollWith(name),
      cancel: words.common.cancel,
      refreshing: refreshing)
  }

  private func actions(_ deploy: Deploy) -> DeployActions {
    let store = app.store
    let words = app.words.deploy
    return DeployActions(
      onPause: {
        store.pause(deploy.id, true)
        app.announce(words.paused)
      },
      onResume: {
        store.pause(deploy.id, false)
        app.announce(words.resumed)
      },
      onRollBack: { confirming = true },
      onOpenRollback: { if let id = deploy.rolledBackBy { app.router.replaceTop(with: .deploy(id)) } },
      onOpenOriginal: { if let id = deploy.rollbackOf { app.router.replaceTop(with: .deploy(id)) } },
      onWhatChange: { what = $0 },
      onConfirmingChange: { confirming = $0 },
      onConfirmRollBack: {
        confirming = false
        if let id = store.rollBack(deploy.id) {
          app.announce(words.rollStarted(deploy.previousVersion ?? ""))
          app.router.replaceTop(with: .deploy(id))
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
      onRetry: {
        if app.forced != nil {
          app.retry()
          return
        }
        // The archive answers the second time.
        store.loaded.remove("deploy")
        app.retried.insert(deploy.id)
        Task { await app.load("deploy") }
      })
  }
}
