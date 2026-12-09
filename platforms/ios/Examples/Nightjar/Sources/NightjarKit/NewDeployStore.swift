// Start a deploy, in a sheet: the emitted FormPage's model and actions. The
// draft lives on the app model, so a launch option can open it filled in.
// Faults show once the person has tried to submit, as on the web.

import PolymorphUI
import SwiftUI

enum DeployField: String, CaseIterable {
  case service = "deploy-service"
  case version = "deploy-version"
  case bake = "deploy-bake"
}

/// What stops a deploy draft from starting, field by field.
@MainActor
func deployFaults(_ draft: DeployDraft, store: OpsStore) -> [DeployField: String] {
  let words = Words.shared.newDeploy
  var faults: [DeployField: String] = [:]
  let running = draft.serviceId.flatMap { store.running($0, env: draft.env) }
  let busy =
    draft.serviceId.map { id in
      store.state.deploys.contains {
        $0.serviceId == id && $0.env == draft.env
          && Deploys.read($0, at: store.now).status.active
      }
    } ?? false
  if draft.serviceId == nil {
    faults[.service] = words.errorService
  } else if busy {
    faults[.service] = words.errorBusy
  }
  if let version = draft.version {
    if running?.version == version { faults[.version] = words.errorSame(version) }
  } else {
    faults[.version] = words.errorVersion
  }
  if draft.strategy == .canary, (draft.bakeSeconds ?? 0) < 10 || (draft.bakeSeconds ?? 0) > 1800 {
    faults[.bake] = words.errorBake
  }
  return faults
}

struct NewDeployRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    NewDeployView(model: model, actions: actions)
  }

  private var model: NewDeployModel {
    let store = app.store
    let words = app.words
    let draft = app.deployDraft
    let faults = app.deployTried ? deployFaults(draft, store: store) : [:]
    let running = draft.serviceId.flatMap { store.running($0, env: draft.env) }
    let own = draft.serviceId.map { store.releases(of: $0).reversed() } ?? []
    let chosen = draft.serviceId.flatMap { store.catalog.service($0) }
    return NewDeployModel(
      loadStatus: .ready,
      words: words.newDeploy,
      hasErrors: !faults.isEmpty,
      errors: DeployField.allCases.compactMap { field in
        faults[field].map { PMErrorSummaryError(label: $0, fieldId: field.rawValue) }
      },
      service: draft.serviceId,
      services: store.catalog.services.map {
        .option(PMSelectOption(value: $0.id, label: $0.name, description: $0.summary))
      },
      serviceError: faults[.service],
      env: draft.env.rawValue,
      envs: Env.allCases.map { .option(PMSelectOption(value: $0.rawValue, label: words.env($0))) },
      version: draft.version,
      versions: own.map { release in
        .option(
          PMSelectOption(
            value: release.version,
            label: release.version == running?.version
              ? "\(release.version) (\(words.newDeploy.runningMark))" : release.version,
            description: release.message))
      },
      versionError: faults[.version],
      versionHelp: draft.serviceId == nil ? nil : words.newDeploy.versionHelp(running?.version),
      noService: draft.serviceId == nil,
      strategy: draft.strategy.rawValue,
      strategies: [
        PMRadioOption(value: Strategy.rolling.rawValue, label: words.newDeploy.rolling),
        PMRadioOption(value: Strategy.canary.rawValue, label: words.newDeploy.canary),
      ],
      canary: draft.strategy == .canary,
      bake: draft.bakeSeconds,
      bakeError: faults[.bake],
      note: draft.note,
      hasSummary: chosen != nil && draft.version != nil,
      summary: chosen.map {
        words.newDeploy.summary(
          $0.name, draft.version ?? "", words.env(draft.env), running?.version,
          Metrics.instanceCount($0, draft.env))
      } ?? "")
  }

  private var actions: NewDeployActions {
    NewDeployActions(
      onServiceChange: {
        app.deployDraft.serviceId = $0
        app.deployDraft.version = nil
      },
      onEnvChange: { if let env = $0.flatMap(Env.init(rawValue:)) { app.deployDraft.env = env } },
      onVersionChange: { app.deployDraft.version = $0 },
      onStrategyChange: {
        if let strategy = Strategy(rawValue: $0) { app.deployDraft.strategy = strategy }
      },
      onBakeChange: { app.deployDraft.bakeSeconds = $0 },
      onNoteChange: { app.deployDraft.note = $0 },
      onCancel: { app.router.sheet = nil },
      onSubmit: {
        app.deployTried = true
        let draft = app.deployDraft
        guard deployFaults(draft, store: app.store).isEmpty, let serviceId = draft.serviceId,
          let version = draft.version
        else { return }
        var clean = draft
        clean.note = draft.note.trimmingCharacters(in: .whitespacesAndNewlines)
        let id = app.store.startDeploy(clean)
        let name = app.store.catalog.service(serviceId)?.name ?? serviceId
        app.router.sheet = nil
        app.announce(app.words.newDeploy.started(name, version), tone: .success)
        // The deploy opens on the Deploys tab, where its record lives.
        app.router.show(.deploys, [.deploy(id)])
      },
      onRetry: { app.retry() })
  }
}
