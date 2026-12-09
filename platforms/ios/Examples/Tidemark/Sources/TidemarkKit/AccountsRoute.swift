// The accounts behind the numbers: the emitted page's model and actions (`Screens/accounts.json`).
// The Accounts tab lists every account, and keeps its search, filters, sort and page for the scene.
// A drill, the accounts behind a mark someone chose on a chart, pushes the same page onto the stack
// the chart is on, narrowed to those accounts and named by an Alert, so Back returns to the chart;
// its filters are its own. The web shows an account beside the list; a phone pushes it.

import PolymorphUI
import SwiftUI

/// The accounts page's words.
struct AccountsWords {
  var title = Words.Accounts.title
  var search = Words.Accounts.search
  var searchPlaceholder = Words.Accounts.searchPlaceholder
  var segment = Words.Accounts.segment
  var everyone = Words.Accounts.everyone
  var plan = Words.Accounts.plan
  var anyPlan = Words.Accounts.anyPlan
  var list = Words.Accounts.list
  var pages = Words.Accounts.pages
}

/// One account as a row of the list, every cell as text.
struct AccountsRow: Hashable, Sendable {
  var id: String
  var name: String
  /// Its plan and its country.
  var detail: String
  var mrr: String
  var signedUp: String
}

struct AccountsRoute: View {
  /// The accounts behind a mark, or `nil` for every account.
  let drill: Drill?

  var body: some View {
    if let drill {
      DrilledAccounts(drill: drill)
    } else {
      EveryAccount()
    }
  }
}

/// The Accounts tab's list, whose place is kept for the scene.
private struct EveryAccount: View {
  @SceneStorage("tidemark.accounts") private var filter = AccountFilter()

  var body: some View {
    AccountsPage(drill: nil, filter: $filter)
  }
}

/// A drill's list, whose filters last as long as the page.
private struct DrilledAccounts: View {
  let drill: Drill
  @State private var filter = AccountFilter()

  var body: some View {
    AccountsPage(drill: drill, filter: $filter)
  }
}

private struct AccountsPage: View {
  @Environment(Tidemark.self) private var app
  let drill: Drill?
  @Binding var filter: AccountFilter

  private static let key = "accounts"

  var body: some View {
    if let session = app.session {
      page(session)
        .task { await app.load(Self.key) }
    }
  }

  private func page(_ session: Session) -> some View {
    let words = Words.Accounts.self
    let data = session.data
    let matching = AccountList.matching(
      data.accounts, drill: drill, segment: Query.segmentAccounts(session.context, filter.segmentId),
      filter: filter)
    let sorted = AccountList.sorted(matching, by: filter.sort, ascending: filter.ascending)
    let perPage = AccountList.perPage
    let page = ReportLibrary.page(filter.page, of: sorted.count, perPage: perPage)
    let pages = ReportLibrary.pageCount(sorted.count, perPage: perPage)
    let status = app.status(Self.key, empty: matching.isEmpty)
    let total = drill?.accounts.count ?? data.accounts.count

    return AccountsView(
      model: AccountsModel(
        loadStatus: status,
        words: AccountsWords(),
        description: words.description(data.accounts.count),
        drilled: drill != nil,
        drillTitle: drill.map { words.drillTitle($0.accounts.count) } ?? "",
        drillBody: drill.map { words.drillBody($0.label) } ?? "",
        query: filter.query,
        segmentOptions: options(session.state.segments.map { ($0.id, $0.name) }),
        segment: filter.segmentId,
        planOptions: options(Catalog.plans.map { ($0.key, $0.label) }),
        plan: filter.plan,
        isFiltered: filter.isFiltered,
        resultCount: PMFilterResultCount(
          shown: Double(status == .empty ? 0 : matching.count), total: Double(total)),
        filterMessages: PMFilterBarMessages(
          clear: words.clear,
          resultCount: { words.results(Int($0.shown), Int($0.total ?? $0.shown)) },
          filters: words.filters),
        emptyState: emptyState,
        rows: ReportLibrary.slice(sorted, page: page, perPage: perPage).map { row($0, session) },
        columns: columns,
        sort: PMDataTableSort(key: filter.sort.rawValue, direction: filter.ascending ? .asc : .desc),
        paged: pages > 1,
        page: Double(page),
        pageCount: Double(pages)),
      actions: AccountsActions(
        onRetry: { app.retry(Self.key) },
        onQueryChange: { query in narrow { $0.query = query } },
        onSegmentChange: { segment in narrow { $0.segmentId = segment } },
        onPlanChange: { plan in narrow { $0.plan = plan } },
        onClear: { filter = filter.cleared },
        getRowId: { $0.id },
        getRowName: { $0.name },
        onRowClick: { app.router.open(.account($0.id)) },
        onSortChange: { sort in
          narrow {
            $0.sort = AccountSortKey(rawValue: sort.key) ?? .mrr
            $0.ascending = sort.direction == .asc
          }
        },
        onPageChange: { filter.page = Int($0) })
    )
  }

  /// Changes the search, a filter or the sort, and goes back to the first page.
  private func narrow(_ change: (inout AccountFilter) -> Void) {
    var next = filter
    change(&next)
    next.page = 1
    filter = next
  }

  /// Nothing the filters keep, with the way to clear them; a mark no account adds to; or, with
  /// nothing filtered, no account at all.
  private var emptyState: PMEmptyStateProps {
    if filter.isFiltered {
      return PMEmptyStateProps(
        title: Words.Accounts.None.title, icon: .search, description: Words.Accounts.None.body,
        action: AnyView(
          PMButton(
            label: Words.Accounts.clear, appearance: .softAccent, onClick: { filter = filter.cleared })))
    }
    if let drill, drill.accounts.isEmpty {
      return PMEmptyStateProps(title: AppWords.drillNoneTitle, icon: .team, description: AppWords.drillNoneBody)
    }
    return PMEmptyStateProps(title: AppWords.accountsNoneTitle, icon: .team, description: AppWords.accountsNoneBody)
  }

  private func row(_ account: Account, _ session: Session) -> AccountsRow {
    let format = session.format
    return AccountsRow(
      id: account.id, name: account.name,
      detail: Words.Accounts.row(
        AccountReading.plan(account.plan), AccountReading.label(Catalog.countries, account.country)),
      mrr: format.value(Double(account.mrr) / 100 * format.rate, .money),
      signedUp: format.day(Time.dayOfMinute(account.signupMinute, session.context.workspace.zoneOffset)))
  }

  private var columns: [PMDataTableColumn<AccountsRow>] {
    let detail = Words.Accounts.Detail.self
    return [
      PMDataTableColumn(
        key: AccountSortKey.name.rawValue, header: Words.Report.account, value: { $0.name },
        cell: { row in
          AnyView(
            PMStack(gap: .s1) {
              PMText(row.name)
              PMText(row.detail, size: .sm, tone: .secondary)
            })
        },
        sortable: true, width: .fill),
      PMDataTableColumn(
        key: AccountSortKey.mrr.rawValue, header: detail.mrr, value: { $0.mrr }, sortable: true,
        numeric: true),
      PMDataTableColumn(
        key: AccountSortKey.signedUp.rawValue, header: detail.signedUp, value: { $0.signedUp },
        sortable: true),
    ]
  }
}
