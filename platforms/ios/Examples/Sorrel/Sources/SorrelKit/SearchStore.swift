// Search: the emitted screen's model and actions. The words and the filters
// live on the app, so a person's name in a message can open the search
// already narrowed to the mail they sent.

import PolymorphUI
import SwiftUI

/// One conversation found, as the search draws it.
struct SearchRow: Hashable {
  var id: String
  var href: String
  /// What VoiceOver reads for the card: "Open “subject”".
  var label: String
  var subject: String
  var line: String
  var excerpt: String
  var attachment: Bool
}

/// A search kept from before.
struct RecentRow: Hashable {
  var query: String
}

/// What the Search tab is asked: its words, its filters and how many results it shows.
struct SearchAsk: Hashable {
  var query = ""
  var filters = SearchFilters()
  var windows = 1
}

extension AppModel {
  /// The Search tab, narrowed to the mail one address sent.
  func searchFrom(_ email: String) {
    search = SearchAsk(filters: SearchFilters(from: email.lowercased()))
    router.show(.search)
  }
}

struct SearchRoute: View {
  @Environment(AppModel.self) private var app

  private var words: SearchWords { app.words.search }

  var body: some View {
    SearchView(model: model, actions: actions)
      .task { app.store.load() }
  }

  private var model: SearchModel {
    let store = app.store
    let ask = app.search
    let clock = store.clock
    let me = store.persona?.name ?? ""
    let hits = Search.search(
      store.conversations, query: ask.query, filters: ask.filters, clock: clock)
    let shown = hits.prefix(ask.windows * listWindow)
    let asked = !Search.words(ask.query).isEmpty || ask.filters.isFiltered
    let status: PMLoadStatus = store.loaded ? (asked && hits.isEmpty ? .empty : .ready) : .loading
    let mail = app.words.mail
    let dates: PMDateRange? = {
      guard let after = ask.filters.after, let before = ask.filters.before else { return nil }
      return PMDateRange(start: clock.calendarDate(after), end: clock.calendarDate(before))
    }()
    return SearchModel(
      loadStatus: app.shown(status),
      words: words,
      query: ask.query,
      from: ask.filters.from,
      people: store.contacts.sorted { $0.name < $1.name }.map {
        PMComboboxOption(value: $0.email.lowercased(), label: $0.name, description: $0.email)
      },
      labelId: ask.filters.labelId,
      labels: store.labels.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      dates: dates,
      attachment: ask.filters.attachment ? .checked : .unchecked,
      filtered: ask.filters.isFiltered,
      asked: asked,
      hasRecent: !store.recentSearches.isEmpty,
      recents: store.recentSearches.map(RecentRow.init),
      found: words.found(hits.count),
      terms: .multiple(Search.words(ask.query)),
      hits: shown.map { hit in
        let conversation = hit.conversation
        let subject = conversation.subject.isEmpty ? mail.noSubject : conversation.subject
        return SearchRow(
          id: conversation.id, href: "sorrel:thread/\(conversation.id)",
          label: words.open(subject), subject: subject,
          line: words.line(
            Mailbox.correspondents(conversation, me: me, meWord: mail.me),
            clock.rowTime(Mailbox.latestAt(conversation)), conversation.messages.count),
          excerpt: hit.excerpt, attachment: Mailbox.hasAttachments(conversation))
      },
      hasMore: shown.count < hits.count,
      position: mail.position(shown.count, hits.count),
      emptyState: PMEmptyStateProps(
        title: words.noneTitle, icon: .search, description: words.noneDescription,
        action: ask.filters.isFiltered
          ? AnyView(
            PMButton(
              label: words.reset, appearance: .outlineNeutral,
              onClick: { app.search.filters = SearchFilters() }))
          : nil))
  }

  private var actions: SearchActions {
    let store = app.store
    let clock = store.clock
    return SearchActions(
      onQueryChange: {
        app.search.query = $0
        app.search.windows = 1
      },
      onSubmit: { store.searched(app.search.query) },
      onFromChange: { app.search.filters.from = $0 },
      onLabelChange: { app.search.filters.labelId = $0 },
      onDatesChange: { range in
        app.search.filters.after = range.map { clock.date($0.start) }
        app.search.filters.before = range.map { clock.date($0.end) }
      },
      onAttachmentChange: { app.search.filters.attachment = $0 == .checked },
      onReset: { app.search.filters = SearchFilters() },
      onRecent: { query in
        app.search.query = query
        store.searched(query)
      },
      onClearRecent: { store.clearSearches() },
      onOpen: { href in
        let id = String(href.dropFirst("sorrel:thread/".count))
        // A search's query is kept once a result is opened from it.
        store.searched(app.search.query)
        app.router.open(.thread(id))
      },
      onMore: { app.search.windows += 1 }, onRetry: { app.retry() })
  }
}
