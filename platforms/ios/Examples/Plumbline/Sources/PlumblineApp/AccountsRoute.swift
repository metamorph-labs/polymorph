// The accounts (`screens/AccountsPage.tsx`, `screens/AccountPage.tsx`): the
// model and actions of the emitted ListPage (`Screens/accounts.json`), and one
// account's page, written by hand.
//
// On a phone the web's table of accounts becomes a list, a row an account,
// with the open pipeline at its end. The table's column sort becomes an Order
// choice beside the filters. An account's deals are a list too, each opening
// its deal.

import PolymorphUI
import SwiftUI

/// The accounts list's fixed words.
struct AccountsWords {
  var title = Words.Accounts.title
  var search = Words.Accounts.search
  var searchPlaceholder = Words.Accounts.searchPlaceholder
  var region = Words.Accounts.region
  var anyRegion = Words.Accounts.anyRegion
  var industry = Words.Accounts.industry
  var anyIndustry = Words.Accounts.anyIndustry
  var owner = Words.Accounts.owner
  var anyOwner = Words.Accounts.anyOwner
  var sort = Words.Accounts.sort
  var list = Words.Accounts.list
  var pages = Words.Accounts.pages
}

/// One account as the list shows it.
struct AccountItem: Hashable, Sendable {
  var id: String
  var name: String
  var detail: String
  var pipeline: String?
}

struct AccountsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var filter = AccountFilter()
  @State private var page = 1
  @State private var refreshing = false

  private static let key = "accounts"

  var body: some View {
    AccountsView(model: model, actions: actions)
      .task { await app.visit(Self.key) }
  }

  private var model: AccountsModel {
    typealias W = Words.Accounts
    let state = app.state
    let today = app.today
    let held = app.forced == .empty
    let rows = Metrics.accountRows(state.accounts, state.deals, state.activities)
    let filtered = held ? [] : Queries.accounts(rows, filter)
    let pageCount = max(1, (filtered.count + Queries.pageSize - 1) / Queries.pageSize)
    let at = min(page, pageCount)
    return AccountsModel(
      loadStatus: app.shown(Self.key, filtered.isEmpty ? .empty : .ready),
      words: AccountsWords(),
      description: W.description(state.accounts.count),
      refreshing: refreshing,
      query: filter.query,
      regionOptions: options(Region.allCases.map { ($0.rawValue, Words.region($0)) }),
      region: filter.region?.rawValue,
      industryOptions: options(Array(Set(state.accounts.map(\.industry))).sorted().map { ($0, $0) }),
      industry: filter.industry,
      ownerOptions: options(state.reps.map { ($0.id, $0.name) }),
      owner: filter.ownerId,
      sortOptions: options(AccountSort.allCases.map { ($0.rawValue, W.sort($0)) }),
      sort: filter.sort.rawValue,
      isFiltered: filter.isFiltered,
      resultCount: PMFilterResultCount(shown: Double(filtered.count), total: Double(state.accounts.count)),
      filterMessages: PMFilterBarMessages(
        clear: W.clear,
        resultCount: { count in W.results(Int(count.shown), Int(count.total ?? count.shown)) },
        filters: W.filters),
      emptyState: PMEmptyStateProps(
        title: W.emptyTitle, icon: .search, description: W.emptyBody,
        action: filter.isFiltered
          ? AnyView(PMButton(label: W.clear, appearance: .outlineNeutral, onClick: { narrow { $0 = AccountFilter(sort: $0.sort) } }))
          : nil),
      rows: filtered.dropFirst((at - 1) * Queries.pageSize).prefix(Queries.pageSize).map { row in
        AccountItem(
          id: row.account.id, name: row.account.name,
          detail: W.row(Words.region(row.account.region), app.name(row.account.ownerId), row.open)
            + " · " + (row.last.map { Words.Common.fromToday($0 - today) } ?? W.never),
          pipeline: row.pipeline == 0 ? nil : Format.short(row.pipeline))
      },
      page: Double(at),
      pageCount: Double(pageCount),
      hasPages: pageCount > 1)
  }

  /// A change to the filters: back to the first page.
  private func narrow(_ change: (inout AccountFilter) -> Void) {
    change(&filter)
    page = 1
  }

  private var actions: AccountsActions {
    AccountsActions(
      onRetry: { app.retry() },
      onRefresh: {
        Task {
          refreshing = true
          await app.refresh()
          refreshing = false
        }
      },
      onQueryChange: { value in narrow { $0.query = value } },
      onRegionChange: { value in narrow { $0.region = value.flatMap(Region.init(rawValue:)) } },
      onIndustryChange: { value in narrow { $0.industry = value } },
      onOwnerChange: { value in narrow { $0.ownerId = value } },
      onSortChange: { value in
        if let sort = value.flatMap(AccountSort.init(rawValue:)) { narrow { $0.sort = sort } }
      },
      onClear: { narrow { $0 = AccountFilter(sort: $0.sort) } },
      onOpen: { app.router.open(.account($0)) },
      onPageChange: { page = Int($0) })
  }
}

/// One account: what it is worth, every deal with it, and everything that has happened.
struct AccountScreen: View {
  @Environment(AppModel.self) private var app
  let id: String

  var body: some View {
    if let account = app.state.account(id) {
      AccountPage(account: account)
    } else {
      Missing(
        title: Words.Account.notFoundTitle, body: Words.Account.notFoundBody,
        action: Words.Account.notFoundAction, onAction: { app.router.show(.accounts) })
    }
  }
}

private struct AccountPage: View {
  @Environment(AppModel.self) private var app
  let account: Account
  @State private var all = false

  private static let firstEvents = 8
  private typealias W = Words.Account

  var body: some View {
    let state = app.state
    let key = "account:\(account.id)"
    let status = app.shown(key, .ready)
    let deals = state.deals.filter { $0.accountId == account.id }
      .sorted { $0.isOpen != $1.isOpen ? $0.isOpen : $0.close > $1.close }
    let events = history(deals)
    let visible = all ? events : Array(events.prefix(Self.firstEvents))
    let owner = state.person(account.ownerId)
    PMDetailPage(
      loadStatus: status == .loading ? .ready : status,
      onRetry: { app.retry() },
      title: account.name,
      meta: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMBadge(Words.region(account.region))
          PMText(W.meta(account.industry, account.city), size: .sm, tone: .secondary)
          if let owner {
            PMInline(gap: .s2, align: .center) {
              PMAvatar(name: owner.name, size: .sm)
              PMText(owner.name, size: .sm)
            }
          }
        }
      },
      actions: {
        // An account that failed to load offers nothing to act on.
        if status == .ready || status == .loading {
          PMButton(
            label: W.newDeal, appearance: .solidAccent, icon: .add,
            onClick: { app.overlay = .form(dealId: nil, accountId: account.id) })
        }
      },
      aside: { aside(owner: owner) }
    ) {
      PMStack(gap: .s5) {
        figures(deals, loading: status == .loading)
        revenue(deals, loading: status == .loading)
        PMCard(title: W.dealsTitle) {
          if deals.isEmpty {
            PMEmptyState(title: W.dealsEmptyTitle, icon: .document, description: W.dealsEmptyBody)
          } else {
            PMList(label: W.dealsLabel) {
              ForEach(deals) { deal in
                PMList.Item(
                  title: deal.name,
                  description: "\(Words.stage(deal.stage)) · \(app.name(deal.ownerId)) · \(Format.day(deal.close))",
                  meta: Format.money(deal.value), onSelect: { app.router.open(.deal(deal.id)) })
              }
            }
          }
        }
        PMCard(title: W.historyTitle) {
          if events.isEmpty {
            PMText(W.historyNone, tone: .secondary)
          } else {
            PMStack(gap: .s3) {
              PMTimeline(events: visible, label: W.historyLabel(account.name))
              if events.count > visible.count {
                PMInline {
                  PMButton(
                    label: W.older(events.count - visible.count), appearance: .ghostNeutral,
                    size: .sm, onClick: { all = true })
                }
              }
            }
          }
        }
      }
    }
    .task(id: account.id) { await app.visit(key) }
  }

  private func figures(_ deals: [Deal], loading: Bool) -> some View {
    let open = deals.filter(\.isOpen)
    let won = deals.filter { $0.stage == .won }
    let lost = deals.filter { $0.stage == .lost }
    return PMCard {
      PMGrid(columns: .columns2, gap: .s5) {
        PMStat(
          props: PMStatProps(
            label: W.won, value: Format.short(won.reduce(0) { $0 + $1.value }), numeric: true,
            description: W.deals(won.count, lost.count), loading: loading,
            loadingLabel: Words.Common.loading))
        PMStat(
          props: PMStatProps(
            label: W.pipeline, value: Format.short(open.reduce(0) { $0 + $1.value }), numeric: true,
            description: W.open(open.count), loading: loading, loadingLabel: Words.Common.loading))
      }
    }
  }

  private func revenue(_ deals: [Deal], loading: Bool) -> some View {
    let fiscal = app.state.settings.fiscalStart
    let quarters = Metrics.quarterlyRevenue(
      deals, Periods.quarter(of: app.today, fiscalStart: fiscal), count: 8)
    let anyWon = deals.contains { $0.stage == .won }
    return PMCard(title: W.revenueTitle) {
      PMBarChart(
        data: anyWon
          ? quarters.map { start, revenue in
            let named = Periods.name(of: DayRange(start: start, end: start), fiscalStart: fiscal)
            return [
              "quarter": .text(Words.Common.quarter(named.quarter, named.year, fiscal: fiscal != 0)),
              "revenue": .number(revenue),
            ]
          } : [],
        series: [PMChartSeries(key: "revenue", label: W.revenueSeries)],
        x: PMChartXAxis(key: "quarter", label: W.revenueX),
        label: W.revenueLabel,
        y: PMChartYAxis(label: W.revenueMeasure, format: moneyFormat),
        size: .sm, locale: Format.locale, loading: loading)
    }
  }

  private func aside(owner: Person?) -> some View {
    let people = app.state.contacts.filter { $0.accountId == account.id }
    let facts: [(String, String)] = [
      (W.owner, owner?.name ?? ""), (W.region, Words.region(account.region)),
      (W.industry, account.industry), (W.city, account.city),
      (W.employees, Format.count(account.employees)), (W.since, Format.day(account.since)),
    ]
    return PMStack(gap: .s5) {
      PMCard(title: W.about) {
        PMDescriptionList(
          items: facts.map { PMDescriptionListItem(term: $0.0, detail: AnyView(PMText($0.1))) })
      }
      PMCard(title: W.contactsTitle) {
        PMList(label: W.contactsLabel) {
          ForEach(people) { contact in
            PMList.Item(
              title: contact.name, description: contact.title,
              leading: { PMAvatar(name: contact.name, size: .sm) })
          }
        }
      }
    }
  }

  /// Each deal's start and close, and every activity on the account's deals, newest first.
  private func history(_ deals: [Deal]) -> [PMTimelineEvent] {
    var dated: [(Int, PMTimelineEvent)] = []
    let names = Dictionary(uniqueKeysWithValues: deals.map { ($0.id, $0) })
    for deal in deals {
      for (index, entry) in deal.history.enumerated() {
        if index != 0 && entry.stage != .won && entry.stage != .lost { continue }
        let icon: PMIconRole =
          switch entry.stage {
          case .won: .confirm
          case .lost: .close
          default: .add
          }
        let tone: PMTimelineTone =
          switch entry.stage {
          case .won: .success
          case .lost: .danger
          default: .accent
          }
        dated.append(
          (
            entry.day,
            PMTimelineEvent(
              title: index == 0
                ? "\(Words.Deal.activityCreated): \(deal.name)"
                : "\(Words.stage(entry.stage)): \(deal.name)",
              time: Format.day(entry.day), detail: Format.money(deal.value), icon: icon, tone: tone)
          ))
      }
    }
    for activity in app.state.activities {
      guard let deal = names[activity.dealId] else { continue }
      dated.append(
        (
          activity.day,
          PMTimelineEvent(
            title: activity.text, time: Format.day(activity.day),
            detail: "\(Words.kind(activity.kind)) · \(deal.name)", icon: kindIcon(activity.kind))
        ))
    }
    return dated.sorted { $0.0 > $1.0 }.map(\.1)
  }
}
