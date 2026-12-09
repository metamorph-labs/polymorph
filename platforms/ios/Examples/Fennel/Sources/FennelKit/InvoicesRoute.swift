// Invoices: the emitted ListPage's model and actions. The newest invoice comes
// first. The search reads the number, the client and the lines, as the web's
// does; the status filter knows that a sent invoice past its due day is late.

import PolymorphUI
import SwiftUI

/// One invoice in the list.
struct InvoiceRow {
  var id: String
  var title: String
  var line: String
  var total: String
  var status: String
  var tone: PMBadgeTone
}

func statusTone(_ state: InvoiceState) -> PMBadgeTone {
  switch state {
  case .draft: .neutral
  case .sent: .info
  case .overdue: .danger
  case .paid: .success
  }
}

struct InvoicesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refreshing = false

  var body: some View {
    InvoicesView(model: model, actions: actions)
      .task { await app.load("invoices") }
  }

  private var model: InvoicesModel {
    let store = app.store
    let words = app.words.invoices
    let filter = app.invoicesFilter
    let account = store.account
    let today = store.today
    let currency = account?.business.currency ?? .EUR
    let all = (account?.invoices ?? []).sorted {
      $0.issued != $1.issued ? $0.issued > $1.issued : $0.number > $1.number
    }
    let text = Check.trimmed(filter.query).lowercased()
    let name = { (invoice: Invoice) in account?.client(invoice.clientId)?.name ?? "" }
    let rows = all.filter { invoice in
      (filter.status == "all" || Ledger.state(invoice, today: today).rawValue == filter.status)
        && (filter.client == nil || invoice.clientId == filter.client)
        && (text.isEmpty
          || ([invoice.number, name(invoice)] + invoice.lines.map(\.description)).contains {
            $0.lowercased().contains(text)
          })
    }
    let filtered = filter != InvoicesFilter()
    let summary = Ledger.summarise(account?.invoices ?? [], today: today)
    return InvoicesModel(
      loadStatus: app.shown(rows.isEmpty ? .empty : .ready, page: "invoices"),
      words: words,
      description: words.description(
        all.count, Format.money(summary.outstanding, currency, whole: true)),
      query: filter.query,
      status: filter.status == "all" ? nil : filter.status,
      statuses: InvoiceState.allCases.map {
        .option(PMSelectOption(value: $0.rawValue, label: app.words.status($0)))
      },
      client: filter.client,
      clients: (account?.clients ?? []).sorted { $0.name < $1.name }.map {
        .option(PMSelectOption(value: $0.id, label: $0.name))
      },
      filtered: filtered,
      resultCount: PMFilterResultCount(shown: Double(rows.count), total: Double(all.count)),
      rows: rows.map { invoice in
        let state = Ledger.state(invoice, today: today)
        let when =
          switch state {
          case .paid: words.paidOn(Format.day(invoice.paidAt ?? invoice.due))
          case .draft: words.issuedOn(Format.day(invoice.issued))
          default: words.due(Format.day(invoice.due))
          }
        return InvoiceRow(
          id: invoice.id, title: "\(invoice.number) · \(name(invoice))", line: when,
          total: Format.money(Ledger.total(invoice), currency),
          status: app.words.status(state), tone: statusTone(state))
      },
      emptyState: filtered
        ? PMEmptyStateProps(
          title: words.filteredTitle, icon: .search, description: words.filteredBody,
          action: AnyView(
            PMButton(
              label: words.clear, appearance: .outlineNeutral,
              onClick: { app.invoicesFilter = InvoicesFilter() })))
        : PMEmptyStateProps(
          title: words.noneTitle, icon: .document, description: words.noneBody,
          action: AnyView(
            PMButton(
              label: words.new, appearance: .outlineNeutral, icon: .add,
              onClick: { app.newInvoice() }))),
      refreshing: refreshing)
  }

  private var actions: InvoicesActions {
    InvoicesActions(
      onQueryChange: { app.invoicesFilter.query = $0 },
      onStatusChange: { app.invoicesFilter.status = $0 ?? "all" },
      onClientChange: { app.invoicesFilter.client = $0 },
      onClear: { app.invoicesFilter = InvoicesFilter() },
      results: { app.words.invoices.count(Int($0.shown), Int($0.total ?? $0.shown)) },
      onOpen: { app.openInvoice($0) },
      onNew: { app.newInvoice(client: app.invoicesFilter.client) },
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
