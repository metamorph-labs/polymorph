// An alert rule, new in a sheet or edited on its own page: the emitted
// FormPage's model and actions. The preview draws the last hour of the
// chosen metric with the threshold across it, and says how the rule would
// read now. An edited rule's actions (duplicate, mute, switch off, delete)
// are a Menu in the form's leading place; deleting asks first and offers Undo.

import PolymorphUI
import SwiftUI

/// The rule pushed on a tab, to edit.
struct RuleRoute: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    Group {
      if app.store.rule(id) != nil {
        RuleFormRoute(id: id)
      } else {
        MissingScreen(title: app.words.missing.ruleTitle, description: app.words.missing.ruleBody)
      }
    }
    .task {
      // A rule reached from a link, not from the list, has no draft yet.
      if app.editing != id { app.editRule(id, push: false) }
      await app.load("rule")
    }
  }
}

struct RuleFormRoute: View {
  @Environment(AppModel.self) private var app
  /// The rule edited, or nil for a new one.
  let id: String?
  @State private var deleting = false

  var body: some View {
    RuleView(model: model, actions: actions)
  }

  private func message(_ field: RuleField, _ faults: [RuleField: RuleFault]) -> String? {
    let words = app.words.rule
    guard app.ruleTried, let fault = faults[field] else { return nil }
    switch (field, fault) {
    case (.name, _): return words.errorName
    case (.serviceId, _): return words.errorService
    case (.threshold, .missing): return words.errorThreshold
    case (.threshold, .range): return words.errorThresholdRange
    case (.forSeconds, .missing): return words.errorDuration
    case (.forSeconds, .range): return words.errorDurationRange
    case (.channels, _): return words.errorChannels
    }
  }

  private var model: RuleModel {
    let store = app.store
    let words = app.words
    let rw = words.rule
    let aw = words.alerts
    let draft = app.ruleDraft
    let rule = id.flatMap { store.rule($0) }
    let env = rule?.env ?? store.env
    let now = store.now
    let faults = Rules.faults(draft)
    let watched = draft.serviceId.flatMap { store.catalog.service($0) }
    let window = WindowId.h1
    let format = app.format
    let preview: [[String: PMChartValue?]] =
      watched.map { service in
        window.moments(now).map { t in
          let value = Rules.value(draft.metric, Metrics.sample(service, env, t, store.effects))
          return [
            "t": .text(format.axis(t, stepMs: window.stepMs)),
            "value": .number((value * 100).rounded() / 100),
          ]
        }
      } ?? []
    let beat = (now / 5000).rounded(.down) * 5000
    var reading: RuleReading?
    if let watched, let threshold = draft.threshold, let seconds = draft.forSeconds {
      let trial = AlertRule(
        id: "draft", name: draft.name, serviceId: watched.id, env: env, metric: draft.metric,
        comparison: draft.comparison, threshold: threshold, forSeconds: seconds,
        severity: draft.severity, channels: draft.channels, description: draft.description,
        enabled: true, mutedUntil: nil)
      reading = Rules.read(trial, watched, at: beat, store.effects)
    }
    let current = rule.flatMap { held in
      store.catalog.service(held.serviceId).map { Rules.read(held, $0, at: beat, store.effects) }
    }
    let muted = (rule?.mutedUntil ?? 0) > now
    var menu: [PMMenuEntry] = []
    if let rule {
      menu = [
        .item(
          PMMenuItemEntry(
            label: aw.duplicate, icon: .duplicate,
            onSelect: { app.newRule(copyOf: rule) })),
        .item(
          PMMenuItemEntry(
            label: muted ? aw.unmute : aw.mute, icon: .muted,
            onSelect: {
              store.muteRule(rule.id, for: !muted)
              app.announce(muted ? aw.unmuted(rule.name) : aw.muted(rule.name))
            })),
        .item(
          PMMenuItemEntry(
            label: rule.enabled ? aw.switchOff : aw.switchOn, icon: rule.enabled ? .stop : .run,
            onSelect: {
              store.toggleRule(rule.id, on: !rule.enabled)
              app.announce(rule.enabled ? aw.switchedOff(rule.name) : aw.switchedOn(rule.name))
            })),
        .separator,
        .item(
          PMMenuItemEntry(
            label: aw.delete, icon: .delete, tone: .danger, onSelect: { deleting = true })),
      ]
    }
    let fieldOrder: [RuleField] = [.name, .serviceId, .threshold, .forSeconds, .channels]
    return RuleModel(
      loadStatus: id == nil ? .ready : app.shown(.ready, page: "rule"),
      words: rw,
      title: rule.map { rw.editTitle($0.name) } ?? rw.newTitle,
      description: rw.description(words.env(env)),
      editing: rule != nil,
      menu: menu,
      menuLabel: rw.actions,
      state: current.map { words.ruleState($0.state) } ?? "",
      stateTone: current.map { ruleTone($0.state) } ?? .neutral,
      stateLine: current.map { held in
        rw.state + ": " + aw.now(words.value(held.value, rule?.metric ?? .errorRate))
      } ?? "",
      hasErrors: app.ruleTried && !faults.isEmpty,
      errors: fieldOrder.compactMap { field in
        message(field, faults).map { PMErrorSummaryError(label: $0, fieldId: field.rawValue) }
      },
      name: draft.name,
      nameError: message(.name, faults),
      service: draft.serviceId,
      services: store.catalog.services.map {
        .option(PMSelectOption(value: $0.id, label: $0.name))
      },
      serviceError: message(.serviceId, faults),
      metric: draft.metric.rawValue,
      metrics: RuleMetric.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.metric($0)))
      },
      comparison: draft.comparison.rawValue,
      comparisons: [
        PMSegmentedControlOption(value: Comparison.above.rawValue, label: rw.above),
        PMSegmentedControlOption(value: Comparison.below.rawValue, label: rw.below),
      ],
      threshold: draft.threshold,
      thresholdError: message(.threshold, faults),
      unit: words.unit(draft.metric),
      forSeconds: draft.forSeconds,
      forSecondsError: message(.forSeconds, faults),
      hasPreview: watched != nil,
      preview: preview,
      previewSeries: [PMChartSeries(key: "value", label: words.metric(draft.metric))],
      previewMeasure: "\(words.metric(draft.metric)) (\(words.unit(draft.metric)))",
      previewLabel: rw.previewLabel(words.metric(draft.metric), watched?.name ?? ""),
      baseline: draft.threshold.map { PMChartBaseline(value: $0, label: rw.thresholdLine) },
      hasReading: reading != nil,
      previewNow: reading.map {
        rw.previewNow(words.ruleState($0.state).lowercased(), words.value($0.value, draft.metric))
      } ?? "",
      severity: draft.severity.rawValue,
      severities: [
        PMRadioOption(value: RuleSeverity.page.rawValue, label: rw.page),
        PMRadioOption(value: RuleSeverity.ticket.rawValue, label: rw.ticket),
      ],
      channels: draft.channels,
      channelOptions: store.catalog.channels.map {
        PMCheckboxGroupOption(value: $0.value, label: $0.label)
      },
      channelsError: message(.channels, faults),
      notes: draft.description,
      submitLabel: rule == nil ? rw.create : rw.save,
      deleting: deleting,
      deleteTitle: aw.deleteTitle(rule?.name ?? ""),
      deleteBody: aw.deleteBody,
      deleteConfirm: aw.deleteConfirm,
      cancel: words.common.cancel)
  }

  private var actions: RuleActions {
    let store = app.store
    let rw = app.words.rule
    let aw = app.words.alerts
    let leave = {
      if id == nil { app.router.sheet = nil } else { app.router.back() }
    }
    return RuleActions(
      onNameChange: { app.ruleDraft.name = $0 },
      onServiceChange: { app.ruleDraft.serviceId = $0 },
      onMetricChange: {
        if let metric = $0.flatMap(RuleMetric.init(rawValue:)) { app.ruleDraft.metric = metric }
      },
      onComparisonChange: {
        if let comparison = Comparison(rawValue: $0) { app.ruleDraft.comparison = comparison }
      },
      onThresholdChange: { app.ruleDraft.threshold = $0 },
      onForSecondsChange: { app.ruleDraft.forSeconds = $0 },
      onSeverityChange: {
        if let severity = RuleSeverity(rawValue: $0) { app.ruleDraft.severity = severity }
      },
      onChannelsChange: { app.ruleDraft.channels = $0 },
      onNotesChange: { app.ruleDraft.description = $0 },
      onCancel: leave,
      onSubmit: {
        app.ruleTried = true
        guard Rules.faults(app.ruleDraft).isEmpty else { return }
        let name = app.ruleDraft.name.trimmingCharacters(in: .whitespaces)
        _ = store.saveRule(id, app.ruleDraft)
        leave()
        app.announce(id == nil ? rw.created(name) : rw.saved(name), tone: .success)
      },
      onDeletingChange: { deleting = $0 },
      onConfirmDelete: {
        deleting = false
        guard let id, let (rule, index) = store.deleteRule(id) else { return }
        app.router.back()
        app.announce(
          aw.deleted(rule.name), tone: .success,
          action: PMToastAction(label: app.words.common.undo) {
            store.restoreRule(rule, at: index)
            app.announce(aw.restored(rule.name))
          }, seconds: 6)
      },
      onRetry: { app.retry() })
  }
}
