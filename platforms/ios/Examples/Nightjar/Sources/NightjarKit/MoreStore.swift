// More: the pages the five tabs leave out, each a row that pushes it.

import PolymorphUI
import SwiftUI

struct MoreRow {
  var id: String
  var title: String
  var line: String
  var icon: PMIconRole
}

struct MoreRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let store = app.store
    let words = app.words.more
    let beat = (store.now / 5000).rounded(.down) * 5000
    let rules = store.state.rules.filter { $0.env == store.env }
    let firing = rules.filter { rule in
      guard let service = store.catalog.service(rule.serviceId) else { return false }
      return Rules.read(rule, service, at: beat, store.effects).state == .firing
    }
    MoreView(
      model: MoreModel(
        loadStatus: app.forced ?? .ready,
        words: words,
        pages: [
          MoreRow(id: "logs", title: words.logs, line: words.logsLine, icon: .terminal),
          MoreRow(
            id: "rules", title: words.alerts, line: words.alertsLine(rules.count, firing.count),
            icon: .notification),
          MoreRow(
            id: "access", title: words.access,
            line: words.accessLine(store.state.tokens.count), icon: .key),
          MoreRow(id: "audit", title: words.audit, line: words.auditLine, icon: .ledger),
          MoreRow(id: "settings", title: words.settings, line: words.settingsLine, icon: .settings),
        ],
        emptyState: PMEmptyStateProps(title: words.title)),
      actions: MoreActions(
        onOpen: { page in
          switch page {
          case "logs": app.router.open(.logs(""))
          case "rules": app.router.open(.rules)
          case "access": app.router.open(.access)
          case "audit": app.router.open(.audit)
          default: app.router.open(.settings)
          }
        },
        onRetry: { app.retry() }))
  }
}
