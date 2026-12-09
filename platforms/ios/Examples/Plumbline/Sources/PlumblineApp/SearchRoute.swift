// Search: the phone's way to the web's command palette (`App.tsx`), the model
// and actions of the emitted SearchPage (`Screens/search.json`). Before a
// query it lists the pages and what can be started; with one it lists the
// open deals and the accounts whose names hold it. A hit takes the search's
// place, so Back returns to where the search began.

import PolymorphUI
import SwiftUI

/// The search page's fixed words.
struct SearchWords {
  var title = Words.Search.title
  var description = Words.Search.description
  var label = Words.Search.label
  var placeholder = Words.Search.placeholder
}

/// A kind of hit and the hits of it.
struct SearchGroup: Hashable, Sendable {
  var key: String
  var title: String
  var hits: [SearchHit]
}

/// One place a hit goes: `deal:d-1001`, `account:a-01`, a tab's name, `settings` or `new`.
struct SearchHit: Hashable, Sendable {
  var id: String
  var title: String
  var detail: String?
}

struct SearchRoute: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let query = app.searchQuery
    let groups = groups(query)
    SearchView(
      model: SearchModel(
        loadStatus: groups.isEmpty ? .empty : .ready,
        words: SearchWords(),
        query: query,
        emptyState: PMEmptyStateProps(
          title: Words.Search.empty, icon: .search, description: Words.Search.emptyBody),
        groups: groups),
      actions: SearchActions(
        onRetry: {},
        onQueryChange: { app.searchQuery = $0 },
        onOpen: open))
  }

  private func groups(_ query: String) -> [SearchGroup] {
    typealias W = Words.Search
    if query.trimmingCharacters(in: .whitespaces).isEmpty {
      return [
        SearchGroup(
          key: "pages", title: W.pages,
          hits: Tab.allCases.map { SearchHit(id: $0.rawValue, title: $0.label) }
            + [SearchHit(id: "settings", title: Words.Shell.settings)]),
        SearchGroup(
          key: "actions", title: W.actions, hits: [SearchHit(id: "new", title: Words.Shell.newDeal)]),
      ]
    }
    let found = Queries.search(app.state, query)
    return [
      SearchGroup(
        key: "deals", title: W.deals,
        hits: found.deals.map {
          SearchHit(
            id: "deal:\($0.id)", title: $0.name,
            detail: "\(Words.stage($0.stage)) · \(Format.money($0.value))")
        }),
      SearchGroup(
        key: "accounts", title: W.accounts,
        hits: found.accounts.map {
          SearchHit(
            id: "account:\($0.id)", title: $0.name, detail: Words.Account.meta($0.industry, $0.city))
        }),
    ].filter { !$0.hits.isEmpty }
  }

  private func open(_ id: String) {
    let router = app.router
    if id.hasPrefix("deal:") {
      router.replace(with: .deal(String(id.dropFirst(5))))
    } else if id.hasPrefix("account:") {
      router.replace(with: .account(String(id.dropFirst(8))))
    } else if id == "settings" {
      router.replace(with: .settings)
    } else if id == "new" {
      router.back()
      app.overlay = .form(dealId: nil)
    } else if let tab = Tab(rawValue: id) {
      router.show(tab)
    }
  }
}
