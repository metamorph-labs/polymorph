// Services: the emitted ListPage's model and actions. The filters live on the
// app model, so they hold while a person opens a service and comes back.

import PolymorphUI
import SwiftUI

struct ServicesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    ServicesView(model: model, actions: actions)
      .task { await app.load("services") }
  }

  private var model: ServicesModel {
    let store = app.store
    let words = app.words
    let filter = app.servicesFilter
    let beat = (store.now / 5000).rounded(.down) * 5000
    let query = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let rows = serviceHealth(store, at: beat).filter { service, _, health in
      (filter.team == nil || service.team == filter.team)
        && (filter.health == nil || health.rawValue == filter.health)
        && (query.isEmpty
          || [service.name, service.team, service.language].contains {
            $0.lowercased().contains(query)
          })
    }
    let teams = Array(Set(store.catalog.services.map(\.team))).sorted()
    let filtered = filter != ServicesFilter()
    return ServicesModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "services"),
      words: words.services,
      description: words.services.description(rows.count, words.env(store.env)),
      query: filter.query,
      team: filter.team,
      teams: teams.map { .option(PMSelectOption(value: $0, label: $0)) },
      health: filter.health,
      healths: Health.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.health($0)))
      },
      filtered: filtered,
      resultCount: PMFilterResultCount(
        shown: Double(rows.count), total: Double(store.catalog.services.count)),
      rows: rows.map { serviceRow($0.0, $0.1, $0.2, env: store.env, at: beat, store: store) },
      emptyState: PMEmptyStateProps(
        title: words.services.emptyTitle, icon: .search, description: words.services.emptyBody,
        action: filtered
          ? AnyView(
            PMButton(
              label: words.services.clear, appearance: .outlineNeutral,
              onClick: { app.servicesFilter = ServicesFilter() }))
          : nil),
      refreshing: refreshing)
  }

  private var actions: ServicesActions {
    ServicesActions(
      onQueryChange: { app.servicesFilter.query = $0 },
      onTeamChange: { app.servicesFilter.team = $0 },
      onHealthChange: { app.servicesFilter.health = $0 },
      onClear: { app.servicesFilter = ServicesFilter() },
      results: { app.words.services.results(Int($0.shown), Int($0.total ?? $0.shown)) },
      onOpen: { app.router.open(.service($0)) },
      onDeploy: { app.startDeploy() },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(app.store.loadSeconds))
          app.store.tick()
          refreshing = false
        }
      },
      onRetry: { app.retry() })
  }
}
