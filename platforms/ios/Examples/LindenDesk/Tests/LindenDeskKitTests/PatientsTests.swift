// The patients list, a record's visits and the patient form: what the search
// and the filters keep, how the list sorts and pages, every refusal of the
// form, and what saving, deleting and notes change and undo.

import Foundation
import PolymorphUI
import XCTest

@testable import LindenDeskKit

@MainActor
final class PatientsTests: XCTestCase {
  /// A Wednesday morning in December, when the clinics keep Greenwich time.
  private nonisolated static let at = ISO8601DateFormatter().date(from: "2026-12-09T10:10:00Z")!
  private static let now = Now(day: "2026-12-09", minute: 610)

  private func desk(_ account: String? = "priya") -> Desk {
    let desk = Desk(file: nil, clock: { Self.at }, loadDelay: .zero)
    if let account { desk.signIn(account) }
    return desk
  }

  private func patient(
    _ id: String, _ first: String, _ last: String, dob: String = "1980-05-01",
    clinicId: String = "harbour", registered: String = "2020-01-01", allergies: String = "",
    phone: String = "+447700900001", postcode: String = "LR1 4QD", preferred: String = ""
  ) -> Patient {
    Patient(
      id: id, first: first, last: last, preferred: preferred, dob: dob, sex: .female,
      phone: phone, email: "", address: "1 Linden Row", postcode: postcode,
      emergencyName: "Sam", emergencyRelation: "Partner", emergencyPhone: "+447700900999",
      conditions: [], allergies: allergies, medications: [], smoking: .never,
      consents: [.privacy, .treatment], clinicId: clinicId, registered: registered, notes: [])
  }

  private func visit(
    _ id: String, _ patientId: String, day: String, start: Int, status: VisitStatus = .booked
  ) -> Appointment {
    Appointment(
      id: id, patientId: patientId, staffId: "tomas", clinicId: "harbour", roomId: "r1",
      serviceId: "gp", day: day, start: start, minutes: 15, status: status, cancelReason: nil,
      cancelNote: nil, note: "", reminder: true, history: [])
  }

  private var people: [Patient] {
    [
      patient("p-0001", "Ada", "Okafor", dob: "1990-02-03", phone: "+447700900111"),
      patient(
        "p-0002", "Bea", "Marsh", dob: "1950-07-08", clinicId: "north", allergies: "Penicillin",
        postcode: "LR4 2AB"),
      patient(
        "p-0003", "Cal", "Adeyemi", dob: "2001-11-30", registered: "2026-11-01",
        preferred: "Kit"),
    ]
  }

  private var visits: [Appointment] {
    [
      visit("a1", "p-0001", day: "2026-12-10", start: 540),
      visit("a2", "p-0001", day: "2026-11-01", start: 540, status: .completed),
      visit("a3", "p-0002", day: "2026-11-20", start: 600, status: .noShow),
      visit("a4", "p-0002", day: "2026-12-09", start: 600, status: .cancelled),
      visit("a5", "p-0003", day: "2026-12-09", start: 620),
    ]
  }

  // MARK: The list

  func testEachPatientHasTheirNextAndLastVisitAndWhetherTheyMissedOneLately() {
    let entries = PatientList.entries(people, visits, now: Self.now)
    XCTAssertEqual(entries.map { $0.next?.id }, ["a1", nil, "a5"])
    XCTAssertEqual(entries.map { $0.last?.id }, ["a2", "a3", nil])
    XCTAssertEqual(entries.map(\.missed), [false, true, false])
  }

  func testTheSearchReadsNamesNumbersPhonesAndPostcodes() {
    let entries = PatientList.entries(people, visits, now: Self.now)
    func found(_ query: String) -> [String] {
      PatientList.matching(entries, PatientFilter(query: query), today: Self.now.day).map(
        \.patient.id)
    }
    XCTAssertEqual(found("okafor"), ["p-0001"])
    XCTAssertEqual(found("  ADA "), ["p-0001"])
    XCTAssertEqual(found("kit"), ["p-0003"])
    XCTAssertEqual(found("900111"), ["p-0001"])
    XCTAssertEqual(found("lr4"), ["p-0002"])
    XCTAssertEqual(found("0003"), ["p-0003"])
    XCTAssertEqual(found("nobody"), [])
    XCTAssertEqual(found(""), ["p-0001", "p-0002", "p-0003"])
  }

  func testTheFiltersKeepAClinicAndWhatTheDeskLooksFor() {
    let entries = PatientList.entries(people, visits, now: Self.now)
    func kept(_ filter: PatientFilter) -> [String] {
      PatientList.matching(entries, filter, today: Self.now.day).map(\.patient.id)
    }
    XCTAssertEqual(kept(PatientFilter(clinicId: "north")), ["p-0002"])
    XCTAssertEqual(kept(PatientFilter(show: .booked)), ["p-0001", "p-0003"])
    XCTAssertEqual(kept(PatientFilter(show: .allergies)), ["p-0002"])
    XCTAssertEqual(kept(PatientFilter(show: .recent)), ["p-0003"])
    XCTAssertEqual(kept(PatientFilter(show: .missed)), ["p-0002"])
    XCTAssertEqual(kept(PatientFilter(query: "ada", clinicId: "north")), [])
    XCTAssertFalse(PatientFilter(query: "  ").isFiltered)
    XCTAssertTrue(PatientFilter(show: .booked).isFiltered)
  }

  func testTheListSortsByNameBirthAndNextVisitWithNoVisitLast() {
    let entries = PatientList.entries(people, visits, now: Self.now)
    func order(_ key: PatientSortKey, _ ascending: Bool) -> [String] {
      PatientList.sorted(entries, by: key, ascending: ascending).map(\.patient.id)
    }
    XCTAssertEqual(order(.name, true), ["p-0003", "p-0002", "p-0001"])
    XCTAssertEqual(order(.name, false), ["p-0001", "p-0002", "p-0003"])
    XCTAssertEqual(order(.born, true), ["p-0002", "p-0001", "p-0003"])
    XCTAssertEqual(order(.next, true), ["p-0003", "p-0001", "p-0002"])
    XCTAssertEqual(order(.next, false), ["p-0001", "p-0003", "p-0002"])
  }

  func testTheListPagesTwentyFiveAtATimeAndHoldsThePageToThePagesThereAre() {
    let many = (1...60).map { patient(String(format: "p-%04d", $0), "Person", "No\($0)") }
    let entries = PatientList.entries(many, [], now: Self.now)
    XCTAssertEqual(PatientList.pageCount(60), 3)
    XCTAssertEqual(PatientList.pageCount(0), 1)
    XCTAssertEqual(PatientList.slice(entries, page: 1).count, 25)
    XCTAssertEqual(PatientList.slice(entries, page: 3).map(\.patient.id).first, "p-0051")
    XCTAssertEqual(PatientList.slice(entries, page: 3).count, 10)
    XCTAssertEqual(PatientList.page(9, of: 60), 3)
    XCTAssertEqual(PatientList.page(0, of: 60), 1)
    XCTAssertEqual(PatientList.slice(entries, page: 9).count, 10)
  }

  func testTheSeededListFillsThirteenPagesAndTheSearchFindsTheSeededFlakyRecord() throws {
    let desk = desk()
    let entries = PatientList.entries(desk.patients, desk.appointments, now: desk.now)
    XCTAssertEqual(PatientList.pageCount(entries.count), 13)
    let flaky = try XCTUnwrap(desk.patients.first { $0.flaky == true })
    let found = PatientList.matching(entries, PatientFilter(query: flaky.last), today: desk.today)
    XCTAssertTrue(found.contains { $0.patient.id == flaky.id })
  }

  // MARK: A record

  func testARecordsVisitsAreBookedOnesStillToComeAndEverythingElseNewestFirst() {
    var list = visits
    list.append(visit("a6", "p-0001", day: "2026-12-09", start: 600))
    list.append(visit("a7", "p-0001", day: "2026-12-09", start: 540))
    list.append(visit("a8", "p-0001", day: "2026-12-20", start: 540, status: .cancelled))
    let record = PatientVisits("p-0001", list, now: Self.now)
    // a6 runs 10:00 to 10:15 and it is 10:10, so it is still to come.
    XCTAssertEqual(record.upcoming.map(\.id), ["a6", "a1"])
    XCTAssertEqual(record.past.map(\.id), ["a8", "a7", "a2"])
    XCTAssertEqual(record.due, 1)
    XCTAssertEqual(record.missed, 0)
  }

  // MARK: The form

  private func valid() -> PatientDraft {
    var draft = PatientDraft()
    draft.first = "Nia"
    draft.last = "Okonjo"
    draft.dob = "1985-04-12"
    draft.sex = .female
    draft.phone = "+447700900321"
    draft.address = "4 Mill Lane"
    draft.postcode = "lr2 7xy"
    draft.emergencyName = "Jo Okonjo"
    draft.emergencyRelation = "Sister"
    draft.emergencyPhone = "+447700900654"
    draft.hasAllergies = "no"
    draft.smoking = .never
    draft.clinicId = "harbour"
    draft.consents = [.treatment, .reminders, .privacy]
    return draft
  }

  private func problems(_ draft: PatientDraft, patients: [Patient] = []) -> [String] {
    Intake.errors(draft, patients: patients, today: Self.now.day).map {
      "\($0.field.rawValue):\($0.problem.rawValue)"
    }
  }

  func testAnEmptyFormNamesEveryRequiredFieldInTheOrderItIsDrawn() {
    XCTAssertEqual(
      problems(PatientDraft()),
      [
        "first:required", "last:required", "dob:required", "sex:required", "phone:required",
        "address:required", "postcode:required", "emergencyName:required",
        "emergencyRelation:required", "emergencyPhone:required", "hasAllergies:required",
        "smoking:required", "clinicId:required", "privacy:required", "treatment:required",
      ])
    XCTAssertEqual(problems(valid()), [])
  }

  func testTheFormRefusesWhatCannotBeRight() {
    var draft = valid()
    draft.phone = "07700"
    draft.email = "nia@clinic"
    draft.postcode = "12345"
    draft.emergencyPhone = "+44770"
    XCTAssertEqual(
      problems(draft), ["phone:phone", "email:email", "postcode:postcode", "emergencyPhone:phone"])

    draft = valid()
    draft.emergencyPhone = draft.phone
    draft.dob = "2026-12-10"
    draft.hasAllergies = "yes"
    XCTAssertEqual(
      problems(draft), ["dob:future", "emergencyPhone:samePhone", "allergies:required"])

    draft = valid()
    draft.dob = "1900-01-01"
    draft.email = " nia@example.org "
    XCTAssertEqual(problems(draft), ["dob:tooOld"])
  }

  func testTheFormRefusesSomeoneAlreadyRegisteredButNotTheRecordItEdits() {
    var draft = valid()
    let twin = patient("p-0042", "NIA", "okonjo", dob: draft.dob ?? "")
    XCTAssertEqual(problems(draft, patients: [twin]), ["first:duplicate"])
    draft.id = "p-0042"
    XCTAssertEqual(problems(draft, patients: [twin]), [])
  }

  func testEverySectionIsDoneOnceItsFieldsAreAndTheErrorsReadAsTheWebsDo() {
    var draft = valid()
    XCTAssertEqual(
      Intake.sectionsDone(Intake.errors(draft, patients: [], today: Self.now.day)).count, 5)
    draft.emergencyName = ""
    draft.consents = []
    let errors = Intake.errors(draft, patients: [], today: Self.now.day)
    XCTAssertEqual(Intake.sectionsDone(errors), [.who, .contact, .medical])
    XCTAssertEqual(
      Words.intake.error(.emergencyName, .required), "Enter the emergency contact’s name.")
    XCTAssertEqual(IntakeFieldErrors(errors).privacy, Words.intake.error(.privacy, .required))
    XCTAssertNil(IntakeFieldErrors(errors).first)
    XCTAssertEqual(IntakeField.emergencyName.fieldId, "intake-emergencyName")
  }

  func testTheNextPatientNumberIsOnePastTheHighest() {
    XCTAssertEqual(Intake.nextId(people), "p-0004")
    XCTAssertEqual(
      Intake.nextId([patient("p-0320", "A", "B"), patient("p-0007", "C", "D")]), "p-0321")
    XCTAssertEqual(Intake.nextId([]), "p-0001")
  }

  func testAPatientReadsBackIntoTheFormAndADateReadsBothWays() throws {
    let record = people[1]
    let draft = Intake.draft(of: record)
    XCTAssertEqual(draft.hasAllergies, "yes")
    XCTAssertEqual(
      Intake.patient(draft, id: record.id, today: Self.now.day, before: record), record)
    let date = Intake.calendarDate("1950-07-08")
    XCTAssertEqual(date.year, 1950)
    XCTAssertEqual(date.month, 7)
    XCTAssertEqual(Intake.day(date), "1950-07-08")
    XCTAssertNil(Intake.day(nil))
  }

  // MARK: Saving

  func testARefusedSaveKeepsTheDraftAndSavesNothing() {
    let desk = desk()
    var draft = valid()
    draft.first = ""
    desk.patientDraft = draft
    let count = desk.patients.count
    XCTAssertEqual(
      desk.submit(intake: draft), .refused([IntakeError(field: .first, problem: .required)]))
    XCTAssertEqual(desk.patients.count, count)
    XCTAssertEqual(desk.patientDraft, draft)
  }

  func testANewPatientTakesTheNextNumberIsAnnouncedAndCanBeUndone() throws {
    let desk = desk()
    let expected = Intake.nextId(desk.patients)
    desk.patientDraft = valid()
    let outcome = desk.submit(intake: valid())
    XCTAssertEqual(outcome, .saved(id: expected, isNew: true, resumesBooking: false))
    let saved = try XCTUnwrap(desk.patient(expected))
    XCTAssertEqual(saved.postcode, "LR2 7XY")
    XCTAssertEqual(saved.consents, [.privacy, .treatment, .reminders])
    XCTAssertEqual(saved.registered, desk.today)
    XCTAssertNil(desk.patientDraft)
    XCTAssertEqual(desk.notice?.title, Words.intake.said("Nia Okonjo"))
    XCTAssertEqual(desk.notice?.undoable, true)
    desk.undo()
    XCTAssertNil(desk.patient(expected))
  }

  func testAnEditChangesTheRecordAndKeepsItsNotesAndRegistration() throws {
    let desk = desk()
    let record = try XCTUnwrap(desk.patients.first { !$0.notes.isEmpty })
    var draft = desk.intakeDraft(for: record.id)
    XCTAssertEqual(draft.id, record.id)
    draft.preferred = "Sunny"
    XCTAssertEqual(
      desk.submit(intake: draft), .saved(id: record.id, isNew: false, resumesBooking: false))
    let saved = try XCTUnwrap(desk.patient(record.id))
    XCTAssertEqual(saved.preferred, "Sunny")
    XCTAssertEqual(saved.notes, record.notes)
    XCTAssertEqual(saved.registered, record.registered)
    XCTAssertEqual(desk.notice?.title, Words.intake.saved(record.name))
  }

  func testTheDraftKeptIsTheOneForThisRecord() throws {
    let desk = desk()
    let record = try XCTUnwrap(desk.patients.first)
    XCTAssertNil(desk.heldDraft(for: nil))
    XCTAssertEqual(desk.intakeDraft(for: nil).clinicId, desk.clinicId)
    var draft = valid()
    desk.patientDraft = draft
    XCTAssertEqual(desk.heldDraft(for: nil), draft)
    XCTAssertNil(desk.heldDraft(for: record.id))
    XCTAssertEqual(desk.intakeDraft(for: record.id), Intake.draft(of: record))
    draft.id = record.id
    desk.patientDraft = draft
    XCTAssertNil(desk.heldDraft(for: nil))
    XCTAssertEqual(desk.intakeDraft(for: record.id), draft)
  }

  func testABookingThatStoppedToRegisterItsPatientPicksThemUp() {
    let desk = desk()
    desk.bookingDraft = BookingDraft(serviceId: "gp")
    BookingHandoff.registering = true
    defer { BookingHandoff.registering = false }
    guard case .saved(let id, true, true) = desk.submit(intake: valid()) else {
      return XCTFail("The booking should pick the new patient up")
    }
    XCTAssertEqual(desk.bookingDraft?.patientId, id)
    XCTAssertEqual(desk.bookingDraft?.step, 1)
    XCTAssertEqual(desk.bookingDraft?.serviceId, "gp")
  }

  func testABookingLeftEarlierDoesNotTakeAPatientRegisteredFromTheList() {
    let desk = desk()
    desk.bookingDraft = BookingDraft(serviceId: "gp")
    BookingHandoff.registering = false
    guard case .saved(_, true, false) = desk.submit(intake: valid()) else {
      return XCTFail("The new patient's record should open, and the booking stay as it was")
    }
    XCTAssertNil(desk.bookingDraft?.patientId)
  }

  // MARK: Deleting and notes

  func testDeletingAPatientTakesTheirVisitsAndWaitsWithThemAndUndoPutsThemBack() throws {
    let desk = desk()
    let record = try XCTUnwrap(
      desk.patients.first { patient in
        desk.waitlist.contains { $0.patientId == patient.id }
          && desk.appointments.contains { $0.patientId == patient.id }
      })
    let visitCount = desk.appointments.filter { $0.patientId == record.id }.count
    desk.deletePatient(record.id)
    XCTAssertNil(desk.patient(record.id))
    XCTAssertFalse(desk.appointments.contains { $0.patientId == record.id })
    XCTAssertFalse(desk.waitlist.contains { $0.patientId == record.id })
    XCTAssertEqual(desk.notice?.title, Words.patient.deleted(record.name))
    desk.undo()
    XCTAssertEqual(desk.patient(record.id), record)
    XCTAssertEqual(desk.appointments.filter { $0.patientId == record.id }.count, visitCount)
    XCTAssertTrue(desk.waitlist.contains { $0.patientId == record.id })
  }

  func testANoteIsAddedFirstByThePersonSignedInAndDeletingOneCanBeUndone() throws {
    let desk = desk("tomas")
    let record = try XCTUnwrap(desk.patients.first)
    XCTAssertFalse(desk.addNote("   ", to: record.id))
    XCTAssertTrue(desk.addNote("  Prefers a morning visit. ", to: record.id))
    let added = try XCTUnwrap(desk.patient(record.id)?.notes.first)
    XCTAssertEqual(added.text, "Prefers a morning visit.")
    XCTAssertEqual(added.authorId, "tomas")
    XCTAssertEqual(desk.patient(record.id)?.notes.count, record.notes.count + 1)
    XCTAssertEqual(desk.notice?.title, Words.patient.noteSaved)

    XCTAssertTrue(desk.mayDelete(added))
    let others = PatientNote(id: "n-x", at: "2026-12-01T09:00:00Z", authorId: "priya", text: "-")
    XCTAssertFalse(desk.mayDelete(others))
    XCTAssertTrue(self.desk("priya").mayDelete(others))

    desk.deleteNote(added.id, of: record.id)
    XCTAssertEqual(desk.patient(record.id)?.notes, record.notes)
    desk.undo()
    XCTAssertEqual(desk.patient(record.id)?.notes.first, added)
  }
}
