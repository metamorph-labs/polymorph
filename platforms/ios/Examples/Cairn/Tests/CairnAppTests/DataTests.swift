// The seed and what the screens derive from it: day offsets resolved against
// today, the list's filters, sort and pages, the search, the rich-text markup,
// and the numbers the dashboards draw.

import PolymorphUI
import XCTest

@testable import CairnApp

@MainActor
final class DataTests: XCTestCase {
  func testTheSeedResolvesItsDaysAgainstToday() throws {
    let app = Fixture.app()
    XCTAssertEqual(app.people.count, 12)
    XCTAssertEqual(app.projects.map(\.key), ["MOB", "API", "WEB", "DSN", "HEAT"])
    XCTAssertEqual(app.cycles.count, 8)
    XCTAssertEqual(app.currentCycle?.name, "Cycle 24")
    XCTAssertEqual(app.nextCycle?.name, "Cycle 25")
    let onboarding = try XCTUnwrap(app.issue("MOB-123"))
    XCTAssertTrue(onboarding.title.hasPrefix("Rework onboarding"))
    XCTAssertEqual(onboarding.due, Fixture.clock.day(6))
    XCTAssertEqual(onboarding.status, .inProgress)
    XCTAssertEqual(app.issue("API-249")?.flaky, true)
    XCTAssertTrue(app.issues.allSatisfy { $0.createdAt <= Fixture.clock.today.addingTimeInterval(86_400) })
    // The new project has no issues, for the empty state.
    XCTAssertTrue(app.issues.allSatisfy { $0.projectId != "heat" })
  }

  func testFiltersNarrowAndTheSortKeepsBlanksLast() {
    let app = Fixture.app()
    var filters = Filters()
    filters.projectId = "mobile"
    filters.status = "open"
    let open = Logic.filter(app.issues, filters, me: "ines", clock: Fixture.clock)
    XCTAssertFalse(open.isEmpty)
    XCTAssertTrue(open.allSatisfy { $0.projectId == "mobile" && $0.isOpen })
    filters.assigneeId = "me"
    let mine = Logic.filter(app.issues, filters, me: "tomasz", clock: Fixture.clock)
    XCTAssertTrue(mine.allSatisfy { $0.assigneeId == "tomasz" })
    XCTAssertTrue(mine.contains { $0.id == "MOB-123" })

    let byDue = Logic.sort(open, Sort(key: .due, direction: .desc), people: app.people)
    let firstBlank = byDue.firstIndex { $0.due == nil } ?? byDue.count
    XCTAssertTrue(byDue[firstBlank...].allSatisfy { $0.due == nil })
    let byPriority = Logic.sort(open, Sort(key: .priority, direction: .asc), people: app.people)
    XCTAssertEqual(byPriority.first?.priority, .urgent)
  }

  func testAPagePastTheEndIsTheLastPage() {
    let page = Logic.page(Array(1...30), 9, perPage: 25)
    XCTAssertEqual(page.page, 2)
    XCTAssertEqual(page.pageCount, 2)
    XCTAssertEqual(page.rows, Array(26...30))
    XCTAssertEqual(Logic.page([Int](), 1, perPage: 25).pageCount, 1)
  }

  func testTheSearchRanksAKeyAndATitleFirst() {
    let app = Fixture.app()
    XCTAssertEqual(Logic.search(app.issues, "onboard").first?.id, "MOB-123")
    XCTAssertEqual(Logic.search(app.issues, "mob-123").first?.id, "MOB-123")
    XCTAssertTrue(Logic.search(app.issues, "zzzz").isEmpty)
  }

  func testTheMarkupRoundTripsADescription() throws {
    let app = Fixture.app()
    let issue = try XCTUnwrap(app.issue("MOB-123"))
    let text = RichText.markup(issue.description)
    XCTAssertTrue(text.contains("# Scope"))
    XCTAssertTrue(text.contains("- A sample home"))
    XCTAssertTrue(text.contains("@Omar Haddadin"))
    let again = RichText.parse(text, people: app.people, issues: Set(app.issues.map(\.id)))
    XCTAssertEqual(RichText.markup(again), text)
    XCTAssertEqual(RichText.mentions(again), ["omar"])
  }

  func testAMentionByFirstNameAndAReferenceByKey() {
    let app = Fixture.app()
    let body = RichText.parse(
      "Thanks @tomasz, see #mob-124.\n\n- one\n- two", people: app.people,
      issues: Set(app.issues.map(\.id)))
    XCTAssertEqual(RichText.mentions(body), ["tomasz"])
    XCTAssertEqual(
      RichText.markup(body), "Thanks @Tomasz Wren, see #MOB-124.\n\n- one\n- two")
    XCTAssertEqual(RichText.plain(RichText.paragraph("Hello")), "Hello")
  }

  func testTheNumbersFollowTheIssues() throws {
    let app = Fixture.app()
    let cycle = try XCTUnwrap(app.currentCycle)
    let scope = Logic.scope(app.issues, cycle: cycle.id)
    let progress = Logic.progress(scope)
    XCTAssertGreaterThan(progress.total, 0)
    let burn = Logic.burnUp(cycle, scope: scope, clock: Fixture.clock)
    XCTAssertEqual(burn.count, 14)
    XCTAssertNil(burn.last?.done)
    XCTAssertEqual(burn.last?.ideal, Double(scope.count))
    XCTAssertEqual(Logic.daysLeft(cycle, clock: Fixture.clock), 5)
    let flow = Logic.weeklyFlow(app.issues.filter { $0.projectId == "mobile" }, clock: Fixture.clock, weeks: 12)
    XCTAssertEqual(flow.count, 12)
    XCTAssertGreaterThan(flow.map(\.created).reduce(0, +), 0)
    let load = Logic.workload(app.issues, people: app.people, today: Fixture.clock.todayDay)
    XCTAssertEqual(load.count, 12)
    XCTAssertGreaterThanOrEqual(load[0].points, load[1].points)
  }
}
