// Alert rules: the emitted ListPage's model and actions. A row opens the rule
// to edit; what the web's row menu does (duplicate, mute, switch off, delete)
// is on the rule's own page, because a phone row has no room for a menu.

import PolymorphUI
import SwiftUI

struct RuleRow {
  var id: String
  var title: String
  var line: String
  var state: String
  var tone: PMBadgeTone
}

struct RulesRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    AlertsView(model: model, actions: actions)
      .task { await app.load("rules") }
  }

  private var model: AlertsModel {
    let store = app.store
    let words = app.words
    let aw = words.alerts
    let filter = app.rulesFilter
    let beat = (store.now / 5000).rounded(.down) * 5000
    let all = store.state.rules.filter { $0.env == store.env }.compactMap {
      rule -> (AlertRule, Service, RuleReading)? in
      guard let service = store.catalog.service(rule.serviceId) else { return nil }
      return (rule, service, Rules.read(rule, service, at: beat, store.effects))
    }
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let rows = all.filter { rule, service, reading in
      (filter.state == nil || reading.state.rawValue == filter.state)
        && (text.isEmpty || rule.name.lowercased().contains(text)
          || service.name.lowercased().contains(text))
    }
    let firing = all.filter { $0.2.state == .firing }.count
    let filtered = filter != RulesFilter()
    return AlertsModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "rules"),
      words: aw,
      description: aw.description(all.count, firing, words.env(store.env)),
      query: filter.query,
      state: filter.state,
      states: RuleState.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.ruleState($0)))
      },
      filtered: filtered,
      resultCount: PMFilterResultCount(shown: Double(rows.count), total: Double(all.count)),
      rows: rows.map { rule, service, reading in
        RuleRow(
          id: rule.id, title: rule.name,
          line: aw.line(service.name, words.condition(rule))
            + " · " + aw.now(words.value(reading.value, rule.metric)),
          state: words.ruleState(reading.state), tone: ruleTone(reading.state))
      },
      emptyState: all.isEmpty
        ? PMEmptyStateProps(
          title: aw.noneTitle, icon: .notification, description: aw.noneBody,
          action: AnyView(
            PMButton(label: aw.create, appearance: .outlineNeutral, onClick: { app.newRule() })))
        : PMEmptyStateProps(
          title: aw.emptyTitle, icon: .notification, description: aw.emptyBody,
          action: AnyView(
            PMButton(
              label: aw.clear, appearance: .outlineNeutral,
              onClick: { app.rulesFilter = RulesFilter() }))))
  }

  private var actions: AlertsActions {
    AlertsActions(
      onQueryChange: { app.rulesFilter.query = $0 },
      onStateChange: { app.rulesFilter.state = $0 },
      onClear: { app.rulesFilter = RulesFilter() },
      results: { app.words.alerts.results(Int($0.shown), Int($0.total ?? $0.shown)) },
      onOpen: { app.editRule($0) },
      onCreate: { app.newRule() },
      onRetry: { app.retry() })
  }
}
