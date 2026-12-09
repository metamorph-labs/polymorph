// Search, the phone's form of the web's command palette: the emitted page's model and actions
// (`Screens/search.json`). With no query it lists the pages and what can be started; as a person
// types it lists the reports, segments and accounts that hold the words. A hit closes Search and
// opens its place, as the palette closes when a command runs: a report, an account, Settings or a
// new report takes Search's place on the stack, so Back returns to where Search was opened; a page
// shows its tab; a segment or an annotation opens its sheet.

import PolymorphUI
import SwiftUI

/// Search's words.
struct SearchWords {
  var title = AppWords.searchTitle
  var description = AppWords.searchDescription
  var label = Words.Shell.Command.label
  var placeholder = Words.Shell.Command.placeholder
}

struct SearchRoute: View {
  @Environment(Tidemark.self) private var app
  @State private var query = ""

  private static let key = "search"

  var body: some View {
    if let session = app.session {
      let groups = SearchIndex.groups(query, state: session.state, accounts: session.data.accounts)
      SearchView(
        model: SearchModel(
          loadStatus: app.status(Self.key, empty: groups.isEmpty),
          words: SearchWords(),
          query: query,
          emptyState: emptyState,
          groups: groups),
        actions: SearchActions(
          onRetry: { app.retry(Self.key) },
          onQueryChange: { query = $0 },
          onOpen: open)
      )
      .task { await app.load(Self.key) }
    }
  }

  /// Nothing by that name, with the way to start again; or, before a query, nothing to search.
  private var emptyState: PMEmptyStateProps {
    if query.trimmingCharacters(in: .whitespaces).isEmpty {
      return PMEmptyStateProps(
        title: AppWords.searchNothingTitle, icon: .search, description: AppWords.searchNothingBody)
    }
    return PMEmptyStateProps(
      title: AppWords.searchNoneTitle, icon: .search, description: AppWords.searchNoneBody,
      action: AnyView(
        PMButton(label: AppWords.searchClear, appearance: .softAccent, onClick: { query = "" })))
  }

  /// Closes Search and opens the hit's place.
  private func open(_ id: String) {
    guard let place = SearchPlace(id: id) else { return }
    let router = app.router
    switch place {
    case .area(let area):
      router.back()
      router.show(area)
    case .settings: router.replaceTop(with: .settings)
    case .newReport(let kind): router.replaceTop(with: .newReport(kind))
    case .report(let id): router.replaceTop(with: .report(id))
    case .account(let id): router.replaceTop(with: .account(id))
    case .segment(let id):
      router.back()
      router.present(.segment(id))
    case .newSegment:
      router.back()
      router.present(.segment(nil))
    case .newAnnotation:
      router.back()
      router.present(.annotation(id: nil, day: nil))
    }
  }
}
