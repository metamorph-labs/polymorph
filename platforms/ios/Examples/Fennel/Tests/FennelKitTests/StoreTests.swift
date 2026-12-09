// The store's flows: making an account and confirming its code, signing in
// and out, resetting a password, setup, plans and receipts, invoices from
// draft to paid with undo on delete, clients, samples and the stored file
// read at the next launch.

import XCTest

@testable import FennelKit

@MainActor
final class StoreTests: XCTestCase {
  func testSignUpNeedsTheCode() {
    let store = Fixture.store()
    let code = store.signUp(
      name: "Ana Lima", email: "Ana@Lima.example", password: "Quiet-River-41", wanted: .solo)
    XCTAssertFalse(store.signedIn)
    XCTAssertFalse(store.verify("000000"))
    XCTAssertTrue(store.verify(code))
    XCTAssertEqual(store.account?.email, "ana@lima.example")
    XCTAssertEqual(store.account?.setup.pendingPlan, .solo)
    XCTAssertTrue(store.taken("ana@lima.example"))
  }

  func testSignInRefusesAWrongPasswordAndAProviderAccount() {
    let store = Fixture.store()
    XCTAssertEqual(store.signIn(email: "marta@osei.studio", password: "nope"), .wrong)
    store.continueWithProvider(name: "Robin Vale", email: "robin.vale@example.com", wanted: nil)
    store.signOut()
    XCTAssertEqual(store.signIn(email: "robin.vale@example.com", password: "x"), .providerOnly)
    XCTAssertEqual(store.signIn(email: " MARTA@osei.studio", password: "fig-Harbour-27"), .signedIn)
  }

  func testAResetSetsTheNewPassword() {
    let store = Fixture.store()
    XCTAssertEqual(store.startReset("nobody@example.com"), .unknown)
    XCTAssertEqual(store.startReset("marta@osei.studio"), .sent)
    let code = store.state.pending?.code ?? ""
    XCTAssertFalse(store.finishReset(code: "111111", password: "New-Harbour-99"))
    XCTAssertTrue(store.finishReset(code: code, password: "New-Harbour-99"))
    store.signOut()
    XCTAssertEqual(store.signIn(email: "marta@osei.studio", password: "New-Harbour-99"), .signedIn)
  }

  func testAFirstPaidPlanIsFreeForThirtyDays() {
    let store = Fixture.store()
    let code = store.signUp(name: "Ana", email: "ana@x.example", password: "Quiet-River-41", wanted: nil)
    _ = store.verify(code)
    store.changePlan(.studio, .yearly)
    XCTAssertEqual(store.account?.plan, .studio)
    XCTAssertEqual(store.account?.receipts.first?.amount, 0)
    store.changePlan(.solo, .monthly)
    XCTAssertEqual(store.account?.receipts.last?.amount, 12)
    store.changePlan(.free, .monthly)
    XCTAssertEqual(store.account?.receipts.count, 2)
    XCTAssertNil(Billing.renewsOn(store.account!))
  }

  func testAnInvoiceFromDraftToPaidAndBack() {
    let store = Fixture.store(signedIn: true)
    let client = store.client(named: "New Client Ltd")
    var draft = store.draft(
      clientId: client.id, lines: [Line(description: "Work", quantity: 2, rate: 100)], note: "")
    store.save(draft)
    XCTAssertEqual(store.account?.invoice(draft.id)?.status, .draft)
    store.send(draft.id)
    XCTAssertEqual(store.account?.invoice(draft.id)?.status, .sent)
    store.markPaid(draft.id)
    XCTAssertEqual(store.account?.invoice(draft.id)?.status, .paid)
    store.reopen(draft.id)
    store.unsend(draft.id)
    draft = store.account!.invoice(draft.id)!
    XCTAssertEqual(draft.status, .draft)
    XCTAssertEqual(draft.events.map(\.kind), [.created, .sent, .paid, .reopened, .edited])
    let count = store.account!.invoices.count
    let restore = store.delete(draft.id)
    XCTAssertEqual(store.account!.invoices.count, count - 1)
    restore?()
    XCTAssertEqual(store.account!.invoices.count, count)
    XCTAssertNotNil(store.duplicate(draft.id))
  }

  func testAClientWithInvoicesCannotBeDeleted() {
    let store = Fixture.store(signedIn: true)
    XCTAssertNil(store.deleteClient("cl-alder"))
    let client = store.client(named: "Lonely Ltd")
    XCTAssertEqual(store.client(named: "lonely ltd").id, client.id)
    let restore = store.deleteClient(client.id)
    XCTAssertNil(store.account?.client(client.id))
    restore?()
    XCTAssertNotNil(store.account?.client(client.id))
  }

  func testSamplesFillAnEmptyAccount() {
    let store = Fixture.store()
    let code = store.signUp(name: "Ana", email: "ana@x.example", password: "Quiet-River-41", wanted: nil)
    _ = store.verify(code)
    store.loadSamples()
    let account = store.account!
    XCTAssertEqual(account.clients.count, 4)
    XCTAssertFalse(account.invoices.isEmpty)
    XCTAssertTrue(account.invoices.contains { $0.status == .sent })
    XCTAssertTrue(store.csv().hasPrefix("number,client,issued,due,status,total\n"))
  }

  func testTheStateIsReadAtTheNextLaunch() throws {
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent("fennel-\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: file) }
    let first = Fixture.store(storage: file, signedIn: true)
    first.change { $0.name = "Marta O." }
    first.state.appearance.pairing = "journal_umber"
    let second = Fixture.store(storage: file)
    XCTAssertEqual(second.account?.name, "Marta O.")
    XCTAssertEqual(second.state.appearance.pairing, "journal_umber")
    second.reset()
    XCTAssertFalse(second.signedIn)
    XCTAssertEqual(second.state.appearance.pairing, "journal_umber")
  }

  func testTasksTickThemselves() {
    let store = Fixture.store(signedIn: true)
    let tasks = Tasks.of(store.account!)
    XCTAssertEqual(tasks.filter(\.done).map(\.id), [.setup, .send, .paid, .invite])
    store.change { $0.tour = .finished }
    XCTAssertTrue(Tasks.of(store.account!).allSatisfy(\.done))
  }
}
