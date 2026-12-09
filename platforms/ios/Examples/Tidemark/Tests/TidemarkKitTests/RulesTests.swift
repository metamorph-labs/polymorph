// A segment rule's comparisons, values and words (`apps/analytics/src/parts/rules.test.ts`).

import XCTest

@testable import TidemarkKit

final class RulesTests: XCTestCase {
  func testARuleReadsInWords() {
    XCTAssertEqual("Plan is not Free", Rules.ruleText(Rule(field: .plan, op: .isNot, value: "free")))
    XCTAssertEqual("Seats is at least 20", Rules.ruleText(Rule(field: .seats, op: .atLeast, value: "20")))
    XCTAssertEqual("Automations has been used", Rules.ruleText(Rule(field: .feature, op: .is, value: "automations")))
    XCTAssertEqual("Activated is No", Rules.ruleText(Rule(field: .activated, op: .is, value: "no")))
  }

  func testAFieldTakesTheComparisonsAndValuesItCanAnswer() {
    XCTAssertEqual([.is, .isNot], Rules.opsOf(.country))
    XCTAssertEqual([.atLeast, .atMost, .is], Rules.opsOf(.mrr))
    XCTAssertEqual([.is], Rules.opsOf(.churned))
    XCTAssertEqual(["free", "starter", "team", "business"], Rules.valuesOf(.plan)?.map(\.value))
    XCTAssertNil(Rules.valuesOf(.tenure))
    XCTAssertGreaterThan(Query.accountsMatching(testData, .all, [Rules.ruleFor(.plan)]).count, 0)
    XCTAssertEqual("", Rules.ruleFor(.seats).value)
  }
}
