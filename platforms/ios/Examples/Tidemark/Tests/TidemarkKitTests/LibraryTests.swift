// The library, the accounts list and Search: which reports and accounts each keeps, in which
// order and on which page, the details sheet's checks, and where each hit of Search goes
// (`apps/analytics/src/screens/ReportsPage.tsx`, `AccountsPage.tsx`, the command palette).

import XCTest

@testable import TidemarkKit

final class LibraryTests: XCTestCase {
  private let state = Seed.seedState(testNow)

  // MARK: The library

  func testNothingFilteredKeepsEveryReport() {
    let filter = LibraryFilter()
    XCTAssertFalse(filter.isFiltered)
    XCTAssertEqual(state.reports.count, ReportLibrary.matching(state, filter).count)
  }

  func testTheSearchReadsNamesDescriptionsAndTags() {
    let byName = ReportLibrary.matching(state, LibraryFilter(query: "  FUNNEL "))
    XCTAssertTrue(byName.contains { $0.id == "r-funnel" })
    XCTAssertTrue(byName.allSatisfy { report in
      ([report.name, report.description] + report.tags).contains { $0.lowercased().contains("funnel") }
    })
    let byTag = ReportLibrary.matching(state, LibraryFilter(query: "stand-up"))
    XCTAssertEqual(["r-signups"], byTag.map(\.id))
  }

  func testAFolderKeepsTheFoldersInsideIt() {
    let growth = ReportLibrary.matching(state, LibraryFilter(folderId: "f-growth"))
    let ids = Set(growth.map(\.id))
    XCTAssertTrue(ids.isSuperset(of: ["r-signups", "r-funnel", "r-retention"]))
    XCTAssertFalse(ids.contains("r-mrr"))
    XCTAssertFalse(ids.contains("r-api"), "A report in no folder is in no folder's list")
  }

  func testKindTagsAndPinsNarrowTogether() {
    let trends = ReportLibrary.matching(state, LibraryFilter(kind: .trend))
    XCTAssertTrue(trends.allSatisfy { $0.def.kind == .trend })
    let both = ReportLibrary.matching(state, LibraryFilter(tags: ["weekly", "conversion"]))
    XCTAssertEqual(Set(["r-funnel", "r-activation"]), Set(both.map(\.id)))
    let pinned = ReportLibrary.matching(state, LibraryFilter(pinnedOnly: true))
    XCTAssertEqual(Set(state.pins.map(\.reportId)), Set(pinned.map(\.id)))
  }

  func testTheLatestChangeRunsNewestFirstAndTheOthersAToZ() {
    let names = ReportLibrary.sorted(state.reports, by: .name, folders: state.folders).map(\.name)
    XCTAssertEqual(names.map { $0.lowercased() }, names.map { $0.lowercased() }.sorted())
    let newest = ReportLibrary.sorted(state.reports, by: .updated, folders: state.folders)
    XCTAssertEqual(newest.map(\.updatedAt), newest.map(\.updatedAt).sorted(by: >))
    let kinds = ReportLibrary.sorted(state.reports, by: .kind, folders: state.folders).map { Words.kindLabel($0.def.kind) }
    XCTAssertEqual(kinds, kinds.sorted())
    XCTAssertEqual([.updated, .name, .kind, .folder], LibrarySortKey.allCases)
    XCTAssertEqual(AppWords.librarySortChanged, LibrarySortKey.updated.label)
  }

  func testReportsThatTieKeepTheirOrder() {
    let byFolder = ReportLibrary.sorted(state.reports, by: .folder, folders: state.folders)
    let sameFolder = byFolder.filter { $0.folderId == "f-revenue" }.map(\.id)
    XCTAssertEqual(state.reports.filter { $0.folderId == "f-revenue" }.map(\.id), sameFolder)
  }

  func testARowSaysWhetherItIsPinnedOrUnsavedThenWhatItAnswers() throws {
    var report = try XCTUnwrap(state.report("r-funnel"))
    let about = report.description
    XCTAssertEqual(about, ReportLibrary.detail(report, pinned: false, unsaved: false, folders: state.folders))
    XCTAssertEqual(
      "Pinned · Unsaved changes · \(about)",
      ReportLibrary.detail(report, pinned: true, unsaved: true, folders: state.folders))
    report.description = ""
    XCTAssertEqual(
      "Funnel · Growth / Activation", ReportLibrary.detail(report, pinned: false, unsaved: false, folders: state.folders))
    report.folderId = nil
    XCTAssertEqual(
      "Pinned · Funnel · No folder", ReportLibrary.detail(report, pinned: true, unsaved: false, folders: state.folders))
  }

  func testPagesHoldTenAndAPageAskedForStaysInside() {
    XCTAssertEqual(1, ReportLibrary.pageCount(0))
    XCTAssertEqual(1, ReportLibrary.pageCount(10))
    XCTAssertEqual(3, ReportLibrary.pageCount(28))
    XCTAssertEqual(3, ReportLibrary.page(9, of: 28))
    XCTAssertEqual(1, ReportLibrary.page(0, of: 28))
    XCTAssertEqual(8, ReportLibrary.slice(Array(0..<28), page: 3).count)
    XCTAssertEqual([], ReportLibrary.slice(Array(0..<28), page: 4))
  }

  func testACopyTakesANameNoReportHas() {
    var reports = state.reports
    XCTAssertEqual("MRR by plan (copy)", ReportLibrary.copyName("MRR by plan", among: reports))
    reports[0].name = "MRR by plan (copy)"
    XCTAssertEqual("MRR by plan (copy) (copy)", ReportLibrary.copyName("MRR by plan", among: reports))
  }

  func testEveryTagIsOfferedOnceInOrder() {
    let tags = ReportLibrary.tags(state.reports)
    XCTAssertEqual(tags, Array(Set(tags)).sorted())
    XCTAssertTrue(tags.contains("board"))
  }

  func testFoldersBecomeATreeWithLeavesThatHaveNoChildren() {
    let items = ReportLibrary.treeItems(folderTree(state.folders))
    let growth = items.first { $0.id == "f-growth" }
    XCTAssertEqual(3, growth?.children?.count)
    XCTAssertNil(items.first { $0.id == "f-board" }?.children)
  }

  func testTheLibrarysPlaceSurvivesAsText() {
    let place = LibraryFilter(
      query: "mrr", kind: .trend, folderId: "f-revenue", tags: ["board"], pinnedOnly: true, sort: .name, page: 2)
    XCTAssertEqual(place, LibraryFilter(rawValue: place.rawValue))
    XCTAssertNil(LibraryFilter(rawValue: "not json"))
    let cleared = place.cleared
    XCTAssertFalse(cleared.isFiltered)
    XCTAssertEqual(.name, cleared.sort)
    XCTAssertEqual(1, cleared.page)
  }

  // MARK: The details sheet

  func testANameMustBeWrittenAndNotTaken() throws {
    let report = try XCTUnwrap(state.report("r-funnel"))
    var form = ReportDetailsForm(report)
    XCTAssertNil(form.nameError(state.reports, reportId: report.id), "Its own name is not taken")
    form.name = "   "
    XCTAssertEqual(Words.Details.nameError, form.nameError(state.reports, reportId: report.id))
    form.name = " mrr BY plan "
    XCTAssertEqual(Words.Details.nameTaken, form.nameError(state.reports, reportId: report.id))
  }

  func testDetailsAreSavedWithoutTheSpacesAround() throws {
    let report = try XCTUnwrap(state.report("r-funnel"))
    var form = ReportDetailsForm(report)
    XCTAssertTrue(form.leaves(report))
    form.name = "  Trial to paid  "
    form.about = " Who pays. "
    XCTAssertEqual("Trial to paid", form.details.name)
    XCTAssertEqual("Who pays.", form.details.description)
    XCTAssertFalse(form.leaves(report))
    form.newFolder = "  Q3 "
    XCTAssertEqual("Q3", form.folderLabel)
  }

  // MARK: Accounts

  func testADrillKeepsOnlyTheAccountsBehindTheMark() {
    let drill = Drill(label: "Team, week of Aug 4", accounts: [3, 1, 4])
    let kept = AccountList.matching(testData.accounts, drill: drill, segment: nil, filter: AccountFilter())
    XCTAssertEqual([1, 3, 4], kept.map(\.index))
    let every = AccountList.matching(testData.accounts, drill: nil, segment: nil, filter: AccountFilter())
    XCTAssertEqual(testData.accounts.count, every.count)
  }

  func testAPlanAndASegmentNarrowTheAccounts() throws {
    let team = try XCTUnwrap(Catalog.plans.firstIndex { $0.key == "team" })
    let onTeam = AccountList.matching(testData.accounts, drill: nil, segment: nil, filter: AccountFilter(plan: "team"))
    XCTAssertFalse(onTeam.isEmpty)
    XCTAssertTrue(onTeam.allSatisfy { $0.plan == team })
    var none = AccountSet(capacity: testData.accounts.count)
    none.insert(onTeam[0].index)
    let inSegment = AccountList.matching(testData.accounts, drill: nil, segment: none, filter: AccountFilter())
    XCTAssertEqual([onTeam[0].id], inSegment.map(\.id))
  }

  func testTheSearchFindsAnAccountByNameOrId() throws {
    let account = try XCTUnwrap(testData.accounts.dropFirst(40).first)
    let byId = AccountList.matching(
      testData.accounts, drill: nil, segment: nil, filter: AccountFilter(query: account.id.uppercased()))
    XCTAssertTrue(byId.contains(account))
    let word = String(account.name.prefix(4))
    let byName = AccountList.matching(testData.accounts, drill: nil, segment: nil, filter: AccountFilter(query: word))
    XCTAssertTrue(byName.contains(account))
    XCTAssertTrue(byName.allSatisfy { $0.name.lowercased().contains(word.lowercased()) })
  }

  func testAccountsSortWithNamesBreakingTies() {
    let accounts = Array(testData.accounts.prefix(200))
    let largest = AccountList.sorted(accounts, by: .mrr, ascending: false)
    XCTAssertEqual(largest.map(\.mrr), largest.map(\.mrr).sorted(by: >))
    let free = largest.filter { $0.mrr == 0 }.map(\.name)
    XCTAssertEqual(free, free.sorted { $0.compare($1, locale: Locale(identifier: "en-US")) == .orderedAscending })
    let newest = AccountList.sorted(accounts, by: .signedUp, ascending: false)
    XCTAssertEqual(newest.map(\.signupMinute), newest.map(\.signupMinute).sorted(by: >))
    let byName = AccountList.sorted(accounts, by: .name, ascending: true)
    XCTAssertEqual(200, byName.count)
  }

  func testTheAccountsPlaceSurvivesAsText() {
    let place = AccountFilter(query: "a-10", segmentId: "s-large", plan: "team", sort: .name, ascending: true, page: 3)
    XCTAssertEqual(place, AccountFilter(rawValue: place.rawValue))
    XCTAssertTrue(place.isFiltered)
    XCTAssertFalse(place.cleared.isFiltered)
  }

  func testUseRisesFallsOrHoldsSteady() {
    let quiet = [Int](repeating: 0, count: 10)
    XCTAssertEqual(.idle, AccountReading.trend(quiet + [Int](repeating: 0, count: 16)))
    XCTAssertEqual(.rising, AccountReading.trend(quiet + [Int](repeating: 1, count: 8) + [Int](repeating: 4, count: 8)))
    XCTAssertEqual(.falling, AccountReading.trend(quiet + [Int](repeating: 4, count: 8) + [Int](repeating: 1, count: 8)))
    XCTAssertEqual(.steady, AccountReading.trend(quiet + [Int](repeating: 5, count: 8) + [Int](repeating: 5, count: 7) + [6]))
  }

  func testAnAccountsFeaturesAreInTheOrderItFirstUsedThem() throws {
    let account = try XCTUnwrap(testData.accounts.first { AccountHistory.usesOf(testData, $0) > 20 })
    let moments = AccountHistory.momentsOf(testData, account, 0)
    let features = AccountReading.featuresUsed(moments)
    let firstUses = moments.filter { $0.kind == .firstUse }
    XCTAssertEqual(firstUses.count, features.count)
    XCTAssertEqual(Catalog.features[firstUses.last!.feature].label, features.first)
  }

  // MARK: Search

  func testBeforeAQuerySearchOffersThePagesAndWhatCanBeStarted() {
    let groups = SearchIndex.groups("  ", state: state, accounts: testData.accounts)
    XCTAssertEqual(["pages", "create"], groups.map(\.key))
    XCTAssertEqual(Area.allCases.count + 1, groups[0].hits.count)
    XCTAssertEqual(ReportKind.allCases.count + 2, groups[1].hits.count)
  }

  func testNamesThatStartWithTheWordsComeFirst() {
    XCTAssertEqual(0, SearchIndex.rank("Sign-ups by channel", "sign"))
    XCTAssertEqual(1, SearchIndex.rank("MRR by plan", "plan"))
    XCTAssertEqual(2, SearchIndex.rank("Upgrades", "grade"))
    XCTAssertNil(SearchIndex.rank("Upgrades", "churn"))
    let reports = SearchIndex.reportHits("sign", state)
    XCTAssertEqual(0, SearchIndex.rank(reports[0].name, "sign"))
  }

  func testAQueryFindsReportsByTagAndLeavesOutKindsWithNoMatch() {
    let groups = SearchIndex.groups("stand-up", state: state, accounts: testData.accounts)
    XCTAssertEqual(["reports"], groups.map(\.key))
    XCTAssertEqual([SearchPlace.report("r-signups").id], groups[0].hits.map(\.id))
    XCTAssertEqual([], SearchIndex.groups("zzzqqq", state: state, accounts: testData.accounts))
  }

  func testAQueryFindsSegmentsAndAnAccountById() throws {
    let segments = SearchIndex.groups("large", state: state, accounts: testData.accounts)
    XCTAssertTrue(segments.contains { $0.key == "segments" && $0.hits.contains { $0.id == "segment:s-large" } })
    let account = try XCTUnwrap(testData.accounts.dropFirst(7).first)
    let byId = SearchIndex.groups(account.id, state: state, accounts: testData.accounts)
    let accounts = try XCTUnwrap(byId.first { $0.key == "accounts" })
    XCTAssertEqual(SearchPlace.account(account.id).id, accounts.hits.first?.id)
    XCTAssertLessThanOrEqual(accounts.hits.count, SearchIndex.accounts)
  }

  func testEveryPlaceSurvivesAsAnId() {
    let places: [SearchPlace] =
      Area.allCases.map(SearchPlace.area) + ReportKind.allCases.map(SearchPlace.newReport) + [
        .settings, .newSegment, .newAnnotation, .report("r-funnel"), .segment("s-large"), .account("a-1042"),
      ]
    for place in places {
      XCTAssertEqual(place, SearchPlace(id: place.id), place.id)
    }
    XCTAssertNil(SearchPlace(id: "page:nowhere"))
    XCTAssertNil(SearchPlace(id: "nothing"))
    XCTAssertEqual(.report("r:odd"), SearchPlace(id: "report:r:odd"))
  }
}
