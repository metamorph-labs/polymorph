// The report page's own logic: each control's change to a definition, the draft a change leaves,
// a filter written and named, a broken report mended, the table sorted and paged, the file it is
// shared as, a name a report may be saved with, and a headline's number and change
// (`apps/analytics/src/screens/ReportPage.tsx`, `screens/report/Controls.tsx`, `Filters.tsx`).

import PolymorphUI
import XCTest

@testable import TidemarkKit

final class ReportTests: XCTestCase {
  private let state = Seed.seedState(testNow)
  private let lastDay = testData.lastDay
  private let format = Format(Preferences())

  private func trend() -> TrendDef {
    guard case .trend(let trend) = Reports.blank(.trend, lastDay) else { fatalError("a blank trend") }
    return trend
  }

  private func funnel() -> FunnelDef {
    guard case .funnel(let funnel) = Reports.blank(.funnel, lastDay) else { fatalError("a blank funnel") }
    return funnel
  }

  // MARK: Measures and splits

  func testAnotherMeasureKeepsASplitItCanTake() {
    var def = trend()
    def.dim = .plan
    XCTAssertEqual(.plan, def.measuring(.activations).dim)
    XCTAssertEqual(MeasureKey.activations.rawValue, def.measuring(.activations).measure)
  }

  func testAnotherMeasureDropsASplitItCannotTake() {
    var def = trend()
    def.measure = MeasureKey.featureUses.rawValue
    def.dim = .feature
    XCTAssertNil(def.measuring(.signups).dim)
  }

  func testABreakdownOfAMeasureWithoutItsSplitFallsBackToPlan() {
    let def = BreakdownDef(
      range: .of(.d30), filters: [], segmentId: nil, measure: MeasureKey.featureUses.rawValue, dim: .feature,
      then: .device, display: .treemap)
    let next = def.measuring(.mrr)
    XCTAssertEqual(.plan, next.dim)
    XCTAssertEqual(.device, next.then)
    XCTAssertEqual(MeasureKey.mrr.rawValue, next.measure)
  }

  func testASecondLevelTheSameAsTheFirstIsDropped() {
    let def = BreakdownDef(
      range: .of(.d30), filters: [], segmentId: nil, measure: MeasureKey.signups.rawValue, dim: .plan,
      then: .channel, display: .treemap)
    XCTAssertNil(def.splitting(by: .channel).then)
    XCTAssertEqual(.channel, def.splitting(by: .country).then)
  }

  // MARK: Funnel steps

  func testAStepMovesUpAndDownAndStaysInsideTheList() {
    let def = funnel()
    let types = def.steps.map(\.type)
    XCTAssertEqual([types[1], types[0]] + types.dropFirst(2), def.movingStep(1, by: -1).steps.map(\.type))
    XCTAssertEqual(def, def.movingStep(0, by: -1))
    XCTAssertEqual(def, def.movingStep(def.steps.count - 1, by: 1))
  }

  func testAFunnelKeepsTwoStepsAndTakesNoMoreThanFive() {
    var def = funnel()
    def.steps = [FunnelStep(type: .signup), FunnelStep(type: .activate)]
    XCTAssertEqual(def, def.removingStep(0))
    var full = def
    while full.steps.count < FunnelDef.mostSteps { full = full.addingStep() }
    XCTAssertEqual(FunnelDef.mostSteps, full.steps.count)
    XCTAssertEqual(full, full.addingStep())
    XCTAssertEqual(FunnelStep(type: .feature), full.steps.last)
    XCTAssertEqual(FunnelDef.mostSteps - 1, full.removingStep(2).steps.count)
  }

  func testAStepOfAnotherTypeForgetsItsFeature() {
    var def = funnel()
    def.steps = [FunnelStep(type: .signup), FunnelStep(type: .feature, feature: "docs")]
    XCTAssertEqual(FunnelStep(type: .upgrade), def.typingStep(1, .upgrade).steps[1])
    XCTAssertEqual(def, def.typingStep(1, .feature))
    XCTAssertEqual("boards", def.featuringStep(1, "boards").steps[1].feature)
    XCTAssertNil(def.featuringStep(1, nil).steps[1].feature)
  }

  // MARK: Profiles

  func testComparingAnotherGroupStartsFromItsFirstThree() {
    let def = ProfileDef(
      range: .of(.d90), filters: [], segmentId: nil, by: .segment, groups: ["s-1"], axes: [.activated, .paying, .retained])
    let byPlan = def.comparing(.of(.plan), segments: state.segments)
    XCTAssertEqual(["free", "starter", "team"], byPlan.groups)
    let bySegment = byPlan.comparing(.segment, segments: state.segments)
    XCTAssertEqual(Array(state.segments.prefix(3).map(\.id)), bySegment.groups)
    XCTAssertEqual(def, def.comparing(.segment, segments: state.segments))
  }

  func testTheMeasuresKeepTheListsOrder() {
    let def = ProfileDef(range: .of(.d90), filters: [], segmentId: nil, by: .of(.plan), groups: [], axes: [])
    XCTAssertEqual([.activated, .retained, .handheld], def.measuring(["handheld", "activated", "retained"]).axes)
    XCTAssertEqual("plan", def.byKey)
    XCTAssertEqual(.segment, ProfileDef.by("segment"))
    XCTAssertEqual(.of(.device), ProfileDef.by("device"))
    XCTAssertNil(ProfileDef.by("nothing"))
  }

  // MARK: A broken report

  func testTheBrokenSeedReportIsMendedBySignUps() throws {
    let broken = try XCTUnwrap(state.report("r-broken"))
    XCTAssertNotNil(Reports.fault(broken.def))
    XCTAssertTrue(broken.def.fixable)
    XCTAssertNil(Reports.fault(broken.def.fixed))
    guard case .trend(let fixed) = broken.def.fixed else { return XCTFail("a trend") }
    XCTAssertEqual(MeasureKey.signups.rawValue, fixed.measure)
  }

  func testAReportThatRunsHasNothingToMend() {
    let def = ReportDef.trend(trend())
    XCTAssertFalse(def.fixable)
    XCTAssertEqual(def, def.fixed)
    XCTAssertFalse(Reports.blank(.funnel, lastDay).fixable)
  }

  // MARK: Drafts

  func testAChangeBackToTheSavedDefinitionLeavesNoDraft() throws {
    let saved = try XCTUnwrap(state.report("r-signups"))
    XCTAssertNil(reportDraft(saved.def, saved: saved))
    var changed = saved.def
    changed.range = .of(.d7)
    XCTAssertEqual(changed, reportDraft(changed, saved: saved))
    XCTAssertEqual(changed, reportDraft(changed, saved: nil))
  }

  // MARK: Filters

  func testAFilterOnADimensionReplacesTheOneThere() {
    let def = ReportDef.trend(trend())
    let one = def.filtering(Filter(dim: .plan, values: ["team"]))
    let two = one.filtering(Filter(dim: .plan, values: ["team", "business"]))
    XCTAssertEqual([Filter(dim: .plan, values: ["team", "business"])], two.filters)
    let three = two.filtering(Filter(dim: .device, values: ["mobile"]))
    XCTAssertEqual([.plan, .device], three.filters.map(\.dim))
    XCTAssertEqual([.device], three.unfiltering(.plan).filters.map(\.dim))
    XCTAssertEqual([.country, .channel, .feature], three.freeDims)
  }

  func testRemovingEveryFilterClearsTheSegmentToo() {
    var def = ReportDef.trend(trend()).filtering(Filter(dim: .plan, values: ["team"]))
    def.segmentId = "s-1"
    XCTAssertTrue(def.narrowed)
    XCTAssertFalse(def.unfiltered.narrowed)
    XCTAssertTrue(def.unfiltered.filters.isEmpty)
    XCTAssertNil(def.unfiltered.segmentId)
  }

  func testAFilterIsNamedByItsFirstTwoValues() {
    XCTAssertEqual("Plan: Team", reportFilterSummary(Filter(dim: .plan, values: ["team"])))
    XCTAssertEqual(
      "Plan: Team, Business +1", reportFilterSummary(Filter(dim: .plan, values: ["team", "business", "free"])))
  }

  func testAFilterBeingWrittenStartsFromTheOneThere() {
    let def = ReportDef.trend(trend()).filtering(Filter(dim: .country, values: ["de"]))
    let editing = ReportFilterEdit(def, editing: .country)
    XCTAssertEqual(.country, editing.editing)
    XCTAssertEqual(["de"], editing.values)
    let new = ReportFilterEdit(def, editing: nil)
    XCTAssertNil(new.editing)
    XCTAssertEqual(.plan, new.dim)
    XCTAssertNil(new.filter)
    var ticked = new.on(.device)
    XCTAssertEqual(.device, ticked.dim)
    ticked.values = ["mobile"]
    XCTAssertEqual(Filter(dim: .device, values: ["mobile"]), ticked.filter)
  }

  func testAFeatureFilterWarnsATrendOfSignUps() {
    let def = ReportDef.trend(trend()).filtering(Filter(dim: .feature, values: ["docs"]))
    XCTAssertTrue(def.featureFilterLosesEvents)
    guard case .trend(var uses) = def else { return XCTFail("a trend") }
    uses.measure = MeasureKey.featureUses.rawValue
    XCTAssertFalse(ReportDef.trend(uses).featureFilterLosesEvents)
  }

  // MARK: Dates

  func testCustomDatesStartFromTheDaysThePresetCovers() {
    let days = Time.resolveRange(.of(.d30), lastDay)
    XCTAssertEqual(
      .dates(start: Time.isoOfDay(days.start), end: Time.isoOfDay(days.end)),
      ReportRange.choose(ReportRange.custom, from: .of(.d30), lastDay: lastDay))
    XCTAssertEqual(.of(.d90), ReportRange.choose("90d", from: .of(.d30), lastDay: lastDay))
    XCTAssertNil(ReportRange.choose("someday", from: .of(.d30), lastDay: lastDay))
    XCTAssertEqual("custom", ReportRange.key(.dates(start: "2026-01-01", end: "2026-02-01")))
    XCTAssertEqual("12m", ReportRange.key(.of(.m12)))
  }

  func testTwoDaysInEitherOrderMakeOneRange() {
    XCTAssertEqual(ReportRange.dates(20_000, 20_010), ReportRange.dates(20_010, 20_000))
    XCTAssertEqual(
      .dates(start: Time.isoOfDay(20_000), end: Time.isoOfDay(20_010)), ReportRange.dates(20_010, 20_000))
  }

  // MARK: The table

  private let rows = [
    ResultRow(id: "a", cells: ["name": .text("Starter"), "value": .number(3)]),
    ResultRow(id: "b", cells: ["name": .text("Business"), "value": .empty]),
    ResultRow(id: "c", cells: ["name": .text("Team"), "value": .number(12)]),
    ResultRow(id: "d", cells: ["name": .text("Free"), "value": .number(3)]),
  ]

  func testARowWithNoValueStaysLastEitherWay() {
    let up = ReportTable.sorted(rows, by: PMDataTableSort(key: "value", direction: .asc))
    XCTAssertEqual(["a", "d", "c", "b"], up.map(\.id))
    let down = ReportTable.sorted(rows, by: PMDataTableSort(key: "value", direction: .desc))
    XCTAssertEqual(["c", "a", "d", "b"], down.map(\.id))
  }

  func testWordsSortAsWordsAndPeriodsByWhenTheyAre() {
    let byName = ReportTable.sorted(rows, by: PMDataTableSort(key: "name", direction: .asc))
    XCTAssertEqual(["Business", "Free", "Starter", "Team"], byName.map { $0["name"].text ?? "" })
    let periods = [
      ResultRow(id: "1", cells: ["date": .text("Week of 30 Nov")]),
      ResultRow(id: "2", cells: ["date": .text("Week of 7 Dec")]),
    ]
    XCTAssertEqual(["2", "1"], ReportTable.sorted(periods, by: PMDataTableSort(key: "date", direction: .desc)).map(\.id))
    XCTAssertEqual(["1", "2"], ReportTable.sorted(periods, by: PMDataTableSort(key: "date", direction: .asc)).map(\.id))
    XCTAssertEqual(rows.map(\.id), ReportTable.sorted(rows, by: nil).map(\.id))
  }

  func testATableIsCutIntoPagesOfTwelve() {
    let many = (1...30).map { ResultRow(id: "\($0)", cells: [:]) }
    XCTAssertEqual(3, ReportTable.pageCount(many.count))
    XCTAssertEqual(1, ReportTable.pageCount(0))
    let last = ReportTable.page(many, 3)
    XCTAssertEqual(["25", "26", "27", "28", "29", "30"], last.rows.map(\.id))
    XCTAssertEqual(3, ReportTable.page(many, 9).page)
    XCTAssertEqual(1, ReportTable.page(many, 0).page)
    XCTAssertTrue(ReportTable.page([], 1).rows.isEmpty)
  }

  func testACellIsWrittenInItsUnit() {
    let count = ResultColumn(key: "value", header: "Sign-ups", unit: .count)
    let name = ResultColumn(key: "name", header: "Plan", unit: .text)
    XCTAssertEqual("12", ReportTable.text(rows[2], count, format))
    XCTAssertEqual("Team", ReportTable.text(rows[2], name, format))
    XCTAssertEqual(format.value(nil, .count), ReportTable.text(rows[1], count, format))
    let table = ResultTable(columns: [name, count], rows: rows)
    XCTAssertEqual("Starter", ReportTable.name(rows[0], table))
    XCTAssertFalse(ReportTable.opens(table))
  }

  func testARowOpensTheAccountsBehindItButAProfileRowOpensNothing() throws {
    let context = testContext(segments: state.segments)
    let channels = try XCTUnwrap(state.report("r-channels"))
    XCTAssertTrue(ReportTable.opens(Reports.run(channels.def, context).table))
    let scatter = try XCTUnwrap(state.report("r-scatter"))
    let points = Reports.run(scatter.def, context).table
    XCTAssertTrue(ReportTable.opens(points))
    XCTAssertTrue(points.rows.allSatisfy { $0.accountId != nil })
    let profile = try XCTUnwrap(state.report("r-profile"))
    XCTAssertFalse(ReportTable.opens(Reports.run(profile.def, context).table))
  }

  // MARK: Sharing and saving

  func testTheFileIsNamedAfterTheReport() {
    XCTAssertEqual("sign-ups-by-channel.csv", reportFileName("Sign-ups by channel"))
    XCTAssertEqual("mrr-q3-2026.csv", reportFileName("  MRR — Q3, 2026! "))
    XCTAssertEqual("report.csv", reportFileName("—"))
  }

  func testANameMustBeGivenAndBeNoOtherReports() throws {
    let taken = try XCTUnwrap(state.reports.first)
    XCTAssertEqual(Words.Details.nameError, reportNameError("   ", among: state.reports))
    XCTAssertEqual(Words.Details.nameTaken, reportNameError(taken.name.uppercased(), among: state.reports))
    XCTAssertNil(reportNameError(taken.name, among: state.reports, excluding: taken.id))
    XCTAssertNil(reportNameError("A question nobody asked", among: state.reports))
  }

  func testACopyStartsFromTheReportUnderANameNobodyHas() throws {
    let saved = try XCTUnwrap(state.report("r-funnel"))
    let form = ReportSaveForm(.copy, from: saved, among: state.reports)
    XCTAssertEqual(Words.Library.copyOf(saved.name), form.name)
    XCTAssertEqual(saved.tags, form.tags)
    XCTAssertEqual(saved.folderId, form.folderId)
    var copied = saved
    copied.id = "r-copy"
    copied.name = Words.Library.copyOf(saved.name)
    XCTAssertEqual(
      Words.Library.copyOf(Words.Library.copyOf(saved.name)),
      ReportSaveForm(.copy, from: saved, among: state.reports + [copied]).name)
    let blank = ReportSaveForm(.save, from: nil)
    XCTAssertEqual("", blank.name)
    XCTAssertTrue(blank.tags.isEmpty)
  }

  func testTheDetailsAreSavedTrimmed() {
    var form = ReportSaveForm(.save, from: nil)
    form.name = "  Sign-ups this spring "
    form.description = " Who came in March "
    XCTAssertEqual(
      ReportDetails(name: "Sign-ups this spring", description: "Who came in March", folderId: nil, tags: []),
      form.details)
  }

  func testTheFoldersBecomeATree() throws {
    let items = reportFolderItems(folderTree(state.folders))
    let growth = try XCTUnwrap(items.first { $0.id == "f-growth" })
    XCTAssertTrue((growth.children ?? []).contains { $0.id == "f-acquisition" })
    XCTAssertFalse(items.contains { $0.id == "f-acquisition" })
  }

  // MARK: Headlines and annotations

  func testAHeadlineIsWrittenShortWithItsChangeToned() throws {
    let rise = Headline(label: "Churned", value: 1200, unit: .count, change: 0.1, lowerIsBetter: true)
    XCTAssertEqual(format.short(1200, .count), reportHeadlineText(rise, format))
    let delta = try XCTUnwrap(reportHeadlineDelta(rise, format))
    XCTAssertEqual(.up, delta.direction)
    XCTAssertEqual(false, delta.positive)
    let fall = Headline(label: "Sign-ups", value: 10, unit: .count, change: -0.2)
    XCTAssertEqual(.down, reportHeadlineDelta(fall, format)?.direction)
    XCTAssertEqual(false, reportHeadlineDelta(fall, format)?.positive)
    XCTAssertNil(reportHeadlineDelta(Headline(label: "Top", value: nil, unit: .text, text: "Team"), format))
    XCTAssertEqual("Team", reportHeadlineText(Headline(label: "Top", value: nil, unit: .text, text: "Team"), format))
  }

  func testOnlyTheAnnotationsInTheRangeAreListedLatestFirst() {
    let notes = [
      Annotation(id: "a", date: Time.isoOfDay(100), label: "Before", kind: .note),
      Annotation(id: "b", date: Time.isoOfDay(110), label: "Launch", kind: .launch),
      Annotation(id: "c", date: Time.isoOfDay(120), label: "Outage", kind: .incident),
    ]
    XCTAssertEqual(["c", "b"], reportAnnotations(notes, in: DayRange(105, 120)).map(\.id))
  }

  // MARK: The result

  func testAnEmptiedResultKeepsItsShapeAndDropsItsRows() throws {
    let signups = try XCTUnwrap(state.report("r-signups"))
    let result = Reports.run(signups.def, testContext(segments: state.segments))
    XCTAssertFalse(result.empty)
    guard case .trend(let trend) = result.view else { return XCTFail("a trend") }
    XCTAssertEqual(trend.type != .bar, result.brushes)
    XCTAssertTrue(result.drills)
    let emptied = result.emptied
    XCTAssertTrue(emptied.empty)
    XCTAssertTrue(emptied.table.rows.isEmpty)
    XCTAssertEqual(result.table.columns, emptied.table.columns)
    XCTAssertFalse(emptied.drills)
    XCTAssertFalse(emptied.brushes)
  }
}
