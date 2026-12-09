// Segments, the segment sheet, Annotations, the annotation sheet and Settings: the logic each
// screen reads, apart from the screen.

import XCTest

@testable import TidemarkKit

final class DefineTests: XCTestCase {
  // MARK: The segment sheet

  func testANewSegmentStartsWithOneRuleOnPlan() {
    let form = SegmentForm(nil)
    XCTAssertEqual("", form.name)
    XCTAssertEqual(.all, form.match)
    XCTAssertEqual([Rules.ruleFor(.plan)], form.rules.map(\.rule))
    XCTAssertFalse(form.canRemove)
  }

  func testASegmentNeedsANameNoOtherSegmentHas() {
    let others = [Segment(id: "s1", name: "Large teams", description: "", match: .all, rules: [])]
    var form = SegmentForm(nil)
    XCTAssertEqual(Words.Segment.nameError, form.errors(among: others, editing: nil).name)
    form.name = "   "
    XCTAssertEqual(Words.Segment.nameError, form.errors(among: others, editing: nil).name)
    form.name = " large TEAMS "
    XCTAssertEqual(Words.Segment.nameTaken, form.errors(among: others, editing: nil).name)
    // The segment being changed keeps its own name.
    XCTAssertNil(form.errors(among: others, editing: "s1").name)
    form.name = "Small teams"
    XCTAssertTrue(form.errors(among: others, editing: nil).isEmpty)
  }

  func testARuleWithoutAValueIsAnErrorAtItsPlace() {
    var form = SegmentForm(nil)
    form.name = "Big"
    form.add()
    let second = form.rules[1].key
    form.setField(second, .seats)
    let errors = form.errors(among: [], editing: nil)
    XCTAssertNil(errors.values[form.rules[0].key])
    XCTAssertEqual(Words.Segment.valueError(2), errors.values[second])
    XCTAssertEqual(["segment-rule-2"], errors.summary(form.rules).map(\.fieldId))
    XCTAssertEqual([Words.Segment.valueError(2)], errors.summary(form.rules).map(\.label))

    // Removing the first rule moves the empty one to the first place, and its error with it.
    form.remove(form.rules[0].key)
    let moved = form.errors(among: [], editing: nil)
    XCTAssertEqual(Words.Segment.valueError(1), moved.values[second])
    XCTAssertEqual(["segment-rule-1"], moved.summary(form.rules).map(\.fieldId))
  }

  func testTheNameErrorComesFirstInTheSummary() {
    var form = SegmentForm(nil)
    form.setField(form.rules[0].key, .mrr)
    let errors = form.errors(among: [], editing: nil)
    XCTAssertEqual(["segment-name", "segment-rule-1"], errors.summary(form.rules).map(\.fieldId))
  }

  func testRulesAddUpToSixAndNeverFallBelowOne() {
    var form = SegmentForm(nil)
    for _ in 0..<10 { form.add() }
    XCTAssertEqual(SegmentForm.most, form.rules.count)
    XCTAssertFalse(form.canAdd)
    XCTAssertEqual(Rules.ruleFor(.country), form.rules[1].rule)
    XCTAssertEqual(form.rules.count, Set(form.rules.map(\.key)).count)
    for draft in form.rules { form.remove(draft.key) }
    XCTAssertEqual(1, form.rules.count)
  }

  func testANewFieldStartsTheRuleAgain() {
    var form = SegmentForm(nil)
    let key = form.rules[0].key
    form.setOp(key, .isNot)
    form.setField(key, .device)
    XCTAssertEqual(Rules.ruleFor(.device), form.rules[0].rule)
  }

  func testANumberIsKeptAsTheRulesWriteIt() {
    var form = SegmentForm(nil)
    let key = form.rules[0].key
    form.setField(key, .seats)
    form.setNumber(key, 20)
    XCTAssertEqual("20", form.rules[0].rule.value)
    form.setNumber(key, 2.5)
    XCTAssertEqual("2.5", form.rules[0].rule.value)
    form.setNumber(key, nil)
    XCTAssertEqual("", form.rules[0].rule.value)
  }

  func testTheCountLeavesOutARuleStillWaitingForItsValue() {
    var form = SegmentForm(nil)
    form.add()
    form.setField(form.rules[1].key, .tenure)
    XCTAssertEqual([Rules.ruleFor(.plan)], form.counted)
    let all = Query.accountsMatching(testData, form.match, form.counted).count
    XCTAssertEqual(Query.accountsMatching(testData, .all, [Rules.ruleFor(.plan)]).count, all)
  }

  func testASavedSegmentIsTrimmedAndKeepsItsRules() {
    var form = SegmentForm(nil)
    form.name = "  Business teams "
    form.about = " For pricing "
    form.match = .any
    let segment = form.segment(id: "s9")
    XCTAssertEqual("s9", segment.id)
    XCTAssertEqual("Business teams", segment.name)
    XCTAssertEqual("For pricing", segment.description)
    XCTAssertEqual(.any, segment.match)
    XCTAssertEqual(form.rules.map(\.rule), segment.rules)
  }

  func testAChangedSegmentStartsFromItsOwnValues() {
    let rules = [Rule(field: .seats, op: .atLeast, value: "20"), Rule(field: .churned, op: .is, value: "no")]
    let segment = Segment(id: "s1", name: "Big", description: "Twenty seats", match: .any, rules: rules)
    let form = SegmentForm(segment)
    XCTAssertEqual(segment, form.segment(id: "s1"))
  }

  func testEachFieldTakesTheControlItsShapeAsksFor() {
    if case .number(let value) = RuleRows.control(Rule(field: .seats, op: .atLeast, value: "")) {
      XCTAssertNil(value)
    } else {
      XCTFail("Seats takes a number")
    }
    if case .number(let value) = RuleRows.control(Rule(field: .mrr, op: .atMost, value: "250")) {
      XCTAssertEqual(250, value)
    } else {
      XCTFail("Revenue takes a number")
    }
    guard case .search = RuleRows.control(Rules.ruleFor(.country)) else {
      return XCTFail("The countries are searched")
    }
    for field in [RuleField.plan, .channel, .device, .feature, .activated] {
      guard case .choose = RuleRows.control(Rules.ruleFor(field)) else {
        return XCTFail("\(field) is chosen from a short list")
      }
    }
  }

  func testAYesOrNoFieldDrawsNoComparison() {
    let flag = RuleRows.row(DraftRule(key: 0, rule: Rules.ruleFor(.churned)), n: 1, error: nil, canRemove: false)
    XCTAssertNil(flag.op)
    let list = RuleRows.row(DraftRule(key: 0, rule: Rules.ruleFor(.plan)), n: 1, error: nil, canRemove: false)
    XCTAssertEqual(RuleOp.is.rawValue, list.op)
  }

  // MARK: Segments

  func testASegmentIsUsedByTheReportsThatFilterOrGroupByIt() {
    func report(_ id: String, _ def: ReportDef) -> SavedReport {
      SavedReport(
        id: id, name: id, description: "", folderId: nil, tags: [], def: def, ownerId: "", createdAt: 0, updatedAt: 0)
    }
    var filtered = Reports.blank(.trend, 100)
    filtered.segmentId = "s1"
    guard case .profile(var profile) = Reports.blank(.profile, 100) else { return XCTFail("A blank profile") }
    profile.by = .segment
    profile.groups = ["s1", "s2"]
    let reports = [
      report("r1", filtered), report("r2", .profile(profile)), report("r3", Reports.blank(.funnel, 100)),
    ]
    XCTAssertEqual(2, SegmentList.usedBy(reports, "s1"))
    XCTAssertEqual(1, SegmentList.usedBy(reports, "s2"))
    XCTAssertEqual(0, SegmentList.usedBy(reports, "s3"))
  }

  func testASegmentRowSaysWhatItIsForAndWhoUsesIt() {
    let rules = [Rule(field: .seats, op: .atLeast, value: "20")]
    let bare = Segment(id: "s1", name: "Big", description: "", match: .all, rules: rules)
    XCTAssertEqual("1 rule.", SegmentList.detail(bare, usedBy: 0))
    var described = bare
    described.description = "Twenty seats or more."
    XCTAssertEqual("Twenty seats or more. Used by 2 reports.", SegmentList.detail(described, usedBy: 2))
  }

  func testATrendStartedFromASegmentIsNarrowedToIt() {
    let def = SegmentList.trend(segmentId: "s1", lastDay: 100)
    XCTAssertEqual(.trend, def.kind)
    XCTAssertEqual("s1", def.segmentId)
    XCTAssertEqual("new:trend", SegmentList.trendDraft)
  }

  func testASegmentsAccountsAreTheOnesItsRulesHold() {
    let segment = Segment(id: "s1", name: "Business", description: "", match: .all, rules: [Rules.ruleFor(.plan)])
    let context = testContext(segments: [segment])
    let members = SegmentList.members(context, "s1")
    XCTAssertEqual(Query.accountsMatching(testData, .all, [Rules.ruleFor(.plan)]).indexes, members)
    XCTAssertEqual([], SegmentList.members(context, "gone"))
  }

  // MARK: Annotations

  private let annotations = [
    Annotation(id: "n1", date: "2026-10-01", label: "Launch", kind: .launch),
    Annotation(id: "n2", date: "2026-11-05", label: "Outage", kind: .incident),
    Annotation(id: "n3", date: "2026-11-05", label: "Webinar", kind: .campaign),
    Annotation(id: "n4", date: "2026-08-12", label: "Pricing", kind: .launch),
  ]

  func testAnnotationsAreNewestFirstAndKeepTheirOrderOnOneDay() {
    XCTAssertEqual(["n2", "n3", "n1", "n4"], AnnotationList.kept(annotations, kind: nil).map(\.id))
  }

  func testAKindKeepsOnlyItsAnnotations() {
    XCTAssertEqual(["n1", "n4"], AnnotationList.kept(annotations, kind: .launch).map(\.id))
    XCTAssertEqual([], AnnotationList.kept(annotations, kind: .note).map(\.id))
  }

  func testTheTrendAroundAnAnnotationIsDailyOverSixtyDays() {
    let day = Time.dayOfIso("2026-10-01")!
    guard case .trend(let trend) = AnnotationList.around(annotations[0], firstDay: day - 365, lastDay: day + 100)
    else { return XCTFail("A trend") }
    XCTAssertEqual(.day, trend.grain)
    XCTAssertFalse(trend.compare)
    XCTAssertEqual(.dates(start: Time.isoOfDay(day - 30), end: Time.isoOfDay(day + 30)), trend.range)
    XCTAssertNil(trend.segmentId)
  }

  func testTheTrendAroundARecentAnnotationEndsOnTheLastDay() {
    let day = Time.dayOfIso("2026-10-01")!
    guard case .trend(let trend) = AnnotationList.around(annotations[0], firstDay: day - 10, lastDay: day + 5)
    else { return XCTFail("A trend") }
    XCTAssertEqual(.dates(start: Time.isoOfDay(day - 10), end: Time.isoOfDay(day + 5)), trend.range)
  }

  // MARK: The annotation sheet

  func testANewAnnotationIsANoteOnTheDayItIsGiven() {
    let form = AnnotationForm(nil, day: 200)
    XCTAssertEqual(200, form.day)
    XCTAssertEqual(.note, form.kind)
    XCTAssertEqual(Words.Annotate.labelError, form.labelError)
    XCTAssertNil(form.annotation(id: "n9"))
  }

  func testAnAnnotationNeedsADateAndWords() {
    var form = AnnotationForm(nil, day: 200)
    form.label = "   "
    XCTAssertEqual(Words.Annotate.labelError, form.labelError)
    form.label = " Price change "
    form.day = nil
    XCTAssertEqual(Words.Annotate.dateError, form.dateError)
    XCTAssertNil(form.annotation(id: "n9"))
    form.day = Time.dayOfIso("2026-11-05")
    form.kind = .campaign
    XCTAssertEqual(
      Annotation(id: "n9", date: "2026-11-05", label: "Price change", kind: .campaign), form.annotation(id: "n9"))
  }

  func testAChangedAnnotationStartsFromItsOwnValues() {
    let form = AnnotationForm(annotations[1], day: 0)
    XCTAssertEqual(Time.dayOfIso("2026-11-05"), form.day)
    XCTAssertEqual(annotations[1], form.annotation(id: "n2"))
  }

  // MARK: Settings

  @MainActor func testThemeListsEveryPairingTheTokenPackageCarries() {
    let pairings = SettingsOptions.pairings
    XCTAssertEqual(12, pairings.count)
    XCTAssertEqual(pairings.count, Set(pairings.map(\.value)).count)
    XCTAssertTrue(pairings.contains { $0.value == WorkspaceSettings.defaultPairing })
    XCTAssertTrue(pairings.allSatisfy { $0.value.split(separator: "/").count == 2 })
    XCTAssertEqual("Flint, cobalt", AppWords.pairingName(system: "flint", palette: "cobalt"))
  }

  func testTheWeekStartsAreKeptAsTheDayDateCounts() {
    XCTAssertEqual(["1", "0", "6"], SettingsOptions.weekStarts.map(\.value))
    XCTAssertEqual(
      ["USD · US dollar", "EUR · Euro", "GBP · Pound sterling", "JPY · Japanese yen"],
      SettingsOptions.currencies.map(\.label))
  }

  func testEverySettingListsEachOfItsChoices() {
    XCTAssertEqual(ModeChoice.allCases.map(\.rawValue), SettingsOptions.modes.map(\.value))
    XCTAssertEqual(Density.allCases.map(\.rawValue), SettingsOptions.densities.map(\.value))
    XCTAssertEqual(NumberLocale.allCases.map(\.rawValue), SettingsOptions.locales.map(\.value))
    XCTAssertEqual(Formats.zones.map(\.key), SettingsOptions.zones.map(\.value))
    XCTAssertEqual(LoadSpeed.allCases.map(\.rawValue), SettingsOptions.loads.map(\.value))
  }

  func testTheNumberFormatSampleFollowsTheCurrencyAndLocale() {
    let dollars = SettingsOptions.sample(Format(Preferences()))
    let euros = SettingsOptions.sample(Format(Preferences(currency: .eur, locale: .deDE)))
    XCTAssertNotEqual(dollars, euros)
    XCTAssertTrue(dollars.contains("$"))
    XCTAssertTrue(euros.contains("€"))
  }
}
