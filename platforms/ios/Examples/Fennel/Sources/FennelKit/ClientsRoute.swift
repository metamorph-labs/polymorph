// Clients: the emitted ListPage's model and actions. Each row says what the
// client was invoiced and holds a sparkline of the last six months; a row
// opens the client's form in a sheet.

import PolymorphUI
import SwiftUI

/// One client in the list.
struct ClientRow {
  var id: String
  var name: String
  var line: String
  var invoiced: String
  var trend: [Double]
  var trendLabel: String
}

struct ClientsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    ClientsView(model: model, actions: actions)
      .task { await app.load("clients") }
  }

  private var model: ClientsModel {
    let store = app.store
    let words = app.words.clients
    let account = store.account
    let currency = account?.business.currency ?? .EUR
    let all = account.map { Ledger.clientTotals($0, today: store.today) } ?? []
    let sorted = all.sorted { $0.client.name < $1.client.name }
    let text = Check.trimmed(app.clientsQuery).lowercased()
    let rows = sorted.filter { totals in
      text.isEmpty
        || [totals.client.name, totals.client.contact, totals.client.city].contains {
          $0.lowercased().contains(text)
        }
    }
    let filtered = !text.isEmpty
    return ClientsModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "clients"),
      words: words,
      description: words.description(all.count),
      query: app.clientsQuery,
      filtered: filtered,
      resultCount: PMFilterResultCount(shown: Double(rows.count), total: Double(all.count)),
      rows: rows.map { totals in
        ClientRow(
          id: totals.client.id, name: totals.client.name,
          line: words.line(totals.client.contact, totals.client.city),
          invoiced: Format.money(totals.invoiced, currency, whole: true),
          trend: totals.trend, trendLabel: words.trend(totals.client.name))
      },
      emptyState: filtered
        ? PMEmptyStateProps(
          title: words.filteredTitle, icon: .search, description: words.filteredBody,
          action: AnyView(
            PMButton(
              label: words.clear, appearance: .outlineNeutral,
              onClick: { app.clientsQuery = "" })))
        : PMEmptyStateProps(
          title: words.noneTitle, icon: .team, description: words.noneBody,
          action: AnyView(
            PMButton(
              label: words.new, appearance: .outlineNeutral, icon: .add,
              onClick: { app.newClient() }))),
      refreshing: refreshing)
  }

  private var actions: ClientsActions {
    ClientsActions(
      onQueryChange: { app.clientsQuery = $0 },
      onClear: { app.clientsQuery = "" },
      results: { app.words.clients.count(Int($0.shown), Int($0.total ?? $0.shown)) },
      onOpen: { app.router.sheet = .client($0) },
      onNew: { app.newClient() },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(app.store.loadSeconds))
          refreshing = false
        }
      },
      onRetry: { app.retry() })
  }
}
