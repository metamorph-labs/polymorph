// Deploys: the emitted ListPage's model and actions. Fifteen to a page, as
// on the web; a filter that shortens the list leaves no page past its end.

import PolymorphUI
import SwiftUI

/// One deploy in the list.
struct DeployRow {
  var id: String
  var title: String
  var line: String
  var status: String
  var tone: PMBadgeTone
  var active: Bool
  var percent: Double
  var progress: String
}

struct DeploysRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  static let pageSize = 15

  var body: some View {
    DeploysView(model: model, actions: actions)
      .task { await app.load("deploys") }
  }

  private var model: DeploysModel {
    let store = app.store
    let words = app.words
    let filter = app.deploysFilter
    let now = store.now
    let text = filter.query.trimmingCharacters(in: .whitespaces).lowercased()
    let all = store.state.deploys.filter { $0.env == store.env }
      .sorted { $0.startedAt > $1.startedAt }
    let rows = all.map { ($0, Deploys.read($0, at: now)) }.filter { deploy, reading in
      (filter.service == nil || deploy.serviceId == filter.service)
        && (filter.status == nil || reading.status.rawValue == filter.status)
        && (text.isEmpty
          || [deploy.id, deploy.version, deploy.note, store.name(of: deploy.byId)].contains {
            $0.lowercased().contains(text)
          })
    }
    let pageCount = max(1, Int((Double(rows.count) / Double(Self.pageSize)).rounded(.up)))
    let page = min(filter.page, pageCount)
    let shown = rows.dropFirst((page - 1) * Self.pageSize).prefix(Self.pageSize)
    let filtered = filter.query != "" || filter.service != nil || filter.status != nil
    return DeploysModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "deploys"),
      words: words.deploys,
      description: words.deploys.description(
        Format.count(Double(all.count)), words.env(store.env)),
      query: filter.query,
      service: filter.service,
      services: store.catalog.services.map {
        .option(PMSelectOption(value: $0.id, label: $0.name))
      },
      status: filter.status,
      statuses: DeployStatus.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: words.status($0)))
      },
      filtered: filtered,
      resultCount: PMFilterResultCount(shown: Double(rows.count), total: Double(all.count)),
      rows: shown.map { deploy, reading in
        let name = store.catalog.service(deploy.serviceId)?.name ?? deploy.serviceId
        return DeployRow(
          id: deploy.id, title: "\(name) \(deploy.version)",
          line: words.deploys.line(
            deploy.id, words.strategy(deploy.strategy), store.name(of: deploy.byId),
            Format.ago(deploy.startedAt, now)),
          status: words.status(reading.status), tone: deployTone(reading.status),
          active: reading.status.active, percent: reading.percent,
          progress: words.deploys.progress(name, deploy.version))
      },
      page: Double(page),
      pageCount: Double(pageCount),
      paged: pageCount > 1,
      emptyState: PMEmptyStateProps(
        title: words.deploys.emptyTitle, icon: .delivery, description: words.deploys.emptyBody,
        action: filtered
          ? AnyView(
            PMButton(
              label: words.deploys.clear, appearance: .outlineNeutral,
              onClick: { app.deploysFilter = DeploysFilter() }))
          : nil),
      refreshing: refreshing)
  }

  private var actions: DeploysActions {
    DeploysActions(
      onQueryChange: {
        app.deploysFilter.query = $0
        app.deploysFilter.page = 1
      },
      onServiceChange: {
        app.deploysFilter.service = $0
        app.deploysFilter.page = 1
      },
      onStatusChange: {
        app.deploysFilter.status = $0
        app.deploysFilter.page = 1
      },
      onClear: { app.deploysFilter = DeploysFilter() },
      results: { app.words.deploys.results(Int($0.shown), Int($0.total ?? $0.shown)) },
      onPageChange: { app.deploysFilter.page = Int($0) },
      onOpen: { app.openDeploy($0) },
      onStart: { app.startDeploy() },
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
