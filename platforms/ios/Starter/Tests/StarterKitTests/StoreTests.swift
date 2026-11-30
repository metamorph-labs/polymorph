import PolymorphUI
import XCTest

@testable import StarterKit

@MainActor
final class StoreTests: XCTestCase {
  func testALaunchPicksTheScreenThePairingAndTheState() {
    let store = Store()
    let arguments = ["screen": "settings", "pairing": "terminal/petrol", "state": "failed"]
    store.launch { arguments[$0] }
    XCTAssertEqual(store.destination, .settings)
    XCTAssertEqual(Store.name(store.theme), "terminal/petrol")
    XCTAssertEqual(store.status(empty: false), .failed(message: Store.failed))

    // A failed page's retry ends the hold, and each page says its own state again.
    store.retry()
    XCTAssertEqual(store.status(empty: false), .ready)
    XCTAssertEqual(store.status(empty: true), .empty)

    // A name the catalogue does not hold leaves the pairing alone.
    store.launch { ["screen": "item", "pairing": "nothing/here"][$0] }
    XCTAssertEqual(store.item, "first")
    XCTAssertEqual(Store.name(store.theme), "terminal/petrol")
  }
}
