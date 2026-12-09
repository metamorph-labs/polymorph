// The moment and the stream every test reads. The web's tests start at the same moment
// (`apps/analytics/src/logic/query.test.ts`).

import Foundation

@testable import TidemarkKit

/// Noon UTC on 3 December 2026, the moment the web's own tests start at.
let testNow = 1_796_299_200_000
let testSeedDay = Time.dayOfMs(testNow)

/// The stream at `testNow`, made once for the whole run.
let testData = generate(seedDay: testSeedDay)

func testContext(
  segments: [Segment] = [], workspace: WorkspaceClock = WorkspaceClock(weekStart: .monday, zoneOffset: 0),
  annotations: [Annotation] = []
) -> RunContext {
  RunContext(
    data: testData, segments: segments, workspace: workspace, rate: 1.0, annotations: annotations,
    bucketLabel: { day, grain in "\(grain.rawValue):\(day)" })
}

/// Seconds since an instant, read from the monotonic clock.
func secondsSince(_ start: DispatchTime) -> Double {
  Double(DispatchTime.now().uptimeNanoseconds - start.uptimeNanoseconds) / 1e9
}
