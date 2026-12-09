// Search, the third tab: a SearchPage over every live page, narrowed by
// space, writer and age and ordered three ways, its results as Cards with the
// words found marked by Highlight, a page of ten at a time. Before the person
// types it offers their recent searches and what people look for. The search
// is kept on the app, so it is still there after a visit to another tab.

import PolymorphUI
import SwiftUI

struct SearchScreen: View {
  @Environment(AppModel.self) private var app

  private static let size = 10

  var body: some View {
    @Bindable var app = app
    let query = app.search
    let started = !Search.terms(query.text).isEmpty || query.isFiltered
    let hits = started && app.forced != .empty ? Search.run(app.live, query, now: app.clock.now) : []
    let paged = Paged(hits, page: app.searchPage, size: Self.size)
    PMSearchPage(
      loadStatus: app.shown("search", started && hits.isEmpty ? .empty : .ready),
      onRetry: { app.retry() },
      title: Words.Search.title,
      search: {
        PMSearchInput(
          value: query.text,
          onChange: { text in
            app.search.text = text
            app.searchPage = 1
          }, placeholder: Words.Search.placeholder, clearLabel: Words.Search.clear,
          ariaLabel: Words.Search.label)
      },
      searchLabel: Words.Search.label,
      emptyState: PMEmptyStateProps(
        title: Words.Search.noneTitle, icon: .search, description: Words.Search.noneBody,
        action: query.isFiltered
          ? AnyView(
            PMButton(label: Words.Search.reset, appearance: .outlineNeutral, onClick: clearFilters))
          : nil),
      description: Words.Search.description,
      onSubmit: { app.searched(query.text) },
      filters: { filters(query, shown: hits.count, started: started) }
    ) {
      if started {
        PMStack(gap: .s5) {
          PMText(Words.Search.found(hits.count, query.text.trimmingCharacters(in: .whitespaces)), size: .sm, tone: .secondary)
          ForEach(paged.items, id: \.page.id) { hit in
            PMCard(
              title: hit.page.title,
              description: "\(app.space(hit.page.spaceId)?.name ?? "") · "
                + Words.Search.line(app.firstName(hit.page.updatedBy), app.clock.ago(hit.page.updatedAt)),
              href: "page:\(hit.page.id)", label: Words.Search.open(hit.page.title),
              onNavigate: { _ in
                app.searched(query.text)
                app.router.open(.page(hit.page.id))
              }
            ) {
              PMText(size: .sm, tone: .secondary) {
                PMHighlight(text: hit.excerpt, query: .single(query.text))
              }
            }
          }
          if paged.pageCount > 1 {
            PMPagination(
              page: Double(paged.page), pageCount: Double(paged.pageCount),
              onPageChange: { app.searchPage = Int($0) }, label: Words.Search.pages)
          }
        }
      } else {
        start
      }
    }
    .task { await app.visit("search") }
  }

  @ViewBuilder
  private func filters(_ query: Query, shown: Int, started: Bool) -> some View {
    PMFilterBar(
      isFiltered: query.isFiltered, onClear: clearFilters,
      resultCount: started ? PMFilterResultCount(shown: Double(shown)) : nil, fold: .narrow
    ) {
      PMSelect(
        options: spaceOptions(app, any: Words.Search.anySpace), value: query.spaceId ?? "",
        onChange: { value in
          app.search.spaceId = blank(value)
          app.searchPage = 1
        }, ariaLabel: Words.Search.space)
      PMSelect(
        options: personOptions(app, any: Words.Search.anyAuthor), value: query.authorId ?? "",
        onChange: { value in
          app.search.authorId = blank(value)
          app.searchPage = 1
        }, ariaLabel: Words.Search.author)
      PMSelect(
        options: Within.allCases.map {
          .option(PMSelectOption(value: $0.rawValue, label: Words.Search.withinLabel($0)))
        }, value: query.within.rawValue,
        onChange: { value in
          app.search.within = value.flatMap(Within.init(rawValue:)) ?? .any
          app.searchPage = 1
        }, ariaLabel: Words.Search.within)
      PMSelect(
        options: SortBy.allCases.map {
          .option(PMSelectOption(value: $0.rawValue, label: Words.Search.sortLabel($0)))
        }, value: query.sort.rawValue,
        onChange: { value in app.search.sort = value.flatMap(SortBy.init(rawValue:)) ?? .relevance },
        ariaLabel: Words.Search.sort)
    }
  }

  /// What the tab offers before anything is typed.
  private var start: some View {
    let recent = app.account.recentSearches
    return PMStack(gap: .s6) {
      PMEmptyState(
        title: Words.Search.startTitle, icon: .search, headingLevel: .headingLevel2,
        description: Words.Search.startBody)
      if !recent.isEmpty {
        PMList(label: Words.Search.recent) {
          ForEach(recent, id: \.self) { text in
            PMList.Item(
              title: text, onSelect: { app.search.text = text },
              leading: { PMIcon(name: .time) })
          }
        }
      }
      PMStack(gap: .s3) {
        PMHeading(Words.Search.tryTitle, level: .level2, size: .md)
        PMInline(gap: .s2, wrap: true) {
          ForEach(Words.Search.tries, id: \.self) { text in
            PMButton(
              label: text, appearance: .outlineNeutral, size: .sm,
              onClick: { app.search.text = text })
          }
        }
      }
    }
  }

  private func clearFilters() {
    app.search.spaceId = nil
    app.search.authorId = nil
    app.search.within = .any
    app.searchPage = 1
  }
}
